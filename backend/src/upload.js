import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import multer from 'multer'
import { config } from './config.js'

const uploadRules = {
  cv: {
    extensions: new Set(['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif']),
    mimeTypes: new Set([
      'application/pdf',
      'application/x-pdf',
      'application/msword',
      'application/word',
      'application/x-msword',
      'application/vnd.ms-word',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
      'image/heic',
      'image/heif',
      'image/heic-sequence',
      'image/heif-sequence',
    ]),
  },
  iqama: {
    extensions: new Set(['.pdf', '.jpg', '.jpeg', '.png']),
    mimeTypes: new Set(['application/pdf', 'application/x-pdf', 'image/jpeg', 'image/jpg', 'image/png']),
  },
  licenses: {
    extensions: new Set(['.pdf', '.jpg', '.jpeg', '.png']),
    mimeTypes: new Set(['application/pdf', 'application/x-pdf', 'image/jpeg', 'image/jpg', 'image/png']),
  },
}

const safeExtensions = new Set(['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif'])
const genericMimeTypes = new Set(['', 'application/octet-stream'])

export class UnsupportedFileTypeError extends Error {
  constructor(fieldname) {
    super(`Unsupported file type for ${fieldname}.`)
    this.name = 'UnsupportedFileTypeError'
    this.field = fieldname
  }
}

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
    const rule = uploadRules[file.fieldname]
    const extension = path.extname(file.originalname).toLowerCase()
    const hasAllowedExtension = rule?.extensions.has(extension)
    const hasAllowedMimeType = rule?.mimeTypes.has(file.mimetype) || genericMimeTypes.has(file.mimetype)

    if (!hasAllowedExtension || !hasAllowedMimeType) {
      return callback(new UnsupportedFileTypeError(file.fieldname))
    }
    callback(null, true)
  },
}).fields([
  { name: 'cv', maxCount: 1 },
  { name: 'iqama', maxCount: 1 },
  { name: 'licenses', maxCount: config.maxLicenseFiles },
])
