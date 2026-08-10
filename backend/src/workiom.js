import { config } from './config.js'

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function retryDelayMs(response, attempt) {
  const retryAfter = Number(response.headers.get('retry-after'))
  if (Number.isFinite(retryAfter) && retryAfter > 0) return retryAfter * 1000
  return Math.min(60000, 5000 * attempt)
}

async function postToWorkiom(webhookUrl, payload, label, attempt = 1) {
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
    if ((response.status === 429 || response.status === 503) && attempt <= 5) {
      const delayMs = retryDelayMs(response, attempt)
      console.warn(`Workiom ${label} webhook received HTTP ${response.status}. Retrying in ${delayMs}ms.`)
      await sleep(delayMs)
      return postToWorkiom(webhookUrl, payload, label, attempt + 1)
    }
    const responseBody = await response.text().catch(() => '')
    const detail = responseBody.slice(0, 500)
    throw new Error(`Workiom returned HTTP ${response.status}${detail ? `: ${detail}` : ''}`)
  }
}

function reviewWebhookTargetsFor({ staff, changes }) {
  const targets = []
  const addTarget = (webhookUrl, label) => {
    if (!targets.some((target) => target.webhookUrl === webhookUrl)) {
      targets.push({ webhookUrl, label })
    }
  }

  if (staff.role === 'screener') {
    addTarget(config.workiom.screenerWebhookUrl, 'screener')
    return targets
  }

  if (staff.role === 'interviewer') {
    addTarget(config.workiom.interviewWebhookUrl, 'interview')
    return targets
  }

  if (changes.some((change) => ['status', 'expectedSalary'].includes(change.apiField))) {
    addTarget(config.workiom.screenerWebhookUrl, 'screener')
  }

  if (changes.some((change) => ['interviewDecision', 'reassignedPosition'].includes(change.apiField))) {
    addTarget(config.workiom.interviewWebhookUrl, 'interview')
  }

  if (!targets.length) addTarget(config.workiom.screenerWebhookUrl, 'screener')
  return targets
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

function buildApplicationPayload(application, { event = 'application.submitted', syncMode = 'create' } = {}) {
  const reassignedPosition = application.reassignedPosition || application.role || application.position || ''
  const reassignedField = reassignmentFieldForPosition(reassignedPosition)
  const screening = workiomChoice(application.status, workiomScreeningValues)
  const interview = workiomChoice(application.interviewDecision, workiomInterviewValues)
  const applicationStatus = application.applicationStatus || application.publicStatus || 'New'
  return {
    event,
    syncMode,
    action: syncMode,
    updateOnly: syncMode === 'updateOnly',
    lookupReference: application.reference,
    lookupApplicationReference: application.reference,
    applicantId: application.applicantId || application.id,
    id: application.applicantId || application.id,
    reference: application.reference,
    applicationReference: application.reference,
    applicantReference: application.reference,
    opportunityArea: application.area,
    fieldArea: application.area,
    FieldArea: application.area,
    position: application.role || application.position,
    location: application.role || application.position,
    Location: application.role || application.position,
    fullName: application.fullName,
    nationality: application.nationality,
    mobile: application.mobile,
    email: application.email,
    currentSalary: application.currentSalary,
    expectedSalary: application.expectedSalary,
    preferredLanguage: application.language,
    consentGiven: true,
    submittedAt: application.submittedAt,
    status: applicationStatus,
    Status: applicationStatus,
    applicationStatus,
    screening,
    Screening: screening,
    screeningValue: screening,
    ScreeningValue: screening,
    screeningStatus: screening,
    screeningNewValue: screening,
    ScreeningNewValue: screening,
    interviewDecision: application.interviewDecision || '',
    interview,
    Interview: interview,
    interviewNewValue: interview,
    InterviewNewValue: interview,
    reassignedField: reassignedField.key,
    ReassignedField: reassignedField.label,
    reassignedFieldNewValue: reassignedField.key,
    ReassignedFieldNewValue: reassignedField.label,
    reassignedPosition,
    ReassignedPosition: reassignedPosition,
    reassignedPositionNewValue: reassignedPosition,
    ReassignedPositionNewValue: reassignedPosition,
    updatedAt: application.updatedAt || application.submittedAt,
    cvUrl: Array.isArray(application.documents?.cv) ? application.documents.cv[0]?.url || '' : application.documents?.cv,
    iqamaUrl: Array.isArray(application.documents?.iqama) ? application.documents.iqama[0]?.url || '' : application.documents?.iqama,
  }
}

export async function sendApplicationToWorkiom(application) {
  const payload = buildApplicationPayload(application)

  const licenseUrls = Array.isArray(application.documents?.licenses)
    ? application.documents.licenses.map((document) => typeof document === 'string' ? document : document.url)
    : []
  for (const [index, url] of licenseUrls.entries()) {
    payload[`licensesUrl${index}`] = url
  }

  await postToWorkiom(config.workiom.applicantWebhookUrl, payload, 'applicant')
}

export async function sendApplicantSnapshotToWorkiom({ applicant, staff }) {
  const hasDedicatedBulkSyncWebhook = Boolean(config.workiom.bulkSyncWebhookUrl)
  const payload = buildApplicationPayload({
    id: applicant.id,
    applicantId: applicant.id,
    reference: applicant.reference,
    area: applicant.area,
    position: applicant.position,
    fullName: applicant.name,
    nationality: applicant.nationality,
    mobile: applicant.mobile,
    email: applicant.email,
    currentSalary: applicant.currentSalary,
    expectedSalary: applicant.expectedSalary,
    language: applicant.preferredLanguage,
    status: applicant.status,
    interviewDecision: applicant.interviewDecision,
    reassignedPosition: applicant.reassignedPosition || applicant.position,
    submittedAt: applicant.submittedAt,
    updatedAt: applicant.updatedAt,
    documents: applicant.documents || { cv: [], iqama: [], licenses: [] },
    syncedByName: staff?.fullName,
    syncedByEmail: staff?.email,
  }, {
    event: hasDedicatedBulkSyncWebhook ? 'application.dbUpload' : 'application.syncUpdate',
    syncMode: hasDedicatedBulkSyncWebhook ? 'upsert' : 'updateOnly',
  })

  payload.source = 'database'
  payload.Source = 'database'
  payload.uploadSource = 'dbo.Applicants'
  payload.createIfMissing = hasDedicatedBulkSyncWebhook
  payload.syncedByName = staff?.fullName || ''
  payload.syncedByEmail = staff?.email || ''
  payload.syncedAt = new Date().toISOString()

  const licenseUrls = Array.isArray(applicant.documents?.licenses)
    ? applicant.documents.licenses.map((document) => typeof document === 'string' ? document : document.url)
    : []
  for (const [index, url] of licenseUrls.entries()) {
    payload[`licensesUrl${index}`] = url
  }

  if (hasDedicatedBulkSyncWebhook) {
    await postToWorkiom(config.workiom.bulkSyncWebhookUrl, payload, 'bulk sync')
    return
  }

  await postToWorkiom(config.workiom.applicantWebhookUrl, payload, 'applicant sync')
  if (payload.Screening !== 'None') {
    await postToWorkiom(config.workiom.screenerWebhookUrl, payload, 'screener sync')
  }
  if (payload.Interview !== 'None' || payload.reassignedPosition) {
    await postToWorkiom(config.workiom.interviewWebhookUrl, payload, 'interview sync')
  }
}

export async function sendApplicantReviewToWorkiom({ applicant, staff, changes }) {
  const screening = workiomChoice(applicant.status, workiomScreeningValues)
  const interview = workiomChoice(applicant.interviewDecision, workiomInterviewValues)
  const effectiveReassignedPosition = applicant.reassignedPosition || applicant.position || ''
  const reassignedField = reassignmentFieldForPosition(effectiveReassignedPosition)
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
    nationality: applicant.nationality,
    mobile: applicant.mobile,
    email: applicant.email,
    currentSalary: applicant.currentSalary,
    expectedSalary: applicant.expectedSalary,
    status: 'New',
    Status: 'New',
    applicationStatus: 'New',
    screening,
    Screening: screening,
    screeningValue: screening,
    ScreeningValue: screening,
    screeningStatus: screening,
    screeningNewValue: screening,
    ScreeningNewValue: screening,
    interviewDecision: applicant.interviewDecision,
    interview,
    Interview: interview,
    interviewNewValue: interview,
    InterviewNewValue: interview,
    reassignedField: reassignedField.key,
    ReassignedField: reassignedField.label,
    reassignedFieldNewValue: reassignedField.key,
    ReassignedFieldNewValue: reassignedField.label,
    reassignedPosition: effectiveReassignedPosition,
    ReassignedPosition: effectiveReassignedPosition,
    reassignedPositionNewValue: effectiveReassignedPosition,
    ReassignedPositionNewValue: effectiveReassignedPosition,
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

  const targets = reviewWebhookTargetsFor({ staff, changes })
  await Promise.all(targets.map((target) => postToWorkiom(target.webhookUrl, payload, target.label)))
}
