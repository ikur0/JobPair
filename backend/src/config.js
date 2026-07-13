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

export const config = {
  port: Number(process.env.PORT || 4000),
  frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
  uploadRoot: path.resolve(backendRoot, process.env.UPLOAD_ROOT || './storage/applications'),
  maxFileSize: Number(process.env.MAX_FILE_SIZE_MB || 10) * 1024 * 1024,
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
