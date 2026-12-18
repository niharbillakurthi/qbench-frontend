import { lazy, Suspense, useMemo, useState } from 'react'
import { CodeBlock } from '../../../shared/components/CodeBlock'
import { RichText } from '../../../shared/components/RichText'

const TOP_BLOCK_TYPES = new Set([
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

function isLegacyFlatBlocks(blocks) {
  if (!blocks?.length) return false
  return !TOP_BLOCK_TYPES.has(blocks[0].type)
}

const VideoPlayer = lazy(() =>
  import('../../../shared/components/VideoPlayer').then((module) => ({ default: module.VideoPlayer }))
)

function slugify(value) {
  return (
    value
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'section'
  )
}

function sectionId(slug, text, seen) {
  const base = slugify(text)
  const count = (seen.get(base) ?? 0) + 1
  seen.set(base, count)
  return `${slug}-${base}${count > 1 ? `-${count}` : ''}`
}

export function headingLinks(blocks, slug) {
  const seen = new Map()
  const links = []
  for (const block of blocks ?? []) {
    if (block.title?.trim()) {
      links.push({ id: block.id ? `${slug}-block-${block.id}` : sectionId(slug, block.title, seen), title: block.title.trim() })
    }
    if (block.type === 'text') {
      for (const sub of block.blocks ?? []) {
        if (sub.type === 'heading' && sub.text?.trim()) {
          links.push({ id: sectionId(slug, sub.text, seen), title: sub.text })
        }
      }
    }
    if (block.type === 'heading' && block.text?.trim()) {
      links.push({ id: sectionId(slug, block.text, seen), title: block.text })
    }
  }
  return links
}

export function Blocks({ blocks, slug, videoCallbacks }) {
  if (isLegacyFlatBlocks(blocks)) {
    return <LegacyBlocks blocks={blocks} slug={slug} />
  }
  return (
    <div className="space-y-8">
      {(blocks ?? []).map((block) => (
        <TopLevelBlock
          key={block.id ?? `${block.type}-${block.title}`}
          block={block}
          slug={slug}
          videoCallbacks={videoCallbacks}
        />
      ))}
    </div>
  )
}

function TopLevelBlock({ block, slug, videoCallbacks }) {
  const sections = headingLinks([block], slug)
  if (block.type === 'text') {
    return (
      <section className="space-y-6">
        {block.title?.trim() && sections[0] && (
          <h2 id={sections[0].id} className="scroll-mt-28 font-display text-2xl font-bold text-navy">
            {block.title}
          </h2>
        )}
        <SubBlocks blocks={block.blocks} slug={slug} />
      </section>
    )
  }
  if (block.type === 'videoLink') {
    return (
      <section>
        {block.title?.trim() && sections[0] && (
          <h2 id={sections[0].id} className="scroll-mt-28 mb-4 font-display text-2xl font-bold text-navy">
            {block.title}
          </h2>
        )}
        <VideoLinkBlock block={block} videoCallbacks={videoCallbacks} />
      </section>
    )
  }
  if (block.type === 'videoUpload') {
    return (
      <section>
        {block.title?.trim() && sections[0] && (
          <h2 id={sections[0].id} className="scroll-mt-28 mb-4 font-display text-2xl font-bold text-navy">
            {block.title}
          </h2>
        )}
        <VideoUploadBlock block={block} videoCallbacks={videoCallbacks} />
      </section>
    )
  }
  if (block.type === 'file') {
    return (
      <section>
        {block.title?.trim() && sections[0] && (
          <h2 id={sections[0].id} className="scroll-mt-28 mb-4 font-display text-2xl font-bold text-navy">
            {block.title}
          </h2>
        )}
        <FileDownloadBlock block={block} />
      </section>
    )
  }
  if (block.type === 'image') {
    return (
      <section>
        {block.title?.trim() && sections[0] && (
          <h2 id={sections[0].id} className="scroll-mt-28 mb-4 font-display text-2xl font-bold text-navy">
            {block.title}
          </h2>
        )}
        <ImageBlock block={block} />
      </section>
    )
  }
  if (block.type === 'quickCheck') {
    return (
      <section>
        {block.title?.trim() && sections[0] && (
          <h2 id={sections[0].id} className="scroll-mt-28 mb-4 font-display text-2xl font-bold text-navy">
            {block.title}
          </h2>
        )}
        <QuickCheckBlock block={block} />
      </section>
    )
  }
  if (block.type === 'embed') {
    return (
      <section>
        {block.title?.trim() && sections[0] && (
          <h2 id={sections[0].id} className="scroll-mt-28 mb-4 font-display text-2xl font-bold text-navy">
            {block.title}
          </h2>
        )}
        <EmbedBlock block={block} />
      </section>
    )
  }
  if (block.type === 'callout') {
    return <ToneCallout block={block} anchor={sections[0]?.id} />
  }
  if (block.type === 'comingSoon') {
    return <ComingSoonCard title={block.title} />
  }
  return null
}

function VideoLinkBlock({ block, videoCallbacks }) {
  if (!block.provider || !block.videoId) return null
  return (
    <div>
      <Suspense fallback={<div className="aspect-video animate-pulse rounded-xl bg-soft" />}>
        <VideoPlayer
          key={`${block.provider}-${block.videoId}-${block.startSeconds ?? 0}`}
          lazy
          provider={block.provider}
          videoId={block.videoId}
          sourceUrl={block.url}
          start={block.startSeconds}
          title={block.videoTitle || 'Lesson video'}
          onReady={videoCallbacks?.onVideoReady}
          onProgress={videoCallbacks?.onVideoProgress}
          onEnded={videoCallbacks?.onVideoEnded}
          onPause={videoCallbacks?.onVideoPause}
        />
      </Suspense>
      {block.videoTitle && <p className="mt-2 text-sm font-semibold text-navy">{block.videoTitle}</p>}
      {block.note && (
        <aside className="mt-5 border-l-4 border-navy bg-soft px-5 py-4">
          <p className="mb-1.5 text-xs font-bold tracking-[0.14em] text-navy uppercase">Note</p>
          <p className="text-[16.5px] leading-relaxed whitespace-pre-line text-ink">{block.note}</p>
        </aside>
      )}
    </div>
  )
}

function VideoUploadBlock({ block, videoCallbacks }) {
  const src = block.playbackUrl || (block.mediaKey ? `/api/media/${block.mediaKey}/stream` : '')
  if (!src) return null
  return (
    <div>
      <Suspense fallback={<div className="aspect-video animate-pulse rounded-xl bg-soft" />}>
        <VideoPlayer
          lazy
          provider="MP4"
          sourceUrl={src}
          title={block.videoTitle || 'Lesson video'}
          thumbnailUrl={block.posterUrl || undefined}
          onReady={videoCallbacks?.onVideoReady}
          onProgress={videoCallbacks?.onVideoProgress}
          onEnded={videoCallbacks?.onVideoEnded}
          onPause={videoCallbacks?.onVideoPause}
        />
      </Suspense>
      {block.videoTitle && <p className="mt-2 text-sm font-semibold text-navy">{block.videoTitle}</p>}
    </div>
  )
}

function FileDownloadBlock({ block }) {
  const href = block.downloadUrl || (block.mediaKey ? `/api/media/${block.mediaKey}` : '')
  if (!href) return null
  const name = block.displayName || 'Download'
  const size =
    typeof block.sizeBytes === 'number'
      ? block.sizeBytes > 1024 * 1024
        ? `${(block.sizeBytes / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(block.sizeBytes / 1024))} KB`
      : ''
  return (
    <div className="flex max-w-[68ch] flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-card px-5 py-4">
      <div>
        <p className="font-semibold text-navy">{name}</p>
        <p className="text-sm text-mute">
          {[block.contentType, size].filter(Boolean).join(' · ')}
          {block.description ? ` — ${block.description}` : ''}
        </p>
      </div>
      <a
        href={href}
        className="rounded-full bg-navy px-4 py-2 text-sm font-semibold text-white no-underline"
        download
      >
        Download
      </a>
    </div>
  )
}

function ImageBlock({ block }) {
  const [lightbox, setLightbox] = useState(null)
  const reduceMotion = useReducedMotion()
  const images = block.images ?? []
  const grid =
    block.layout === 'gallery' ? 'grid gap-4 sm:grid-cols-2' : 'grid gap-4'
  return (
    <>
      <motionClass
        reduceMotion={reduceMotion}
        className={`max-w-[68ch] ${grid}`}
      >
        {images.map((image, index) => {
          const src = image.url ?? (image.key ? `/api/media/${image.key}` : '')
          if (!src) return null
          return (
            <figure key={image.key ?? index}>
              <button
                type="button"
                className="block w-full overflow-hidden rounded-xl border border-line text-left"
                onClick={() => setLightbox({ src, alt: image.alt, caption: image.caption })}
              >
                <img
                  src={src}
                  alt={image.alt ?? ''}
                  className="w-full object-cover"
                  loading="lazy"
                  onError={(event) => {
                    event.currentTarget.replaceWith(
                      Object.assign(document.createElement('div'), {
                        className: 'grid aspect-video place-items-center bg-soft text-sm text-mute',
                        textContent: 'Image unavailable',
                      }),
                    )
                  }}
                />
              </button>
              {image.caption && <figcaption className="mt-2 text-sm text-mute">{image.caption}</figcaption>}
            </figure>
          )
        })}
      </motionClass>
      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={lightbox.alt || 'Image preview'}
          onClick={() => setLightbox(null)}
        >
          <motionClass
            reduceMotion={reduceMotion}
            className="max-h-[90vh] max-w-5xl"
            onClick={(event) => event.stopPropagation()}
          >
            <img src={lightbox.src} alt={lightbox.alt ?? ''} className="max-h-[85vh] w-full object-contain" />
            {lightbox.caption && <p className="mt-2 text-center text-sm text-white/90">{lightbox.caption}</p>}
            <button
              type="button"
              className="mt-3 w-full rounded-full bg-white px-4 py-2 text-sm font-semibold text-navy"
              onClick={() => setLightbox(null)}
            >
              Close
            </button>
          </motionClass>
        </div>
      )}
    </>
  )
}

function QuickCheckBlock({ block }) {
  const reduceMotion = useReducedMotion()
  const [picked, setPicked] = useState(null)
  const [checked, setChecked] = useState(false)
  const correct = picked === block.correctOptionId
  const reset = () => {
    setPicked(null)
    setChecked(false)
  }
  return (
    <div className="max-w-[68ch] rounded-xl border border-line bg-card p-5 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-navy">Quick check</p>
      <p className="mt-2 text-[17px] leading-relaxed text-ink">
        <RichText text={block.question} />
      </p>
      <fieldset className="mt-4 grid gap-2" disabled={checked}>
        <legend className="sr-only">Choose an answer</legend>
        {(block.options ?? []).map((option) => {
          const selected = picked === option.id
          const showResult = checked && selected
          return (
            <label
              key={option.id}
              className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-sm ${
                showResult ? (correct ? 'border-success bg-success/10' : 'border-danger bg-danger/5') : 'border-line'
              }`}
            >
              <input
                type="radio"
                name={`qc-${block.id}`}
                checked={selected}
                onChange={() => setPicked(option.id)}
              />
              <span className="text-ink">
                <RichText text={option.text} />
              </span>
            </label>
          )
        })}
      </fieldset>
      {!checked ? (
        <button
          type="button"
          disabled={!picked}
          className="mt-4 rounded-full bg-navy px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
          onClick={() => setChecked(true)}
        >
          Check answer
        </button>
      ) : (
        <motionClass reduceMotion={reduceMotion} className="mt-4 grid gap-3">
          <p className={`font-semibold ${correct ? 'text-success' : 'text-danger'}`}>
            {correct ? 'Correct!' : 'Not quite.'}
          </p>
          {block.explanation && (
            <p className="text-sm leading-relaxed text-ink">
              <RichText text={block.explanation} />
            </p>
          )}
          <button type="button" className="text-sm font-semibold text-navy underline" onClick={reset}>
            Try again
          </button>
        </motionClass>
      )}
    </div>
  )
}

function EmbedBlock({ block }) {
  if (!block.url) return null
  return (
    <div className="max-w-[68ch]">
      <iframe
        title={block.title || 'Embedded content'}
        src={block.url}
        className="aspect-video w-full rounded-xl border border-line"
        sandbox="allow-scripts allow-same-origin allow-presentation"
        referrerPolicy="strict-origin-when-cross-origin"
        loading="lazy"
      />
    </div>
  )
}

function ToneCallout({ block, anchor }) {
  const tone = block.tone ?? 'info'
  const styles = {
    info: 'border-navy/30 bg-soft',
    tip: 'border-success/40 bg-success/5',
    warning: 'border-warning bg-[#fff8eb]',
  }
  return (
    <aside
      id={anchor}
      className={`max-w-[68ch] scroll-mt-28 rounded-xl border-l-4 px-5 py-4 ${styles[tone] ?? styles.info}`}
    >
      {block.title?.trim() && <p className="mb-1 font-display text-lg font-semibold text-navy">{block.title}</p>}
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-mute">{tone}</p>
      <p className="mt-2 leading-7 text-ink">
        <RichText text={block.text} />
      </p>
    </aside>
  )
}

function ComingSoonCard({ title }) {
  return (
    <div className="max-w-[68ch] rounded-xl border border-dashed border-line bg-soft/60 px-5 py-6 text-center">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-mute">Coming soon</p>
      <p className="mt-2 font-display text-lg font-semibold text-navy">{title?.trim() || 'Content coming soon'}</p>
      <p className="mt-1 text-sm text-mute">This section is being prepared for the course.</p>
    </div>
  )
}

function LegacyBlocks({ blocks, slug }) {
  const seen = new Map()
  return (
    <div className="space-y-6">
      {(blocks ?? []).map((block, index) => {
        const section =
          block.type === 'heading' && block.text?.trim()
            ? { id: sectionId(slug, block.text, seen), title: block.text }
            : null
        return <SubBlock key={`${block.type}-${index}`} block={block} section={section} />
      })}
    </div>
  )
}

function SubBlocks({ blocks, slug }) {
  const seen = new Map()
  return (
    <div className="space-y-6">
      {(blocks ?? []).map((block, index) => {
        const section =
          block.type === 'heading' && block.text?.trim()
            ? { id: sectionId(slug, block.text, seen), title: block.text }
            : null
        return <SubBlock key={`${block.type}-${index}`} block={block} section={section} />
      })}
    </div>
  )
}

function SubBlock({ block, section }) {
  const key = `${block.type}-${section?.id ?? 'sub'}`
  if (block.type === 'heading') {
    return (
      <h2 id={section?.id} key={key} className="scroll-mt-28 pt-5 font-display text-2xl font-bold text-navy">
        {block.text}
      </h2>
    )
  }
  if (block.type === 'paragraph')
    return (
      <p key={key} className="max-w-[68ch] text-[17px] leading-[1.75] text-ink">
        <RichText text={block.text} />
      </p>
    )
  if (block.type === 'list' || block.type === 'steps') {
    const List = block.type === 'steps' ? 'ol' : 'ul'
    return (
      <List
        key={key}
        className={
          block.type === 'steps'
            ? 'max-w-[68ch] list-decimal space-y-2 pl-6 text-[17px] leading-[1.75] marker:font-bold marker:text-navy'
            : 'max-w-[68ch] list-disc space-y-2 pl-6 text-[17px] leading-[1.75] marker:text-navy'
        }
      >
        {block.items.map((item, itemIndex) => (
          <li key={itemIndex}>
            <RichText text={item} />
          </li>
        ))}
      </List>
    )
  }
  if (block.type === 'callout') {
    return (
      <aside key={key} className="max-w-[68ch] rounded-xl bg-soft p-5">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-danger">{block.title}</p>
        <p className="mt-2 leading-7 text-ink">
          <RichText text={block.text} />
        </p>
      </aside>
    )
  }
  if (block.type === 'equation') {
    return (
      <div
        key={key}
        className="relative overflow-x-auto rounded-xl border border-line bg-card px-5 py-7 text-center shadow-sm"
      >
        <p className="min-w-max whitespace-nowrap font-mono text-[15px] leading-7 text-ink sm:text-base">
          <RichText text={block.text} />
        </p>
        {block.label && <span className="absolute right-3 top-2 text-xs font-semibold text-mute">{block.label}</span>}
      </div>
    )
  }
  if (block.type === 'table') {
    return (
      <div
        key={key}
        tabIndex={0}
        className="max-w-full overflow-x-auto rounded-xl border border-line bg-card focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
      >
        <table className="w-full min-w-[560px] border-collapse text-left text-sm">
          <thead className="bg-soft text-ink">
            <tr>
              {block.head.map((cell, cellIndex) => (
                <th key={cellIndex} scope="col" className="border-b border-line px-4 py-3 font-semibold">
                  <RichText text={cell} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row, rowIndex) => (
              <tr key={rowIndex} className="odd:bg-card even:bg-surface/70">
                {row.map((cell, cellIndex) => (
                  <td key={cellIndex} className="border-b border-line px-4 py-3 align-top">
                    <RichText text={cell} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }
  if (block.type === 'code')
    return (
      <CodeBlock
        key={key}
        code={block.code}
        label={block.file || 'Code'}
        kind={block.file === 'Terminal' ? 'terminal' : 'code'}
      />
    )
  if (block.type === 'image') {
    return (
      <figure key={key} className="max-w-[68ch]">
        <img src={block.mediaUrl} alt={block.alt} className="w-full rounded-xl border border-line" />
        {block.caption && <figcaption className="mt-2 text-sm text-mute">{block.caption}</figcaption>}
      </figure>
    )
  }
  if (block.type === 'quote') {
    return (
      <blockquote key={key} className="max-w-[68ch] border-l-4 border-navy pl-4">
        <p className="text-[17px] leading-[1.75] text-ink">
          <RichText text={block.text} />
        </p>
        {block.attribution && <footer className="mt-2 text-sm text-mute">{block.attribution}</footer>}
      </blockquote>
    )
  }
  if (block.type === 'divider') return <hr key={key} className="max-w-[68ch] border-line" />
  if (block.type === 'comingSoon' || block.type === 'pending') {
    return <ComingSoonCard key={key} />
  }
  return null
}

function useReducedMotion() {
  return useMemo(() => {
    if (typeof window === 'undefined') return false
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  }, [])
}

function motionClass({ children, reduceMotion, className = '', ...props }) {
  const motion = reduceMotion ? '' : 'transition-opacity duration-200'
  return (
    <div className={`${motion} ${className}`.trim()} {...props}>
      {children}
    </div>
  )
}

export function PendingBox({ title, detail }) {
  return (
    <div className="mt-4 max-w-[68ch] rounded-xl border border-dashed border-warning bg-card px-4 py-4">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-warning">Pending</p>
      <p className="mt-1 font-medium text-ink">{title}</p>
      {detail && <p className="mt-1 text-sm text-mute">Waiting for: {detail}</p>}
    </div>
  )
}