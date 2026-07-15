const validAreas = new Set(['engineering', 'technical', 'operations'])
const validLanguages = new Set(['en', 'tl', 'ar', 'ur'])
const fullNamePattern = /^[\p{L}\p{M}]+(?:[ '\u2019-][\p{L}\p{M}]+)*$/u
const saudiMobilePattern = /^05\d{8}$/

export function validateApplication(body, files) {
  const errors = {}
  const fullName = String(body.name || '').trim()
  const mobile = String(body.mobile || '').trim()
  const email = String(body.email || '').trim().toLowerCase()
  const role = String(body.role || '').trim()

  if (!validAreas.has(body.area)) errors.area = 'Invalid opportunity area.'
  if (!role || role.length > 200) errors.role = 'A valid position is required.'
  if (fullName.length < 3 || fullName.length > 200 || !fullNamePattern.test(fullName)) {
    errors.name = 'The full name must contain letters only.'
  }
  if (!saudiMobilePattern.test(mobile)) {
    errors.mobile = 'A Saudi mobile number in the format 05XXXXXXXX is required.'
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 320) errors.email = 'A valid email is required.'
  if (!validLanguages.has(body.language)) errors.language = 'Invalid language.'
  if (body.consent !== 'true') errors.consent = 'Consent is required.'
  if (!files?.cv?.[0]) errors.cv = 'CV is required.'
  if (!files?.iqama?.[0]) errors.iqama = 'Iqama copy is required.'

  return {
    errors,
    data: { area: body.area, role, fullName, mobile, email, language: body.language },
  }
}
