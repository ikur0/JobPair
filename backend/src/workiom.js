import { config } from './config.js'

async function postToWorkiom(webhookUrl, payload, label) {
  if (!webhookUrl) {
    console.warn(`Workiom ${label} webhook skipped because it is not configured.`)
    return
  }

  const response = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(config.workiom.timeoutMs),
  })

  if (!response.ok) {
    const responseBody = await response.text().catch(() => '')
    const detail = responseBody.slice(0, 500)
    throw new Error(`Workiom returned HTTP ${response.status}${detail ? `: ${detail}` : ''}`)
  }
}

function reviewWebhookUrlFor({ staff, changes }) {
  if (staff.role === 'interviewer') return config.workiom.interviewWebhookUrl
  if (staff.role === 'screener') return config.workiom.screenerWebhookUrl
  if (changes.some((change) => change.apiField === 'interviewDecision')) return config.workiom.interviewWebhookUrl
  return config.workiom.screenerWebhookUrl
}

export async function sendApplicationToWorkiom(application) {
  const payload = {
    event: 'application.submitted',
    reference: application.reference,
    opportunityArea: application.area,
    position: application.role,
    fullName: application.fullName,
    mobile: application.mobile,
    email: application.email,
    currentSalary: application.currentSalary,
    expectedSalary: application.expectedSalary,
    preferredLanguage: application.language,
    consentGiven: true,
    submittedAt: application.submittedAt,
    cvUrl: application.documents.cv,
    iqamaUrl: application.documents.iqama,
  }

  for (const [index, url] of (application.documents.licenses || []).entries()) {
    payload[`licensesUrl${index}`] = url
  }

  await postToWorkiom(config.workiom.applicantWebhookUrl, payload, 'applicant')
}

export async function sendApplicantReviewToWorkiom({ applicant, staff, changes }) {
  const payload = {
    event: 'application.reviewUpdated',
    applicantId: applicant.id,
    reference: applicant.reference,
    opportunityArea: applicant.area,
    position: applicant.position,
    fullName: applicant.name,
    mobile: applicant.mobile,
    email: applicant.email,
    currentSalary: applicant.currentSalary,
    expectedSalary: applicant.expectedSalary,
    status: applicant.status,
    screeningStatus: applicant.status,
    interviewDecision: applicant.interviewDecision,
    reassignedPosition: applicant.reassignedPosition,
    preferredLanguage: applicant.preferredLanguage,
    reviewedByName: staff.fullName,
    reviewedByEmail: staff.email,
    reviewedByRole: staff.role,
    changedFields: changes.map((change) => change.apiField).join(','),
    screeningOptions: 'Rejected,Recommended,Shortlisted,Over Budget',
    interviewOptions: 'A,B,C,Rejected',
    updatedAt: new Date().toISOString(),
  }

  for (const change of changes) {
    payload[`${change.apiField}OldValue`] = change.oldValue == null ? '' : String(change.oldValue)
    payload[`${change.apiField}NewValue`] = change.value == null ? '' : String(change.value)
  }

  const webhookUrl = reviewWebhookUrlFor({ staff, changes })
  const label = webhookUrl === config.workiom.interviewWebhookUrl ? 'interview' : 'screener'
  await postToWorkiom(webhookUrl, payload, label)
}
