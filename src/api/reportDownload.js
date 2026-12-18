import { getAccessToken } from './client'

const BASE = import.meta.env.VITE_API_URL ?? '/api'

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

export function downloadCsv(filename, rows) {
  if (!rows?.length) return
  const keys = Object.keys(rows[0])
  const escape = (value) => {
    const text = value == null ? '' : String(value)
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
  }
  const lines = [keys.join(','), ...rows.map((row) => keys.map((key) => escape(row[key])).join(','))]
  saveBlob(new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' }), filename)
}

/** Downloads a CSV the server builds. Returns false when the server did not send one. */
export async function tryServerCsv(path, filename) {
  const response = await fetch(`${BASE}${path}${path.includes('?') ? '&' : '?'}format=csv`, {
    headers: { Authorization: `Bearer ${getAccessToken() || ''}` },
  })
  if (!response.ok) return false
  const type = response.headers.get('content-type') || ''
  if (!type.includes('csv')) return false
  saveBlob(await response.blob(), filename)
  return true
}
