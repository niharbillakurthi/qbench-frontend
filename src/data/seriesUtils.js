const TRACK_LABELS = {
  DEVICES: 'Devices',
  SENSING: 'Sensing',
  COMMUNICATION: 'Communication',
  OTHER: 'Other',
}

const AUDIENCE_LABELS = {
  UG: 'Undergraduate',
  PG: 'Postgraduate',
  UG_PG: 'UG & PG',
}

const ACCENT = {
  signal: { strip: 'bg-signal', border: 'border-signal', text: 'text-signal', badge: 'bg-signal/10 text-signal' },
  sense: { strip: 'bg-navy', border: 'border-navy', text: 'text-navy', badge: 'bg-navy/10 text-navy' },
  comm: { strip: 'bg-warning', border: 'border-warning', text: 'text-warning', badge: 'bg-warning/10 text-warning' },
  other: { strip: 'bg-mute', border: 'border-mute', text: 'text-mute', badge: 'bg-soft text-mute' },
}

export function trackLabel(track) {
  if (!track) return ''
  return TRACK_LABELS[track] ?? track.replace(/_/g, ' ')
}

export function audienceLabel(audience) {
  if (!audience) return ''
  return AUDIENCE_LABELS[audience] ?? audience
}

export function accentClasses(accentColor) {
  return ACCENT[accentColor] ?? ACCENT.signal
}

export function seriesStatusLabel(status) {
  if (status === 'COMING_SOON') return 'Coming soon'
  return 'Available'
}

export function normalizeKitItem(entry) {
  if (entry == null) return null
  if (typeof entry === 'string') return { item: entry, use: '' }
  return { item: entry.item ?? entry.name ?? '', use: entry.use ?? entry.body ?? '' }
}

export function normalizeTool(entry) {
  if (entry == null) return null
  if (typeof entry === 'string') return { name: entry, use: '' }
  return { name: entry.name ?? entry.item ?? '', use: entry.use ?? '' }
}

export function sortBySeriesNumber(courses) {
  return [...(courses ?? [])].sort((a, b) => {
    const na = a.seriesNumber ?? 999
    const nb = b.seriesNumber ?? 999
    return na - nb
  })
}

export function parseHomeFaq(raw) {
  if (!raw) return []
  try {
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (!Array.isArray(data)) return []
    return data
      .map((row) => ({
        question: row.question ?? row.q ?? '',
        answer: row.answer ?? row.a ?? '',
      }))
      .filter((row) => row.question)
  } catch {
    return []
  }
}

export function journeyRowTitle(row) {
  return row.title ?? row.name ?? ''
}

export function journeyRowBody(row) {
  return row.body ?? row.text ?? row.labs ?? ''
}

export function journeyRowMeta(row) {
  if (row.weeks) return row.weeks
  if (row.from && row.to) return `${row.from}–${row.to}`
  if (row.mode) return row.mode
  return ''
}