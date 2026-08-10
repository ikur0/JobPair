const validAreas = new Set(['engineering', 'technical', 'operations'])
const validLanguages = new Set(['en', 'tl', 'ar', 'ur'])
const fullNamePattern = /^[\p{L}\p{M}]+(?:[ '\u2019-][\p{L}\p{M}]+)*$/u
const saudiMobilePattern = /^05\d{8}$/
const salaryPattern = /^\d{1,9}(?:\.\d{1,2})?$/

export function validateApplication(body, files) {
  const errors = {}
  const area = String(body.area || '').trim().toLowerCase()
  const fullName = String(body.name || '').trim()
  const nationality = String(body.nationality || '').trim()
  const mobile = String(body.mobile || '').trim()
  const email = String(body.email || '').trim().toLowerCase()
  const currentSalary = String(body.currentSalary || '').trim()
  const expectedSalary = String(body.expectedSalary || '').trim()
  const language = String(body.language || '').trim().toLowerCase()
  const role = String(body.role || '').trim()

  if (!validAreas.has(area)) errors.area = 'Invalid opportunity area.'
  if (!role || role.length > 200) errors.role = 'A valid position is required.'
  if (fullName.length < 3 || fullName.length > 200 || !fullNamePattern.test(fullName)) {
    errors.name = 'The full name must contain letters only.'
  }
  if (nationality.length < 2 || nationality.length > 100 || !/\p{L}/u.test(nationality)) {
    errors.nationality = 'A valid nationality is required.'
  }
  if (!saudiMobilePattern.test(mobile)) {
    errors.mobile = 'A Saudi mobile number in the format 05XXXXXXXX is required.'
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 320) errors.email = 'A valid email is required.'
  if (!salaryPattern.test(currentSalary) || Number(currentSalary) < 0) errors.currentSalary = 'A valid current salary is required.'
  if (!salaryPattern.test(expectedSalary) || Number(expectedSalary) <= 0) errors.expectedSalary = 'A valid expected salary is required.'
  if (!validLanguages.has(language)) errors.language = 'Invalid language.'
  if (body.consent !== 'true') errors.consent = 'Consent is required.'
  if (!files?.cv?.[0]) errors.cv = 'CV is required.'
  if (!files?.iqama?.[0]) errors.iqama = 'Iqama copy is required.'

  return {
    errors,
    data: { area, role, fullName, nationality, mobile, email, currentSalary: Number(currentSalary), expectedSalary: Number(expectedSalary), language },
  }
}
