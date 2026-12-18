/**
 * Video links. The rules mirror the server's VideoUrls, which has the final say.
 */
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/
const YOUTUBE_HOSTS = new Set(['youtube.com', 'm.youtube.com', 'youtube-nocookie.com'])

export const PROVIDER_LABEL = { YOUTUBE: 'YouTube', VIMEO: 'Vimeo', MP4: 'MP4' }

/** Returns { provider, videoId, start } for a supported link, or { error }. */
export function parseVideoUrl(text) {
  const value = (text ?? '').trim()
  let url
  try {
    url = new URL(value)
  } catch {
    return { error: 'Paste a full https link.' }
  }
  if (url.protocol !== 'https:' || (url.port && url.port !== '443')) {
    return { error: 'The link must use https.' }
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, '')
  const path = url.pathname
  let id = null
  if (YOUTUBE_HOSTS.has(host)) {
    id = path === '/watch' ? url.searchParams.get('v') : path.match(/^\/(?:shorts|embed|live)\/([^/]+)\/?$/)?.[1]
  } else if (host === 'youtu.be') {
    id = path.match(/^\/([^/]+)\/?$/)?.[1]
  }
  if (id && YOUTUBE_ID.test(id)) {
    const start = clockSeconds(url.searchParams.get('t') ?? url.searchParams.get('start'))
    return { provider: 'YOUTUBE', videoId: id, start }
  }
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const vimeo = path.match(/^(?:\/video)?\/(\d{6,12})\/?$/)?.[1]
    if (vimeo) return { provider: 'VIMEO', videoId: vimeo, start: null }
  }
  if (path.toLowerCase().endsWith('.mp4')) return { provider: 'MP4', videoId: null, start: null }
  return { error: 'Use a YouTube, Vimeo or .mp4 link.' }
}

/** "90", "1m30s", "42s", "1:30" and "1:02:03" all become seconds. Anything else is null. */
export function clockSeconds(text) {
  const value = (text ?? '').trim().toLowerCase()
  if (!value) return null
  if (/^\d+$/.test(value)) return Number(value)
  const units = value.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/)
  if (units && units[0]) return Number(units[1] ?? 0) * 3600 + Number(units[2] ?? 0) * 60 + Number(units[3] ?? 0)
  const parts = value.match(/^(?:(\d+):)?(\d+):([0-5]?\d)$/)
  if (parts) return Number(parts[1] ?? 0) * 3600 + Number(parts[2]) * 60 + Number(parts[3])
  return null
}

export function formatClock(seconds) {
  if (seconds === '' || seconds == null) return ''
  const total = Math.max(0, Math.round(Number(seconds)))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const rest = String(total % 60).padStart(2, '0')
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`
}
