import fs from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import multer from 'multer'
import { config } from './config.js'
import { getPool, sql } from './database.js'
import { applicationUpload, UnsupportedFileTypeError } from './upload.js'
import { validateApplication } from './validation.js'
import { sendApplicationConfirmation } from './mailer.js'
import { sendApplicationToWorkiom } from './workiom.js'
import { createDocumentUrls, hasValidDocumentSignature } from './documentUrls.js'

const app = express()

app.disable('x-powered-by')
app.set('trust proxy', config.trustProxy)
app.use(helmet())
app.use(cors({ origin: config.frontendOrigin, methods: ['GET', 'POST'] }))
app.use(express.json({ limit: '100kb' }))

app.get('/api/documents/:applicationId/:filename', async (req, res, next) => {
  const { applicationId, filename } = req.params
  const isValidId = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(applicationId)
  const isValidFilename = /^[0-9a-f-]{36}\.(pdf|doc|docx|jpe?g|png|webp|heic|heif)$/i.test(filename)

  if (!isValidId || !isValidFilename || !hasValidDocumentSignature(applicationId, filename, req.query.signature)) {
    return res.status(403).json({ message: 'Invalid document URL.' })
  }

  const filePath = path.join(config.uploadRoot, applicationId, filename)
  try {
    await fs.access(filePath)
    res.set({
      'Cache-Control': 'private, no-store',
      'Content-Disposition': `inline; filename="${filename}"`,
    })
    return res.sendFile(filePath)
  } catch (error) {
    if (error.code === 'ENOENT') return res.status(404).json({ message: 'Document not found.' })
    return next(error)
  }
})

app.get('/api/health', async (_req, res, next) => {
  try {
    const pool = await getPool()
    await pool.request().query('SELECT 1 AS healthy')
    res.json({ status: 'ok', database: 'connected' })
  } catch (error) {
    next(error)
  }
})

const applicationLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
})

app.post(
  '/api/applications',
  applicationLimiter,
  (req, _res, next) => { req.applicationId = randomUUID(); next() },
  applicationUpload,
  async (req, res, next) => {
    const uploadDirectory = path.join(config.uploadRoot, req.applicationId)
    const { errors, data } = validateApplication(req.body, req.files)

    if (Object.keys(errors).length) {
      await fs.rm(uploadDirectory, { recursive: true, force: true })
      return res.status(422).json({ message: 'Please correct the application fields.', errors })
    }

    const applicantId = req.applicationId
    const reference = `JP-${new Date().getUTCFullYear()}-${applicantId.slice(0, 8).toUpperCase()}`
    let transaction

    try {
      const pool = await getPool()
      transaction = new sql.Transaction(pool)
      await transaction.begin()

      await new sql.Request(transaction)
        .input('id', sql.UniqueIdentifier, applicantId)
        .input('reference', sql.NVarChar(30), reference)
        .input('area', sql.NVarChar(50), data.area)
        .input('position', sql.NVarChar(200), data.role)
        .input('fullName', sql.NVarChar(200), data.fullName)
        .input('mobile', sql.NVarChar(30), data.mobile)
        .input('email', sql.NVarChar(320), data.email)
        .input('currentSalary', sql.Decimal(12, 2), data.currentSalary)
        .input('expectedSalary', sql.Decimal(12, 2), data.expectedSalary)
        .input('language', sql.NVarChar(10), data.language)
        .query(`
          INSERT INTO dbo.Applicants
            (Id, ApplicationReference, OpportunityArea, Position, FullName, Mobile, Email, CurrentSalary, ExpectedSalary, PreferredLanguage, ConsentGiven)
          VALUES
            (@id, @reference, @area, @position, @fullName, @mobile, @email, @currentSalary, @expectedSalary, @language, 1)
        `)

      for (const [documentType, values] of Object.entries(req.files || {})) {
        for (const file of values) {
          const relativePath = path.relative(config.uploadRoot, file.path).replaceAll('\\', '/')
          await new sql.Request(transaction)
            .input('id', sql.UniqueIdentifier, randomUUID())
            .input('applicantId', sql.UniqueIdentifier, applicantId)
            .input('documentType', sql.NVarChar(30), documentType)
            .input('originalName', sql.NVarChar(260), path.basename(file.originalname))
            .input('storedName', sql.NVarChar(260), file.filename)
            .input('relativePath', sql.NVarChar(500), relativePath)
            .input('mimeType', sql.NVarChar(100), file.mimetype)
            .input('size', sql.BigInt, file.size)
            .query(`
              INSERT INTO dbo.ApplicantDocuments
                (Id, ApplicantId, DocumentType, OriginalFileName, StoredFileName, RelativePath, MimeType, FileSizeBytes)
              VALUES
                (@id, @applicantId, @documentType, @originalName, @storedName, @relativePath, @mimeType, @size)
            `)
        }
      }

      const documents = createDocumentUrls(applicantId, req.files)
      await transaction.commit()
      const completedApplication = {
        ...data,
        reference,
        submittedAt: new Date().toISOString(),
        documents,
      }
      await Promise.all([
        sendApplicationConfirmation(completedApplication).catch((error) => {
          console.error(`Confirmation email failed for application ${reference}:`, error)
        }),
        sendApplicationToWorkiom(completedApplication).catch((error) => {
          console.error(`Workiom webhook failed for application ${reference}:`, error)
        }),
      ])
      res.status(201).json({ message: 'Application received.', reference })
    } catch (error) {
      if (transaction) await transaction.rollback().catch(() => {})
      await fs.rm(uploadDirectory, { recursive: true, force: true })
      next(error)
    }
  },
)

app.use(async (error, req, res, _next) => {
  console.error(error)
  if (req.applicationId) {
    await fs.rm(path.join(config.uploadRoot, req.applicationId), { recursive: true, force: true }).catch(() => {})
  }
  if (error instanceof multer.MulterError) {
    let message = 'One or more uploaded files are invalid.'
    if (error.code === 'LIMIT_FILE_SIZE') {
      message = `Each file must be ${config.maxFileSize / 1024 / 1024} MB or smaller.`
    } else if (error.code === 'LIMIT_UNEXPECTED_FILE') {
      message = `Unexpected file field or too many files: ${error.field}.`
    }
    return res.status(422).json({ message })
  }
  if (error instanceof UnsupportedFileTypeError) {
    return res.status(422).json({ message: `The file type selected for ${error.field} is not supported.` })
  }
  res.status(500).json({ message: 'The application could not be saved. Please try again.' })
})

await fs.mkdir(config.uploadRoot, { recursive: true })
app.listen(config.port, () => {
  console.log(`Job opportunities API listening on http://localhost:${config.port}`)
})
