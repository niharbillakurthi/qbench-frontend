/** Same-site relative path only (blocks open redirects). */
export function safeNextPath(raw) {
  if (typeof raw !== 'string') return null
  const value = raw.trim()
  if (!value.startsWith('/') || value.startsWith('//')) return null
  if (value.includes('://')) return null
  return value
}
