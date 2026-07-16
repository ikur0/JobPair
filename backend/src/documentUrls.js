import { createHmac, timingSafeEqual } from 'node:crypto'
import { config } from './config.js'

function signatureFor(applicationId, filename) {
  return createHmac('sha256', config.documents.signingSecret)
    .update(`${applicationId}:${filename}`)
    .digest('hex')
}

export function createDocumentUrl(applicationId, filename) {
  if (!config.documents.publicApiUrl || !config.documents.signingSecret) {
    throw new Error('PUBLIC_API_URL and DOCUMENT_URL_SECRET are required for document URLs.')
  }

  const signature = signatureFor(applicationId, filename)
  return `${config.documents.publicApiUrl}/api/documents/${applicationId}/${encodeURIComponent(filename)}?signature=${signature}`
}

export function createDocumentUrls(applicationId, files) {
  if (!config.documents.publicApiUrl || !config.documents.signingSecret) {
    throw new Error('PUBLIC_API_URL and DOCUMENT_URL_SECRET are required for document URLs.')
  }

  return Object.fromEntries(Object.entries(files || {}).map(([documentType, values]) => {
    const urls = values.map(({ filename }) => createDocumentUrl(applicationId, filename))
    return [documentType, documentType === 'licenses' ? urls : urls[0]]
  }))
}

export function hasValidDocumentSignature(applicationId, filename, suppliedSignature) {
  if (!config.documents.signingSecret || typeof suppliedSignature !== 'string') return false

  const expected = Buffer.from(signatureFor(applicationId, filename), 'hex')
  const supplied = Buffer.from(suppliedSignature, 'hex')
  return supplied.length === expected.length && timingSafeEqual(supplied, expected)
}
