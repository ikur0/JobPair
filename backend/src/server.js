import fs from 'node:fs/promises'
import path from 'node:path'
import { createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto'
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
import { sendApplicantReviewToWorkiom, sendApplicantSnapshotToWorkiom, sendApplicationToWorkiom } from './workiom.js'
import { createDocumentUrl, createDocumentUrls, hasValidDocumentSignature } from './documentUrls.js'

const app = express()
const allowedFrontendOrigins = Array.isArray(config.frontendOrigins)
  ? config.frontendOrigins
  : String(config.frontendOrigin || '').split(',').map((origin) => origin.trim()).filter(Boolean)

app.disable('x-powered-by')
app.set('trust proxy', config.trustProxy)
app.use(helmet())
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedFrontendOrigins.includes(origin)) return callback(null, true)
    return callback(new Error(`Origin not allowed by CORS: ${origin}`))
  },
  methods: ['GET', 'POST', 'PATCH'],
}))
app.use(express.json({ limit: '100kb' }))

const staffRoles = new Set(['admin', 'screener', 'interviewer'])
const allowedStatuses = new Set(['Rejected', 'Recommended', 'Shortlisted', 'Over Budget'])
const allowedInterviewDecisions = new Set(['A', 'B', 'C', 'Rejected'])

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase()
}

function hashPassword(password) {
  const salt = randomBytes(16).toString('base64url')
  const hash = scryptSync(password, salt, 64).toString('base64url')
  return `scrypt$${salt}$${hash}`
}

function verifyPassword(password, storedHash) {
  const [scheme, salt, expected] = String(storedHash || '').split('$')
  if (scheme !== 'scrypt' || !salt || !expected) return false
  const actual = scryptSync(password, salt, 64)
  const expectedBuffer = Buffer.from(expected, 'base64url')
  return actual.length === expectedBuffer.length && timingSafeEqual(actual, expectedBuffer)
}

function signStaffToken(user) {
  const payload = Buffer.from(JSON.stringify({
    sub: user.id,
    email: user.email,
    role: user.role,
    exp: Math.floor(Date.now() / 1000) + (8 * 60 * 60),
  })).toString('base64url')
  const signature = createHmac('sha256', config.staff.authSecret).update(payload).digest('base64url')
  return `${payload}.${signature}`
}

function verifyStaffToken(token) {
  const [payload, signature] = String(token || '').split('.')
  if (!payload || !signature) return null
  const expected = createHmac('sha256', config.staff.authSecret).update(payload).digest('base64url')
  const actualBuffer = Buffer.from(signature)
  const expectedBuffer = Buffer.from(expected)
  if (actualBuffer.length !== expectedBuffer.length || !timingSafeEqual(actualBuffer, expectedBuffer)) return null
  const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
  if (!claims.exp || claims.exp < Math.floor(Date.now() / 1000)) return null
  return claims
}

async function requireStaff(req, res, next) {
  try {
    const auth = req.get('authorization') || ''
    const claims = verifyStaffToken(auth.startsWith('Bearer ') ? auth.slice(7) : '')
    if (!claims) return res.status(401).json({ message: 'Sign in is required.' })

    const pool = await getPool()
    const result = await pool.request()
      .input('id', sql.UniqueIdentifier, claims.sub)
      .query(`
        SELECT Id, FullName, Email, Role
        FROM dbo.StaffUsers
        WHERE Id = @id AND IsActive = 1
      `)

    const user = result.recordset[0]
    if (!user) return res.status(401).json({ message: 'Sign in is required.' })
    req.staff = {
      id: user.Id,
      fullName: user.FullName,
      email: user.Email,
      role: user.Role,
    }
    return next()
  } catch (error) {
    return next(error)
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.staff?.role)) return res.status(403).json({ message: 'You do not have permission for this action.' })
    return next()
  }
}

function csvValue(value) {
  const text = value == null ? '' : String(value)
  return `"${text.replaceAll('"', '""')}"`
}

function staffUsersCsv(users) {
  const headers = ['Full name', 'Email', 'Role', 'Active', 'Created at', 'Updated at']
  const rows = users.map((user) => [
    user.fullName,
    user.email,
    user.role,
    user.isActive ? 'Yes' : 'No',
    user.createdAt?.toISOString?.() || user.createdAt,
    user.updatedAt?.toISOString?.() || user.updatedAt,
  ])
  return [headers, ...rows].map((row) => row.map(csvValue).join(',')).join('\r\n')
}

const workiomBulkSyncJob = {
  id: null,
  status: 'idle',
  startedAt: null,
  finishedAt: null,
  startedBy: null,
  pageSize: 50,
  total: 0,
  processed: 0,
  synced: 0,
  failed: 0,
  currentPage: 0,
  totalPages: 0,
  lastReference: null,
  errors: [],
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function publicBulkSyncJob() {
  return {
    ...workiomBulkSyncJob,
    errors: workiomBulkSyncJob.errors.slice(-25),
  }
}

async function loadApplicantsForWorkiomSync(pool, page, pageSize) {
  const offset = (page - 1) * pageSize
  const result = await pool.request()
    .input('offset', sql.Int, offset)
    .input('pageSize', sql.Int, pageSize)
    .query(`
      SELECT COUNT(*) OVER() AS totalCount, *
      FROM (${applicantSelect()}) AS Applicants
      ORDER BY submittedAt ASC
      OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY
    `)

  const total = result.recordset[0]?.totalCount || 0
  const applicants = result.recordset.map(({ totalCount, ...applicant }) => applicant)
  return { total, applicants }
}

async function runWorkiomBulkSync({ pageSize, delayMs, staff }) {
  try {
    const pool = await getPool()
    let page = 1
    let totalPages = 1

    while (page <= totalPages && workiomBulkSyncJob.status === 'running') {
      const { total, applicants } = await loadApplicantsForWorkiomSync(pool, page, pageSize)
      workiomBulkSyncJob.total = total
      totalPages = Math.max(1, Math.ceil(total / pageSize))
      workiomBulkSyncJob.totalPages = totalPages
      workiomBulkSyncJob.currentPage = page

      if (!applicants.length) break

      for (const applicant of applicants) {
        if (workiomBulkSyncJob.status !== 'running') break
        try {
          applicant.documents = await loadApplicantDocuments(pool, applicant.id)
          await sendApplicantSnapshotToWorkiom({ applicant, staff })
          workiomBulkSyncJob.synced += 1
          workiomBulkSyncJob.lastReference = applicant.reference
        } catch (error) {
          console.error(`Workiom bulk resync failed for application ${applicant.reference}:`, error)
          workiomBulkSyncJob.failed += 1
          workiomBulkSyncJob.errors.push({ id: applicant.id, reference: applicant.reference, message: error.message })
          workiomBulkSyncJob.errors = workiomBulkSyncJob.errors.slice(-100)
        } finally {
          workiomBulkSyncJob.processed += 1
        }

        if (delayMs) await sleep(delayMs)
      }

      page += 1
    }

    if (workiomBulkSyncJob.status === 'running') {
      workiomBulkSyncJob.status = 'completed'
    }
  } catch (error) {
    console.error('Workiom bulk resync stopped:', error)
    workiomBulkSyncJob.status = 'failed'
    workiomBulkSyncJob.errors.push({ message: error.message })
  } finally {
    if (workiomBulkSyncJob.status === 'stopping') {
      workiomBulkSyncJob.status = 'stopped'
    }
    workiomBulkSyncJob.finishedAt = new Date().toISOString()
  }
}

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

app.post('/api/staff/login', async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body.email)
    const password = String(req.body.password || '')
    const requestedRole = String(req.body.role || '').trim().toLowerCase()

    if (!email || !password || !staffRoles.has(requestedRole)) {
      return res.status(422).json({ message: 'Enter a valid staff login.' })
    }

    const pool = await getPool()
    const result = await pool.request()
      .input('email', sql.NVarChar(320), email)
      .query(`
        SELECT Id, FullName, Email, Role, PasswordHash
        FROM dbo.StaffUsers
        WHERE Email = @email AND IsActive = 1
      `)

    const user = result.recordset[0]
    if (!user || user.Role !== requestedRole || !verifyPassword(password, user.PasswordHash)) {
      return res.status(401).json({ message: 'Invalid email, password, or account type.' })
    }

    const staffUser = { id: user.Id, fullName: user.FullName, email: user.Email, role: user.Role }
    res.json({ token: signStaffToken(staffUser), user: staffUser })
  } catch (error) {
    next(error)
  }
})

app.post('/api/staff/users', requireStaff, requireRole('admin'), async (req, res, next) => {
  try {
    const fullName = String(req.body.fullName || '').trim()
    const email = normalizeEmail(req.body.email)
    const role = String(req.body.role || '').trim().toLowerCase()
    const password = String(req.body.password || '')

    if (fullName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !staffRoles.has(role) || password.length < 8) {
      return res.status(422).json({ message: 'Enter a name, email, role, and password of at least 8 characters.' })
    }

    const id = randomUUID()
    const pool = await getPool()
    await pool.request()
      .input('id', sql.UniqueIdentifier, id)
      .input('fullName', sql.NVarChar(200), fullName)
      .input('email', sql.NVarChar(320), email)
      .input('role', sql.NVarChar(30), role)
      .input('passwordHash', sql.NVarChar(500), hashPassword(password))
      .query(`
        INSERT INTO dbo.StaffUsers (Id, FullName, Email, Role, PasswordHash)
        VALUES (@id, @fullName, @email, @role, @passwordHash)
      `)

    res.status(201).json({ user: { id, fullName, email, role } })
  } catch (error) {
    if (error.number === 2627 || error.number === 2601) return res.status(409).json({ message: 'A user with this email already exists.' })
    next(error)
  }
})

app.get('/api/staff/users', requireStaff, requireRole('admin'), async (req, res, next) => {
  try {
    const query = String(req.query.query || '').trim()
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1)
    const pageSize = Math.min(50, Math.max(10, Number.parseInt(req.query.pageSize, 10) || 20))
    const offset = (page - 1) * pageSize
    const pool = await getPool()
    const request = pool.request()
      .input('offset', sql.Int, offset)
      .input('pageSize', sql.Int, pageSize)
    let where = ''

    if (query) {
      request.input('query', sql.NVarChar(320), `%${query}%`)
      where = 'WHERE FullName LIKE @query OR Email LIKE @query'
    }

    const result = await request.query(`
        SELECT COUNT(*) OVER() AS totalCount,
          Id AS id,
          FullName AS fullName,
          Email AS email,
          Role AS role,
          IsActive AS isActive,
          CreatedAt AS createdAt,
          UpdatedAt AS updatedAt
        FROM dbo.StaffUsers
        ${where}
        ORDER BY CreatedAt DESC
        OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY
      `)

    const total = result.recordset[0]?.totalCount || 0
    const users = result.recordset.map(({ totalCount, ...user }) => user)
    res.json({ users, page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) })
  } catch (error) {
    next(error)
  }
})

app.get('/api/staff/users/report.csv', requireStaff, requireRole('admin'), async (req, res, next) => {
  try {
    const query = String(req.query.query || '').trim()
    const pool = await getPool()
    const request = pool.request()
    let where = ''

    if (query) {
      request.input('query', sql.NVarChar(320), `%${query}%`)
      where = 'WHERE FullName LIKE @query OR Email LIKE @query'
    }

    const result = await request.query(`
      SELECT
        FullName AS fullName,
        Email AS email,
        Role AS role,
        IsActive AS isActive,
        CreatedAt AS createdAt,
        UpdatedAt AS updatedAt
      FROM dbo.StaffUsers
      ${where}
      ORDER BY CreatedAt DESC
    `)

    const filename = `staff-users-${new Date().toISOString().slice(0, 10)}.csv`
    res.set({
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    })
    res.send(`\uFEFF${staffUsersCsv(result.recordset)}`)
  } catch (error) {
    next(error)
  }
})

app.patch('/api/staff/users/:id', requireStaff, requireRole('admin'), async (req, res, next) => {
  try {
    const isActive = Boolean(req.body.isActive)
    if (req.params.id === req.staff.id && !isActive) {
      return res.status(422).json({ message: 'You cannot disable your own account.' })
    }

    const pool = await getPool()
    const result = await pool.request()
      .input('id', sql.UniqueIdentifier, req.params.id)
      .input('isActive', sql.Bit, isActive)
      .query(`
        UPDATE dbo.StaffUsers
        SET IsActive = @isActive, UpdatedAt = SYSUTCDATETIME()
        OUTPUT
          inserted.Id AS id,
          inserted.FullName AS fullName,
          inserted.Email AS email,
          inserted.Role AS role,
          inserted.IsActive AS isActive,
          inserted.CreatedAt AS createdAt,
          inserted.UpdatedAt AS updatedAt
        WHERE Id = @id
      `)

    const updatedUser = result.recordset[0]
    if (!updatedUser) return res.status(404).json({ message: 'User not found.' })
    res.json({ user: updatedUser })
  } catch (error) {
    next(error)
  }
})

function applicantSelect() {
  return `
    SELECT
      Id AS id,
      ApplicationReference AS reference,
      OpportunityArea AS area,
      Position AS position,
      FullName AS name,
      Nationality AS nationality,
      Mobile AS mobile,
      Email AS email,
      CurrentSalary AS currentSalary,
      ExpectedSalary AS expectedSalary,
      Status AS status,
      InterviewDecision AS interviewDecision,
      ReassignedPosition AS reassignedPosition,
      PreferredLanguage AS preferredLanguage,
      CreatedAt AS submittedAt,
      UpdatedAt AS updatedAt
    FROM dbo.Applicants
  `
}

async function loadApplicantDocuments(pool, applicantId) {
  const result = await pool.request()
    .input('applicantId', sql.UniqueIdentifier, applicantId)
    .query(`
      SELECT
        Id AS id,
        DocumentType AS type,
        OriginalFileName AS originalName,
        StoredFileName AS storedName,
        MimeType AS mimeType,
        FileSizeBytes AS size,
        CreatedAt AS uploadedAt
      FROM dbo.ApplicantDocuments
      WHERE ApplicantId = @applicantId
      ORDER BY CreatedAt ASC
    `)

  return result.recordset.reduce((groups, document) => {
    const item = {
      ...document,
      url: createDocumentUrl(applicantId, document.storedName),
    }
    return {
      ...groups,
      [document.type]: [...(groups[document.type] || []), item],
    }
  }, { cv: [], iqama: [], licenses: [] })
}

async function loadApplicantReviewers(pool, applicantId) {
  const result = await pool.request()
    .input('applicantId', sql.UniqueIdentifier, applicantId)
    .query(`
      WITH ReviewEvents AS (
        SELECT
          CASE
            WHEN Audit.FieldName IN (N'status', N'expectedSalary') THEN N'screening'
            WHEN Audit.FieldName IN (N'interviewDecision', N'reassignedPosition') THEN N'interview'
          END AS reviewType,
          Audit.FieldName AS fieldName,
          Audit.OldValue AS oldValue,
          Audit.NewValue AS newValue,
          Audit.CreatedAt AS changedAt,
          Staff.FullName AS staffName,
          Staff.Email AS staffEmail,
          Staff.Role AS staffRole,
          ROW_NUMBER() OVER (
            PARTITION BY CASE
              WHEN Audit.FieldName IN (N'status', N'expectedSalary') THEN N'screening'
              WHEN Audit.FieldName IN (N'interviewDecision', N'reassignedPosition') THEN N'interview'
            END
            ORDER BY Audit.CreatedAt DESC
          ) AS rowNumber
        FROM dbo.ApplicantAuditEvents Audit
        INNER JOIN dbo.StaffUsers Staff ON Staff.Id = Audit.StaffUserId
        WHERE Audit.ApplicantId = @applicantId
          AND Audit.FieldName IN (N'status', N'expectedSalary', N'interviewDecision', N'reassignedPosition')
      )
      SELECT reviewType, fieldName, oldValue, newValue, changedAt, staffName, staffEmail, staffRole
      FROM ReviewEvents
      WHERE rowNumber = 1
    `)

  return result.recordset.reduce((reviewers, event) => ({
    ...reviewers,
    [event.reviewType]: {
      fieldName: event.fieldName,
      oldValue: event.oldValue,
      newValue: event.newValue,
      changedAt: event.changedAt,
      staffName: event.staffName,
      staffEmail: event.staffEmail,
      staffRole: event.staffRole,
    },
  }), { screening: null, interview: null })
}

app.get('/api/staff/applicants', requireStaff, async (req, res, next) => {
  try {
    const query = String(req.query.query || '').trim()
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1)
    const pageSize = Math.min(50, Math.max(10, Number.parseInt(req.query.pageSize, 10) || 20))
    const offset = (page - 1) * pageSize
    const pool = await getPool()
    const request = pool.request()
      .input('offset', sql.Int, offset)
      .input('pageSize', sql.Int, pageSize)
    let where = ''

    if (query) {
      request.input('query', sql.NVarChar(260), `%${query}%`)
      where = `
        WHERE ApplicationReference LIKE @query
          OR FullName LIKE @query
          OR Email LIKE @query
          OR Mobile LIKE @query
          OR Position LIKE @query
      `
    }

    const result = await request.query(`
      SELECT COUNT(*) OVER() AS totalCount, *
      FROM (${applicantSelect()} ${where}) AS Applicants
      ORDER BY submittedAt DESC
      OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY
    `)

    const total = result.recordset[0]?.totalCount || 0
    const applicants = result.recordset.map(({ totalCount, ...applicant }) => applicant)
    res.json({ applicants, page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) })
  } catch (error) {
    next(error)
  }
})

app.get('/api/staff/applicants/:id', requireStaff, async (req, res, next) => {
  try {
    const pool = await getPool()
    const result = await pool.request()
      .input('id', sql.UniqueIdentifier, req.params.id)
      .query(`${applicantSelect()} WHERE Id = @id`)

    const applicant = result.recordset[0]
    if (!applicant) return res.status(404).json({ message: 'Applicant not found.' })
    applicant.documents = await loadApplicantDocuments(pool, req.params.id)
    applicant.reviewers = await loadApplicantReviewers(pool, req.params.id)
    res.json({ applicant })
  } catch (error) {
    next(error)
  }
})

app.post('/api/staff/workiom/resync', requireStaff, requireRole('admin'), async (req, res, next) => {
  try {
    const applicantId = String(req.body.applicantId || '').trim()
    const page = Math.max(1, Number.parseInt(req.body.page, 10) || 1)
    const pageSize = Math.min(100, Math.max(1, Number.parseInt(req.body.pageSize, 10) || 25))
    const offset = (page - 1) * pageSize
    const pool = await getPool()
    const request = pool.request()
      .input('offset', sql.Int, offset)
      .input('pageSize', sql.Int, pageSize)

    let where = ''
    if (applicantId) {
      request.input('applicantId', sql.UniqueIdentifier, applicantId)
      where = 'WHERE id = @applicantId'
    }

    const result = await request.query(`
      SELECT COUNT(*) OVER() AS totalCount, *
      FROM (${applicantSelect()}) AS Applicants
      ${where}
      ORDER BY submittedAt ASC
      OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY
    `)

    const total = result.recordset[0]?.totalCount || 0
    const synced = []
    const failed = []

    for (const { totalCount, ...applicant } of result.recordset) {
      try {
        applicant.documents = await loadApplicantDocuments(pool, applicant.id)
        await sendApplicantSnapshotToWorkiom({ applicant, staff: req.staff })
        synced.push({ id: applicant.id, reference: applicant.reference })
      } catch (error) {
        console.error(`Workiom resync failed for application ${applicant.reference}:`, error)
        failed.push({ id: applicant.id, reference: applicant.reference, message: error.message })
      }
    }

    res.json({
      message: 'Workiom resync batch finished.',
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
      synced,
      failed,
    })
  } catch (error) {
    next(error)
  }
})

app.post('/api/staff/workiom/resync/bulk', requireStaff, requireRole('admin'), async (req, res) => {
  if (workiomBulkSyncJob.status === 'running') {
    return res.status(409).json({ message: 'A Workiom bulk resync is already running.', job: publicBulkSyncJob() })
  }

  const pageSize = Math.min(100, Math.max(1, Number.parseInt(req.body.pageSize, 10) || 50))
  const delayMs = Math.min(10000, Math.max(1000, Number.parseInt(req.body.delayMs, 10) || 1500))

  Object.assign(workiomBulkSyncJob, {
    id: randomUUID(),
    status: 'running',
    startedAt: new Date().toISOString(),
    finishedAt: null,
    startedBy: {
      id: req.staff.id,
      fullName: req.staff.fullName,
      email: req.staff.email,
    },
    pageSize,
    total: 0,
    processed: 0,
    synced: 0,
    failed: 0,
    currentPage: 0,
    totalPages: 0,
    lastReference: null,
    errors: [],
  })

  runWorkiomBulkSync({ pageSize, delayMs, staff: req.staff })
  res.status(202).json({ message: 'Workiom bulk resync started.', job: publicBulkSyncJob() })
})

app.get('/api/staff/workiom/resync/bulk', requireStaff, requireRole('admin'), (_req, res) => {
  res.json({ job: publicBulkSyncJob() })
})

app.post('/api/staff/workiom/resync/bulk/stop', requireStaff, requireRole('admin'), (_req, res) => {
  if (workiomBulkSyncJob.status !== 'running') {
    return res.status(409).json({ message: 'No Workiom bulk resync is running.', job: publicBulkSyncJob() })
  }
  workiomBulkSyncJob.status = 'stopping'
  res.json({ message: 'Workiom bulk resync is stopping.', job: publicBulkSyncJob() })
})

app.patch('/api/staff/applicants/:id', requireStaff, async (req, res, next) => {
  try {
    const updates = []
    const pool = await getPool()
    const currentResult = await pool.request()
      .input('id', sql.UniqueIdentifier, req.params.id)
      .query(`${applicantSelect()} WHERE Id = @id`)

    const current = currentResult.recordset[0]
    if (!current) return res.status(404).json({ message: 'Applicant not found.' })

    if (Object.hasOwn(req.body, 'status')) {
      if (!['screener', 'admin'].includes(req.staff.role)) return res.status(403).json({ message: 'Only Screeners and Admins can change status.' })
      const status = String(req.body.status || '').trim()
      if (!allowedStatuses.has(status)) return res.status(422).json({ message: 'Choose a valid status.' })
      updates.push({ field: 'Status', apiField: 'status', value: status, type: sql.NVarChar(30), oldValue: current.status })
    }

    if (Object.hasOwn(req.body, 'expectedSalary')) {
      if (!['screener', 'admin'].includes(req.staff.role)) return res.status(403).json({ message: 'Only Screeners and Admins can change expected salary.' })
      const expectedSalary = Number(req.body.expectedSalary)
      if (!Number.isFinite(expectedSalary) || expectedSalary <= 0) return res.status(422).json({ message: 'Enter a valid expected salary.' })
      updates.push({ field: 'ExpectedSalary', apiField: 'expectedSalary', value: expectedSalary, type: sql.Decimal(12, 2), oldValue: current.expectedSalary })
    }

    if (Object.hasOwn(req.body, 'interviewDecision')) {
      if (!['interviewer', 'admin'].includes(req.staff.role)) return res.status(403).json({ message: 'Only Interviewers and Admins can change interview decisions.' })
      const interviewDecision = String(req.body.interviewDecision || '').trim()
      if (!allowedInterviewDecisions.has(interviewDecision)) return res.status(422).json({ message: 'Choose a valid interview decision.' })
      updates.push({ field: 'InterviewDecision', apiField: 'interviewDecision', value: interviewDecision, type: sql.NVarChar(50), oldValue: current.interviewDecision })
    }

    if (Object.hasOwn(req.body, 'reassignedPosition')) {
      if (!['interviewer', 'admin'].includes(req.staff.role)) return res.status(403).json({ message: 'Only Interviewers and Admins can change reassigned position.' })
      const reassignedPosition = String(req.body.reassignedPosition || '').trim()
      updates.push({ field: 'ReassignedPosition', apiField: 'reassignedPosition', value: reassignedPosition || null, type: sql.NVarChar(200), oldValue: current.reassignedPosition })
    }

    if (!updates.length) return res.status(422).json({ message: 'No supported applicant changes were provided.' })

    const transaction = new sql.Transaction(pool)
    await transaction.begin()
    try {
      const updateRequest = new sql.Request(transaction)
        .input('id', sql.UniqueIdentifier, req.params.id)
      const setSql = updates.map((update, index) => {
        updateRequest.input(`value${index}`, update.type, update.value)
        return `${update.field} = @value${index}`
      }).join(', ')

      await updateRequest.query(`
        UPDATE dbo.Applicants
        SET ${setSql}, UpdatedAt = SYSUTCDATETIME()
        WHERE Id = @id
      `)

      for (const update of updates) {
        await new sql.Request(transaction)
          .input('id', sql.UniqueIdentifier, randomUUID())
          .input('applicantId', sql.UniqueIdentifier, req.params.id)
          .input('staffUserId', sql.UniqueIdentifier, req.staff.id)
          .input('fieldName', sql.NVarChar(80), update.apiField)
          .input('oldValue', sql.NVarChar(500), update.oldValue == null ? null : String(update.oldValue))
          .input('newValue', sql.NVarChar(500), update.value == null ? null : String(update.value))
          .query(`
            INSERT INTO dbo.ApplicantAuditEvents (Id, ApplicantId, StaffUserId, FieldName, OldValue, NewValue)
            VALUES (@id, @applicantId, @staffUserId, @fieldName, @oldValue, @newValue)
          `)
      }

      await transaction.commit()
    } catch (error) {
      await transaction.rollback().catch(() => {})
      throw error
    }

    const updatedResult = await pool.request()
      .input('id', sql.UniqueIdentifier, req.params.id)
      .query(`${applicantSelect()} WHERE Id = @id`)
    const applicant = updatedResult.recordset[0]
    applicant.documents = await loadApplicantDocuments(pool, req.params.id)
    applicant.reviewers = await loadApplicantReviewers(pool, req.params.id)
    try {
      await sendApplicantReviewToWorkiom({ applicant, staff: req.staff, changes: updates })
    } catch (error) {
      console.error(`Workiom review webhook failed for application ${applicant.reference}:`, error)
      return res.status(502).json({
        message: 'Applicant was saved, but Workiom could not be updated. Check the Workiom automation mapping and try sync again.',
        applicant,
      })
    }
    res.json({ applicant })
  } catch (error) {
    next(error)
  }
})

async function ensureBootstrapStaffUser() {
  if (!config.staff.bootstrapEmail || !config.staff.bootstrapPassword) {
    console.warn('Staff bootstrap user was skipped: STAFF_BOOTSTRAP_EMAIL and STAFF_BOOTSTRAP_PASSWORD are not set.')
    return
  }

  const email = normalizeEmail(config.staff.bootstrapEmail)
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || config.staff.bootstrapPassword.length < 8) {
    console.warn('Staff bootstrap user was skipped: STAFF_BOOTSTRAP_EMAIL or STAFF_BOOTSTRAP_PASSWORD is invalid.')
    return
  }

  try {
    const pool = await getPool()
    const existing = await pool.request()
      .input('email', sql.NVarChar(320), email)
      .query('SELECT Id FROM dbo.StaffUsers WHERE Email = @email')

    if (existing.recordset.length) return

    await pool.request()
      .input('id', sql.UniqueIdentifier, randomUUID())
      .input('fullName', sql.NVarChar(200), 'System Admin')
      .input('email', sql.NVarChar(320), email)
      .input('role', sql.NVarChar(30), 'admin')
      .input('passwordHash', sql.NVarChar(500), hashPassword(config.staff.bootstrapPassword))
      .query(`
        INSERT INTO dbo.StaffUsers (Id, FullName, Email, Role, PasswordHash)
        VALUES (@id, @fullName, @email, @role, @passwordHash)
      `)

    console.log(`Created bootstrap Admin user: ${email}`)
  } catch (error) {
    console.warn('Staff bootstrap user could not be created. Run backend/sql/init.sql and restart the API.', error.message)
  }
}

async function ensureStaffSchema() {
  const pool = await getPool()
  await pool.request().query(`
    IF COL_LENGTH(N'dbo.Applicants', N'InterviewDecision') IS NULL
    BEGIN
      ALTER TABLE dbo.Applicants ADD InterviewDecision NVARCHAR(50) NULL;
    END;

    IF COL_LENGTH(N'dbo.Applicants', N'ReassignedPosition') IS NULL
    BEGIN
      ALTER TABLE dbo.Applicants ADD ReassignedPosition NVARCHAR(200) NULL;
    END;

    IF OBJECT_ID(N'dbo.StaffUsers', N'U') IS NULL
    BEGIN
      CREATE TABLE dbo.StaffUsers (
        Id UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_StaffUsers PRIMARY KEY,
        FullName NVARCHAR(200) NOT NULL,
        Email NVARCHAR(320) NOT NULL CONSTRAINT UQ_StaffUsers_Email UNIQUE,
        Role NVARCHAR(30) NOT NULL,
        PasswordHash NVARCHAR(500) NOT NULL,
        IsActive BIT NOT NULL CONSTRAINT DF_StaffUsers_IsActive DEFAULT 1,
        CreatedAt DATETIME2(0) NOT NULL CONSTRAINT DF_StaffUsers_CreatedAt DEFAULT SYSUTCDATETIME(),
        UpdatedAt DATETIME2(0) NOT NULL CONSTRAINT DF_StaffUsers_UpdatedAt DEFAULT SYSUTCDATETIME(),
        CONSTRAINT CK_StaffUsers_Role CHECK (Role IN (N'admin', N'screener', N'interviewer'))
      );

      CREATE INDEX IX_StaffUsers_Role ON dbo.StaffUsers (Role);
    END;

    IF OBJECT_ID(N'dbo.ApplicantAuditEvents', N'U') IS NULL
    BEGIN
      CREATE TABLE dbo.ApplicantAuditEvents (
        Id UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_ApplicantAuditEvents PRIMARY KEY,
        ApplicantId UNIQUEIDENTIFIER NOT NULL,
        StaffUserId UNIQUEIDENTIFIER NOT NULL,
        FieldName NVARCHAR(80) NOT NULL,
        OldValue NVARCHAR(500) NULL,
        NewValue NVARCHAR(500) NULL,
        CreatedAt DATETIME2(0) NOT NULL CONSTRAINT DF_ApplicantAuditEvents_CreatedAt DEFAULT SYSUTCDATETIME(),
        CONSTRAINT FK_ApplicantAuditEvents_Applicants
          FOREIGN KEY (ApplicantId) REFERENCES dbo.Applicants(Id) ON DELETE CASCADE,
        CONSTRAINT FK_ApplicantAuditEvents_StaffUsers
          FOREIGN KEY (StaffUserId) REFERENCES dbo.StaffUsers(Id)
      );

      CREATE INDEX IX_ApplicantAuditEvents_ApplicantId ON dbo.ApplicantAuditEvents (ApplicantId, CreatedAt DESC);
    END;
  `)
}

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
        .input('nationality', sql.NVarChar(100), data.nationality)
        .input('mobile', sql.NVarChar(30), data.mobile)
        .input('email', sql.NVarChar(320), data.email)
        .input('currentSalary', sql.Decimal(12, 2), data.currentSalary)
        .input('expectedSalary', sql.Decimal(12, 2), data.expectedSalary)
        .input('language', sql.NVarChar(10), data.language)
        .query(`
          INSERT INTO dbo.Applicants
            (Id, ApplicationReference, OpportunityArea, Position, FullName, Nationality, Mobile, Email, CurrentSalary, ExpectedSalary, PreferredLanguage, ConsentGiven)
          VALUES
            (@id, @reference, @area, @position, @fullName, @nationality, @mobile, @email, @currentSalary, @expectedSalary, @language, 1)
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
        id: applicantId,
        applicantId,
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
await ensureStaffSchema()
await ensureBootstrapStaffUser()
app.listen(config.port, () => {
  console.log(`Job opportunities API listening on http://localhost:${config.port}`)
})
