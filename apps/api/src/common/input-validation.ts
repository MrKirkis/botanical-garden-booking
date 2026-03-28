export const FULL_NAME_PATTERN = /^[A-Za-zА-Яа-яЁё][A-Za-zА-Яа-яЁё\s'-]{0,118}[A-Za-zА-Яа-яЁё]$/
export const PHONE_PATTERN = /^\+7\d{10}$/

export function sanitizeFullName(value: unknown) {
  return String(value ?? '')
    .replace(/[^A-Za-zА-Яа-яЁё\s'-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function extractRussianPhoneDigits(value: unknown) {
  const digits = String(value ?? '').replace(/\D/g, '')
  if (!digits) return ''

  if (digits[0] === '7' || digits[0] === '8') return digits.slice(1, 11)

  return digits.slice(0, 10)
}

export function normalizePhone(value: unknown) {
  const digits = extractRussianPhoneDigits(value)
  if (!digits) return ''
  return `+7${digits}`
}
