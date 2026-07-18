import 'dotenv/config'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function boolean(value, fallback) {
  if (value == null) return fallback
  return String(value).toLowerCase() === 'true'
}

function required(name) {
  const value = process.env[name]
  if (!value) throw new Error(`Missing required environment variable: ${name}`)
  return value
}

function trustProxy(value) {
  if (!value || String(value).toLowerCase() === 'false') return false
  if (/^\d+$/.test(value)) return Number(value)
  return value
}

function list(value, fallback = []) {
  if (!value) return fallback
  return String(value).split(',').map((item) => item.trim()).filter(Boolean)
}

const mailEnabled = boolean(process.env.MAIL_ENABLED, Boolean(process.env.SMTP_HOST))
const frontendOrigins = list(process.env.FRONTEND_ORIGIN, [
  'http://localhost:5173',
  'https://opportunities.seder.sa',
  'https://sedertravel.sa',
  'https://www.sedertravel.sa',
  'https://api.sedertravel.sa',
])

const config = {
  port: Number(process.env.PORT || 4000),
  frontendOrigin: frontendOrigins[0],
  frontendOrigins,
  trustProxy: trustProxy(process.env.TRUST_PROXY),
  uploadRoot: path.resolve(backendRoot, process.env.UPLOAD_ROOT || './storage/applications'),
  maxFileSize: Number(process.env.MAX_FILE_SIZE_MB || 10) * 1024 * 1024,
  maxLicenseFiles: Number(process.env.MAX_LICENSE_FILES || 10),
  mail: {
    enabled: mailEnabled,
    host: mailEnabled ? required('SMTP_HOST') : '',
    port: Number(process.env.SMTP_PORT || 587),
    secure: boolean(process.env.SMTP_SECURE, false),
    user: mailEnabled ? required('SMTP_USER') : '',
    password: mailEnabled ? required('SMTP_PASSWORD') : '',
    from: mailEnabled ? required('MAIL_FROM') : '',
  },
  workiom: {
    applicantWebhookUrl: process.env.WORKIOM_APPLICANT_WEBHOOK_URL || process.env.WORKIOM_WEBHOOK_URL || '',
    screenerWebhookUrl: process.env.WORKIOM_SCREENER_WEBHOOK_URL || process.env.WORKIOM_WEBHOOK_URL || '',
    interviewWebhookUrl: process.env.WORKIOM_INTERVIEW_WEBHOOK_URL || process.env.WORKIOM_WEBHOOK_URL || '',
    bulkSyncWebhookUrl: process.env.WORKIOM_BULK_SYNC_WEBHOOK_URL || '',
    timeoutMs: Number(process.env.WORKIOM_TIMEOUT_MS || 10000),
  },
  staff: {
    authSecret: process.env.STAFF_AUTH_SECRET || process.env.DOCUMENT_URL_SECRET || 'dev-staff-auth-secret-change-me',
    bootstrapEmail: process.env.STAFF_BOOTSTRAP_EMAIL || '',
    bootstrapPassword: process.env.STAFF_BOOTSTRAP_PASSWORD || '',
  },
  documents: {
    publicApiUrl: (process.env.PUBLIC_API_URL || '').replace(/\/$/, ''),
    signingSecret: process.env.DOCUMENT_URL_SECRET || '',
  },
  database: {
    server: required('DB_SERVER'),
    port: Number(process.env.DB_PORT || 1433),
    database: required('DB_NAME'),
    user: required('DB_USER'),
    password: required('DB_PASSWORD'),
    options: {
      encrypt: boolean(process.env.DB_ENCRYPT, false),
      trustServerCertificate: boolean(process.env.DB_TRUST_SERVER_CERTIFICATE, true),
    },
    pool: { max: 10, min: 0, idleTimeoutMillis: 30000 },
  },
}

export { config }
export default config
