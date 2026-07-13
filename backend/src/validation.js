const validAreas = new Set(['engineering', 'technical', 'operations'])
const validLanguages = new Set(['en', 'tl', 'ur'])

export function validateApplication(body, files) {
  const errors = {}
  const fullName = String(body.name || '').trim()
  const mobile = String(body.mobile || '').trim()
  const email = String(body.email || '').trim().toLowerCase()
  const role = String(body.role || '').trim()

  if (!validAreas.has(body.area)) errors.area = 'Invalid opportunity area.'
  if (!role || role.length > 200) errors.role = 'A valid position is required.'
  if (fullName.length < 3 || fullName.length > 200) errors.name = 'A valid full name is required.'
  if (!/^[+\d][\d\s-]{7,16}$/.test(mobile)) errors.mobile = 'A valid mobile number is required.'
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
