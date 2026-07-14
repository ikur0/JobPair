import { config } from './config.js'

export async function sendApplicationToWorkiom(application) {
  if (!config.workiom.webhookUrl) {
    console.warn('Workiom webhook skipped because WORKIOM_WEBHOOK_URL is not configured.')
    return
  }

  const response = await fetch(config.workiom.webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      event: 'application.submitted',
      reference: application.reference,
      opportunityArea: application.area,
      position: application.role,
      fullName: application.fullName,
      mobile: application.mobile,
      email: application.email,
      preferredLanguage: application.language,
      consentGiven: true,
      submittedAt: application.submittedAt,
    }),
    signal: AbortSignal.timeout(config.workiom.timeoutMs),
  })

  if (!response.ok) {
    const responseBody = await response.text().catch(() => '')
    const detail = responseBody.slice(0, 500)
    throw new Error(`Workiom returned HTTP ${response.status}${detail ? `: ${detail}` : ''}`)
  }
}
