import nodemailer from 'nodemailer'
import { config } from './config.js'

let transporter

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.mail.host,
      port: config.mail.port,
      secure: config.mail.secure,
      auth: {
        user: config.mail.user,
        pass: config.mail.password,
      },
    })
  }

  return transporter
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  })[character])
}

export async function sendApplicationConfirmation(application) {
  if (!config.mail.enabled) {
    console.warn('Application confirmation email skipped because mail is not configured.')
    return
  }

  const name = escapeHtml(application.fullName)
  const position = escapeHtml(application.role)
  const reference = escapeHtml(application.reference)

  await getTransporter().sendMail({
    from: config.mail.from,
    to: application.email,
    subject: `Application received - ${application.reference}`,
    text: [
      `Hello ${application.fullName},`,
      '',
      `We have received your application for ${application.role}.`,
      `Application reference: ${application.reference}`,
      '',
      'Our recruitment team will review your profile and contact you if there is a match.',
      '',
      'Seder Group Recruitment',
    ].join('\n'),
    html: `
      <p>Hello ${name},</p>
      <p>We have received your application for <strong>${position}</strong>.</p>
      <p>Application reference: <strong>${reference}</strong></p>
      <p>Our recruitment team will review your profile and contact you if there is a match.</p>
      <p>Seder Group Recruitment</p>
    `,
  })
}
