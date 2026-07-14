import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import multer from 'multer'
import { config } from './config.js'

const allowedTypes = {
  cv: new Set([
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/heic',
    'image/heif',
    'image/heic-sequence',
    'image/heif-sequence',
  ]),
  iqama: new Set(['application/pdf', 'image/jpeg', 'image/png']),
  licenses: new Set(['application/pdf', 'image/jpeg', 'image/png']),
}

const safeExtensions = new Set(['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif'])

const storage = multer.diskStorage({
  destination(req, _file, callback) {
    const destination = path.join(config.uploadRoot, req.applicationId)
    fs.mkdirSync(destination, { recursive: true })
    callback(null, destination)
  },
  filename(_req, file, callback) {
    const extension = path.extname(file.originalname).toLowerCase()
    callback(null, `${randomUUID()}${safeExtensions.has(extension) ? extension : ''}`)
  },
})

export const applicationUpload = multer({
  storage,
  limits: { fileSize: config.maxFileSize, files: config.maxLicenseFiles + 2, fields: 12 },
  fileFilter(_req, file, callback) {
    const allowed = allowedTypes[file.fieldname]
    if (!allowed || !allowed.has(file.mimetype)) {
      return callback(new multer.MulterError('LIMIT_UNEXPECTED_FILE', file.fieldname))
    }
    callback(null, true)
  },
}).fields([
  { name: 'cv', maxCount: 1 },
  { name: 'iqama', maxCount: 1 },
  { name: 'licenses', maxCount: config.maxLicenseFiles },
])
