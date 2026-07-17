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
  if (changes.some((change) => ['interviewDecision', 'reassignedPosition'].includes(change.apiField))) return config.workiom.interviewWebhookUrl
  return config.workiom.screenerWebhookUrl
}

const workiomScreeningValues = new Set(['Rejected', 'Recommended', 'Shortlisted', 'Over Budget'])
const workiomInterviewValues = new Set(['A', 'B', 'C', 'Rejected'])
const reassignmentFields = {
  engineering: ['Civil Engineering', 'Geological Engineering', 'Mechanical Engineering', 'Electrical Engineering', 'Communications Engineering', 'Electronics Engineering', 'Agricultural Engineering', 'HVAC Engineering', 'Engineering Supervision'],
  technical: ['Civil Works', 'Electrical', 'HVAC', 'Plumbing', 'Fire Alarm Systems', 'Elevators & Escalators', 'Water Treatment', 'Pumps', 'Generators', 'Chiller Plant', 'Air Conditioning Controls', 'Electronics', 'Networking', 'IT Support', 'Data Center', 'PABX & Telephone Systems', 'Audio Visual (AV) Systems', 'Landscaping', 'Irrigation', 'Agricultural Pest Control', 'Masonry', 'Carpentry', 'Painting', 'Steel Fixing', 'Waterproofing', 'Gypsum & Plastering', 'Upholstery', 'Hydraulic Systems', 'Carpet Installation', 'Printing', 'Kitchen Equipment', 'Machine Operation'],
  operations: ['Cleaning', 'Housekeeping', 'Laundry', 'General Services', 'Operations', 'Maintenance', 'Administration', 'Finance', 'Purchasing', 'Warehousing', 'Inventory Control', 'Data Entry', 'Secretarial', 'Drivers', 'Farming', 'Firefighting', 'Health, Safety & Environment (HSE)'],
}
const reassignmentFieldLabels = {
  engineering: 'Engineering',
  technical: 'Technical',
  operations: 'Operations & Support',
}

function workiomChoice(value, allowedValues) {
  return allowedValues.has(value) ? value : 'None'
}

function reassignmentFieldForPosition(position) {
  const normalizedPosition = String(position || '').trim()
  if (!normalizedPosition) return { key: '', label: '' }
  const match = Object.entries(reassignmentFields).find(([, positions]) => positions.includes(normalizedPosition))
  const key = match?.[0] || ''
  return { key, label: key ? reassignmentFieldLabels[key] : '' }
}

export async function sendApplicationToWorkiom(application) {
  const payload = {
    event: 'application.submitted',
    applicantId: application.applicantId || application.id,
    id: application.applicantId || application.id,
    reference: application.reference,
    applicationReference: application.reference,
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
  const screening = workiomChoice(applicant.status, workiomScreeningValues)
  const interview = workiomChoice(applicant.interviewDecision, workiomInterviewValues)
  const reassignedField = reassignmentFieldForPosition(applicant.reassignedPosition)
  const payload = {
    event: 'application.reviewUpdated',
    applicantId: applicant.id,
    id: applicant.id,
    lookupApplicantId: applicant.id,
    reference: applicant.reference,
    applicationReference: applicant.reference,
    applicantReference: applicant.reference,
    opportunityArea: applicant.area,
    position: applicant.position,
    fullName: applicant.name,
    mobile: applicant.mobile,
    email: applicant.email,
    currentSalary: applicant.currentSalary,
    expectedSalary: applicant.expectedSalary,
    status: applicant.status,
    screening,
    Screening: screening,
    screeningStatus: screening,
    interviewDecision: applicant.interviewDecision,
    interview,
    Interview: interview,
    reassignedField: reassignedField.key,
    ReassignedField: reassignedField.label,
    reassignedFieldNewValue: reassignedField.key,
    ReassignedFieldNewValue: reassignedField.label,
    reassignedPosition: applicant.reassignedPosition,
    ReassignedPosition: applicant.reassignedPosition || '',
    reassignedPositionNewValue: applicant.reassignedPosition || '',
    ReassignedPositionNewValue: applicant.reassignedPosition || '',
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
    if (change.apiField === 'reassignedPosition') {
      const oldField = reassignmentFieldForPosition(change.oldValue)
      const newField = reassignmentFieldForPosition(change.value)
      payload.reassignedFieldOldValue = oldField.key
      payload.reassignedFieldNewValue = newField.key
      payload.ReassignedFieldOldValue = oldField.label
      payload.ReassignedFieldNewValue = newField.label
    }
  }

  const webhookUrl = reviewWebhookUrlFor({ staff, changes })
  const label = webhookUrl === config.workiom.interviewWebhookUrl ? 'interview' : 'screener'
  await postToWorkiom(webhookUrl, payload, label)
}
