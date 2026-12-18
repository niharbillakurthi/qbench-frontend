const TOP = new Set([
  'text',
  'videoLink',
  'videoUpload',
  'image',
  'file',
  'quickCheck',
  'embed',
  'callout',
  'comingSoon',
])

export function isLegacyFlatBlocks(blocks) {
  if (!blocks?.length) return false
  return !TOP.has(blocks[0].type)
}

export function newId() {
  return crypto.randomUUID()
}

export function nowIso() {
  return new Date().toISOString()
}

export function newBlock(type) {
  const base = {
    id: newId(),
    type,
    title: '',
    hidden: false,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  }
  switch (type) {
    case 'text':
      return { ...base, blocks: [{ type: 'paragraph', text: '' }] }
    case 'videoLink':
      return { ...base, url: '', videoTitle: '', startSeconds: 0, durationSeconds: '', note: '' }
    case 'videoUpload':
      return {
        ...base,
        mediaKey: '',
        videoTitle: '',
        posterKey: '',
        captionsKey: '',
        durationSeconds: '',
        startSeconds: 0,
      }
    case 'file':
      return { ...base, mediaKey: '', displayName: '', description: '' }
    case 'image':
      return { ...base, layout: 'single', images: [] }
    case 'quickCheck': {
      const a = newId()
      const b = newId()
      return {
        ...base,
        question: '',
        options: [
          { id: a, text: '' },
          { id: b, text: '' },
        ],
        correctOptionId: a,
        explanation: '',
      }
    }
    case 'embed':
      return { ...base, url: '' }
    case 'callout':
      return { ...base, tone: 'info', text: '' }
    case 'comingSoon':
      return { ...base, what: '', waitingFor: '' }
    default:
      return base
  }
}

export function templates(name) {
  if (name === 'video-notes') {
    return [
      newBlock('videoLink'),
      { ...newBlock('text'), blocks: [{ type: 'heading', text: 'Notes' }, { type: 'paragraph', text: '' }] },
    ]
  }
  return []
}

export function blockPreview(block) {
  if (block.title?.trim()) return block.title.trim()
  switch (block.type) {
    case 'text': {
      const sub = block.blocks?.[0]
      if (sub?.type === 'heading') return sub.text || 'Text'
      if (sub?.text) return words(sub.text)
      return 'Text'
    }
    case 'videoLink':
      return block.videoTitle?.trim() || block.url?.trim() || 'Video link'
    case 'image':
      return block.images?.length ? `${block.images.length} image(s)` : 'Image'
    case 'quickCheck':
      return words(block.question) || 'Quick check'
    case 'embed':
      return block.url?.trim() || 'Embed'
    case 'callout':
      return words(block.text) || 'Callout'
    case 'comingSoon':
      return block.what?.trim() || 'Coming soon'
    default:
      return block.type
  }
}

function words(text) {
  const value = (text ?? '').trim().replace(/\s+/g, ' ')
  if (!value) return ''
  return value.length > 48 ? `${value.slice(0, 48)}…` : value
}

function cleanDuration(value) {
  if (value === '' || value == null) return undefined
  const n = Number(value)
  return Number.isFinite(n) ? n : undefined
}

/** Drop server read-only / UI-only fields before PUT draft. */
export function blocksForSave(blocks) {
  return (blocks ?? []).map((block) => {
    if (block.type === 'videoLink') {
      const { provider, videoId, ...rest } = block
      return {
        ...rest,
        durationSeconds: cleanDuration(rest.durationSeconds),
      }
    }
    if (block.type === 'videoUpload') {
      const { playbackUrl, posterUrl, captionsUrl, ...rest } = block
      return {
        ...rest,
        durationSeconds: cleanDuration(rest.durationSeconds),
        posterKey: rest.posterKey || undefined,
        captionsKey: rest.captionsKey || undefined,
      }
    }
    if (block.type === 'image') {
      return {
        ...block,
        images: (block.images ?? []).map(({ key, alt, caption }) => ({
          key,
          alt,
          caption: caption ?? '',
        })),
      }
    }
    return block
  })
}

/**
 * Drop image/video/file refs whose media keys are gone from the library.
 * Returns { blocks, removed } so the editor can toast and persist a clean draft.
 */
export function dropMissingMedia(blocks, knownKeys) {
  if (!knownKeys) return { blocks: blocks ?? [], removed: 0 }
  let removed = 0
  const next = []
  for (const block of blocks ?? []) {
    if (block.type === 'image') {
      const images = []
      for (const image of block.images ?? []) {
        if (image.key && knownKeys.has(image.key)) images.push(image)
        else removed += 1
      }
      if (images.length) next.push({ ...block, images })
      continue
    }
    if (block.type === 'videoUpload' || block.type === 'file') {
      if (block.mediaKey && !knownKeys.has(block.mediaKey)) {
        removed += 1
        continue
      }
      let cleaned = block
      if (block.posterKey && !knownKeys.has(block.posterKey)) {
        cleaned = { ...cleaned, posterKey: '' }
        removed += 1
      }
      if (block.captionsKey && !knownKeys.has(block.captionsKey)) {
        cleaned = { ...cleaned, captionsKey: '' }
        removed += 1
      }
      next.push(cleaned)
      continue
    }
    next.push(block)
  }
  return { blocks: next, removed }
}

export function countMissingMedia(blocks, knownKeys) {
  if (!knownKeys) return 0
  return dropMissingMedia(blocks, knownKeys).removed
}

/** True when every block has the fields the API requires — used to skip noisy autosave 400s. */
export function blocksReadyForDraft(blocks, knownKeys) {
  for (const block of blocks ?? []) {
    switch (block.type) {
      case 'videoLink': {
        const url = (block.url ?? '').trim()
        if (!url) return false
        break
      }
      case 'videoUpload':
      case 'file': {
        const key = (block.mediaKey ?? '').trim()
        if (!key) return false
        if (knownKeys && !knownKeys.has(key)) return false
        break
      }
      case 'image': {
        const images = block.images ?? []
        if (!images.length) return false
        if (images.some((image) => !(image.key ?? '').trim() || !(image.alt ?? '').trim())) return false
        if (knownKeys && images.some((image) => !knownKeys.has(image.key))) return false
        break
      }
      case 'embed':
        if (!(block.url ?? '').trim()) return false
        break
      case 'callout':
        if (!(block.text ?? '').trim()) return false
        break
      case 'quickCheck': {
        if (!(block.question ?? '').trim()) return false
        const options = block.options ?? []
        if (options.length < 2 || options.some((option) => !(option.text ?? '').trim())) return false
        if (!options.some((option) => option.id === block.correctOptionId)) return false
        break
      }
      default:
        break
    }
  }
  return true
}

export const ADD_BLOCK_TYPES = [
  { type: 'text', icon: '☰', label: 'Text', desc: 'Headings, lists, tables, and code' },
  { type: 'videoLink', icon: '▶', label: 'Video: link (YouTube/Vimeo)', desc: 'Paste a YouTube or Vimeo URL' },
  { type: 'videoUpload', icon: '▣', label: 'Video: upload from computer', desc: 'MP4, WebM, or MOV' },
  { type: 'image', icon: '▷', label: 'Image', desc: 'Upload photos with alt text' },
  { type: 'file', icon: '📎', label: 'File', desc: 'PDF, CSV, notebooks, Touchstone…' },
  { type: 'quickCheck', icon: '?', label: 'Quick check', desc: 'Multiple-choice question' },
  { type: 'embed', icon: '⧉', label: 'Embed', desc: 'Allowlisted iframe URL' },
  { type: 'callout', icon: '!', label: 'Callout', desc: 'Info, tip, or warning banner' },
  { type: 'comingSoon', icon: '…', label: 'Coming soon', desc: 'Placeholder (details stay admin-only)' },
]

export const TEXT_SUB_TYPES = [
  { type: 'heading', label: 'Heading' },
  { type: 'paragraph', label: 'Paragraph' },
  { type: 'list', label: 'Bullet list' },
  { type: 'steps', label: 'Numbered steps' },
  { type: 'callout', label: 'Callout' },
  { type: 'equation', label: 'Equation' },
  { type: 'table', label: 'Table' },
  { type: 'code', label: 'Code' },
]

export function newTextSub(type) {
  switch (type) {
    case 'heading':
      return { type: 'heading', text: '' }
    case 'paragraph':
      return { type: 'paragraph', text: '' }
    case 'list':
    case 'steps':
      return { type, items: [''] }
    case 'callout':
      return { type: 'callout', title: '', text: '' }
    case 'equation':
      return { type: 'equation', label: '', text: '' }
    case 'table':
      return { type: 'table', head: ['Column'], rows: [['']] }
    case 'code':
      return { type: 'code', file: '', code: '' }
    default:
      return { type: 'paragraph', text: '' }
  }
}