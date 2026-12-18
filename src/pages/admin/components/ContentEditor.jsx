import { useCallback, useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError, getAccessToken } from '../../../api/client'
import { MediaPicker } from '../MediaLibraryPage'
import { useConfirm } from '../../../shared/components/Confirm'
import { useToast } from '../../../shared/components/Toast'
import { VideoPlayer } from '../../../shared/components/VideoPlayer'
import { parseVideoUrl, PROVIDER_LABEL } from '../../../shared/video'
import { fieldClass, labelClass } from './admin.css'
import {
  ADD_BLOCK_TYPES,
  TEXT_SUB_TYPES,
  blockPreview,
  blocksForSave,
  blocksReadyForDraft,
  countMissingMedia,
  dropMissingMedia,
  newBlock,
  newId,
  newTextSub,
  nowIso,
  templates,
} from './contentBlocks'

export function ContentEditor({ courseId, moduleId, contentPath, previewHref }) {
  const toast = useToast()
  const confirm = useConfirm()
  const client = useQueryClient()
  const query = useQuery({
    queryKey: ['module-content', courseId, moduleId],
    queryFn: () => api(contentPath('/content')),
    enabled: Boolean(courseId && moduleId),
  })
  const mediaLibrary = useQuery({
    queryKey: ['admin-media-keys'],
    queryFn: async () => {
      const rows = await api('/admin/media')
      return new Set((rows ?? []).map((row) => row.key).filter(Boolean))
    },
    staleTime: 30_000,
  })
  const knownKeys = mediaLibrary.data
  const [blocks, setBlocks] = useState(null)
  const [rowVersion, setRowVersion] = useState(0)
  const [savedAt, setSavedAt] = useState(null)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(() => new Set())
  const [focusId, setFocusId] = useState(null)
  const [menu, setMenu] = useState(null)
  const [addAt, setAddAt] = useState(null)
  const [dismissedTemplate, setDismissedTemplate] = useState(false)
  const [dragId, setDragId] = useState(null)
  const [dropIndex, setDropIndex] = useState(null)
  const dirtyRef = useRef(false)
  const blocksRef = useRef([])
  const rowRef = useRef(0)

  useEffect(() => {
    if (!query.data || dirty) return
    setBlocks(query.data.blocks ?? [])
    setRowVersion(query.data.rowVersion ?? 0)
    setSavedAt(query.data.savedAt ?? null)
  }, [query.data, dirty])

  useEffect(() => {
    dirtyRef.current = dirty
    blocksRef.current = blocks ?? []
    rowRef.current = rowVersion
  }, [dirty, blocks, rowVersion])

  const skipAutosave = useRef(false)

  const patchBlocks = useCallback((updater) => {
    setBlocks((current) => {
      const next = typeof updater === 'function' ? updater(current ?? []) : updater
      return next
    })
    skipAutosave.current = false
    setDirty(true)
  }, [])

  const fail = async (exception) => {
    if (exception instanceof ApiError && exception.reason === 'CONFLICT') {
      const reload = await confirm({
        title: 'Someone else changed this module',
        message: `${exception.message} Reload their version? Your unsaved content edits will be lost.`,
        action: 'Reload',
        danger: true,
      })
      if (reload) {
        setDirty(false)
        await query.refetch()
      }
      return
    }
    if (exception instanceof ApiError && (exception.status === 400 || exception.reason === 'INVALID_BLOCK')) {
      skipAutosave.current = true
    }
    toast(exception instanceof ApiError ? exception.message : 'Save failed', 'err')
  }

  const saveDraft = useCallback(async () => {
    if (!blocks || saving) return false
    const cleaned = dropMissingMedia(blocks, knownKeys)
    const draftBlocks = cleaned.blocks
    if (cleaned.removed) {
      setBlocks(draftBlocks)
      setDirty(true)
      toast(
        cleaned.removed === 1
          ? 'Removed 1 missing media file from this draft'
          : `Removed ${cleaned.removed} missing media files from this draft`,
      )
      client.invalidateQueries({ queryKey: ['admin-media-keys'] })
    }
    if (!blocksReadyForDraft(draftBlocks, knownKeys)) {
      toast('Finish required fields before saving (video URL, image alt text, uploads…).', 'err')
      return false
    }
    setSaving(true)
    try {
      const saved = await api(contentPath('/content/draft'), {
        method: 'PUT',
        body: JSON.stringify({ rowVersion, blocks: blocksForSave(draftBlocks) }),
      })
      setBlocks(saved.blocks ?? [])
      setRowVersion(saved.rowVersion ?? rowVersion)
      setSavedAt(saved.savedAt ?? new Date().toISOString())
      setDirty(false)
      skipAutosave.current = false
      client.invalidateQueries({ queryKey: ['module-tree', courseId] })
      return true
    } catch (exception) {
      await fail(exception)
      return false
    } finally {
      setSaving(false)
    }
  }, [blocks, saving, rowVersion, contentPath, courseId, client, toast, knownKeys])

  const saveRef = useRef(saveDraft)
  saveRef.current = saveDraft

  const knownKeysRef = useRef(knownKeys)
  knownKeysRef.current = knownKeys

  useEffect(() => {
    const timer = setInterval(() => {
      if (!dirtyRef.current || skipAutosave.current) return
      // Incomplete / missing-media blocks return 400 — wait until the draft is valid.
      if (!blocksReadyForDraft(blocksRef.current, knownKeysRef.current)) return
      saveRef.current()
    }, 10000)
    return () => clearInterval(timer)
  }, [])

  const missingCount = countMissingMedia(blocks ?? [], knownKeys)

  useEffect(() => {
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        saveRef.current()
        return
      }
      if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return
      const id = focusId
      if (!id) return
      event.preventDefault()
      patchBlocks((list) => {
        const index = list.findIndex((block) => block.id === id)
        if (index < 0) return list
        const next = event.key === 'ArrowUp' ? index - 1 : index + 1
        if (next < 0 || next >= list.length) return list
        const copy = [...list]
        const [item] = copy.splice(index, 1)
        copy.splice(next, 0, item)
        return copy
      })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [focusId, patchBlocks])

  const publish = async () => {
    const ok = await saveDraft()
    if (!ok) return
    try {
      await api(contentPath('/content/publish'), { method: 'POST', body: '{}' })
      toast('Content published')
      await query.refetch()
      client.invalidateQueries({ queryKey: ['module-tree', courseId] })
    } catch (exception) {
      await fail(exception)
    }
  }

  const restoreVersion = async (version) => {
    const ok = await confirm({
      title: `Restore version ${version}?`,
      message: 'Your current draft will be replaced with this snapshot.',
      action: 'Restore',
      danger: true,
    })
    if (!ok) return
    try {
      const restored = await api(contentPath(`/content/versions/${version}/restore`), { method: 'POST' })
      setBlocks(restored.blocks ?? [])
      setRowVersion(restored.rowVersion ?? rowVersion)
      setSavedAt(restored.savedAt ?? null)
      setDirty(false)
      toast('Version restored')
      setHistoryOpen(false)
    } catch (exception) {
      await fail(exception)
    }
  }

  const [, tick] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => tick((value) => value + 1), 30000)
    return () => clearInterval(timer)
  }, [])

  if (query.error) return <p className="text-danger">{query.error.message}</p>
  if (query.isLoading || !blocks) {
    return (
      <div className="grid gap-3">
        <div className="h-24 animate-pulse rounded-xl bg-soft" />
        <div className="h-40 animate-pulse rounded-xl bg-soft" />
      </div>
    )
  }

  const insertBlock = (type, index = blocks.length) => {
    patchBlocks((list) => {
      const copy = [...list]
      copy.splice(index, 0, newBlock(type))
      return copy
    })
    setAddAt(null)
  }

  const applyTemplate = (name) => {
    patchBlocks(templates(name))
  }

  const duplicate = (id) => {
    patchBlocks((list) => {
      const index = list.findIndex((block) => block.id === id)
      if (index < 0) return list
      const source = list[index]
      const clone = JSON.parse(JSON.stringify(source))
      clone.id = newId()
      clone.createdAt = nowIso()
      clone.updatedAt = nowIso()
      const copy = [...list]
      copy.splice(index + 1, 0, clone)
      return copy
    })
    setMenu(null)
  }

  const move = (id, delta) => {
    patchBlocks((list) => {
      const index = list.findIndex((block) => block.id === id)
      const next = index + delta
      if (index < 0 || next < 0 || next >= list.length) return list
      const copy = [...list]
      const [item] = copy.splice(index, 1)
      copy.splice(next, 0, item)
      return copy
    })
    setMenu(null)
  }

  const remove = async (id) => {
    const block = blocks.find((item) => item.id === id)
    const ok = await confirm({
      title: 'Delete this block?',
      message: block ? `Remove “${blockPreview(block)}” from the lesson.` : 'This cannot be undone.',
      action: 'Delete',
      danger: true,
    })
    if (!ok) return
    patchBlocks((list) => list.filter((item) => item.id !== id))
    setMenu(null)
  }

  const toggleHidden = (id) => {
    patchBlocks((list) =>
      list.map((block) => (block.id === id ? { ...block, hidden: !block.hidden, updatedAt: nowIso() } : block))
    )
    setMenu(null)
  }

  const toggleCollapsed = (id) => {
    setCollapsed((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const onDragStart = (id) => setDragId(id)

  const onDropAt = (index) => {
    if (!dragId) return
    patchBlocks((list) => {
      const from = list.findIndex((block) => block.id === dragId)
      if (from < 0) return list
      let target = index
      if (from < target) target -= 1
      if (from === target) return list
      const copy = [...list]
      const [item] = copy.splice(from, 1)
      copy.splice(target, 0, item)
      return copy
    })
    setDragId(null)
    setDropIndex(null)
  }

  const showTemplate = blocks.length === 0 && !dismissedTemplate

  return (
    <div className="relative pb-24">
      {showTemplate && (
        <div className="rounded-xl border border-dashed border-line bg-soft/50 p-6 text-center">
          <p className="font-display text-xl font-bold text-navy">Start with a template</p>
          <p className="mt-2 text-sm text-mute">Pick a starting layout or add blocks one at a time.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              className="rounded-full bg-navy px-4 py-2 text-sm font-semibold text-white"
              onClick={() => {
                applyTemplate('video-notes')
                setDismissedTemplate(true)
              }}
            >
              Video + notes
            </button>
            <button
              type="button"
              className="rounded-full border border-line bg-card px-4 py-2 text-sm font-semibold text-navy"
              onClick={() => setDismissedTemplate(true)}
            >
              Blank
            </button>
          </div>
        </div>
      )}

      <ul className="grid gap-3">
        <DropSlot index={0} active={dropIndex === 0} onDragOver={() => setDropIndex(0)} onDrop={() => onDropAt(0)} />
        {blocks.map((block, index) => (
          <li key={block.id}>
            <BlockCard
              block={block}
              collapsed={collapsed.has(block.id)}
              menuOpen={menu === block.id}
              dragging={dragId === block.id}
              onFocus={() => setFocusId(block.id)}
              onToggleCollapse={() => toggleCollapsed(block.id)}
              onMenu={() => setMenu(menu === block.id ? null : block.id)}
              onCloseMenu={() => setMenu(null)}
              onDragStart={() => onDragStart(block.id)}
              onDragEnd={() => {
                setDragId(null)
                setDropIndex(null)
              }}
              onChange={(next) =>
                patchBlocks((list) => list.map((item) => (item.id === block.id ? { ...next, updatedAt: nowIso() } : item)))
              }
              onDuplicate={() => duplicate(block.id)}
              onMoveUp={() => move(block.id, -1)}
              onMoveDown={() => move(block.id, 1)}
              onToggleHidden={() => toggleHidden(block.id)}
              onDelete={() => remove(block.id)}
              canMoveUp={index > 0}
              canMoveDown={index < blocks.length - 1}
              knownKeys={knownKeys}
            />
            <div className="mt-2 flex justify-center">
              <AddBlockButton open={addAt === index + 1} onOpen={() => setAddAt(index + 1)} onClose={() => setAddAt(null)}>
                {(pick) => insertBlock(pick, index + 1)}
              </AddBlockButton>
            </div>
            <DropSlot
              index={index + 1}
              active={dropIndex === index + 1}
              onDragOver={() => setDropIndex(index + 1)}
              onDrop={() => onDropAt(index + 1)}
            />
          </li>
        ))}
      </ul>

      {(blocks.length > 0 || dismissedTemplate) && (
        <div className="mt-4 flex justify-center">
          <AddBlockButton open={addAt === 'end'} onOpen={() => setAddAt('end')} onClose={() => setAddAt(null)}>
            {(pick) => insertBlock(pick, blocks.length)}
          </AddBlockButton>
        </div>
      )}

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card/95 px-4 py-3 shadow-panel backdrop-blur-sm lg:left-[20rem]">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-mute" title={savedAt ? exactTime(savedAt) : ''}>
            {saving
              ? 'Saving…'
              : missingCount
                ? `${missingCount} missing media file${missingCount === 1 ? '' : 's'} — save to remove`
                : dirty
                  ? 'Unsaved changes'
                  : savedWhen(savedAt)}
          </p>
          <div className="flex flex-wrap gap-2">
            {missingCount > 0 && (
              <button
                type="button"
                className="rounded-full border border-danger/40 px-3 py-1.5 text-sm font-semibold text-danger"
                disabled={saving}
                onClick={() => {
                  const cleaned = dropMissingMedia(blocks, knownKeys)
                  setBlocks(cleaned.blocks)
                  setDirty(true)
                  toast(
                    cleaned.removed === 1
                      ? 'Removed 1 missing media file'
                      : `Removed ${cleaned.removed} missing media files`,
                  )
                }}
              >
                Remove missing
              </button>
            )}
            <button
              type="button"
              className="rounded-full border border-line px-3 py-1.5 text-sm font-semibold text-navy"
              onClick={() => setHistoryOpen(true)}
            >
              Version history
            </button>
            <a
              className="rounded-full border border-line px-3 py-1.5 text-sm font-semibold text-navy no-underline"
              href={previewHref}
              target="_blank"
              rel="noreferrer"
            >
              Preview
            </a>
            <button
              type="button"
              className="rounded-full border border-line px-3 py-1.5 text-sm font-semibold text-navy"
              disabled={saving}
              onClick={() => saveDraft()}
            >
              Save content
            </button>
            <button
              type="button"
              className="rounded-full bg-navy px-3 py-1.5 text-sm font-semibold text-white"
              disabled={saving}
              onClick={() => publish()}
            >
              Publish content
            </button>
          </div>
        </div>
      </div>

      {historyOpen && (
        <VersionDrawer
          contentPath={contentPath}
          onClose={() => setHistoryOpen(false)}
          onRestore={restoreVersion}
        />
      )}
    </div>
  )
}

function DropSlot({ index, active, onDragOver, onDrop }) {
  return (
    <div
      className={`h-1 rounded-full ${active ? 'bg-navy/30' : ''}`}
      onDragOver={(event) => {
        event.preventDefault()
        onDragOver()
      }}
      onDrop={(event) => {
        event.preventDefault()
        onDrop()
      }}
      data-drop-index={index}
    />
  )
}

function BlockCard({
  block,
  collapsed,
  menuOpen,
  dragging,
  onFocus,
  onToggleCollapse,
  onMenu,
  onCloseMenu,
  onDragStart,
  onDragEnd,
  onChange,
  onDuplicate,
  onMoveUp,
  onMoveDown,
  onToggleHidden,
  onDelete,
  canMoveUp,
  canMoveDown,
  knownKeys,
}) {
  const meta = ADD_BLOCK_TYPES.find((item) => item.type === block.type)
  const menuRef = useRef(null)
  useEffect(() => {
    if (!menuOpen) return undefined
    const close = (event) => {
      if (menuRef.current?.contains(event.target)) return
      onCloseMenu()
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [menuOpen, onCloseMenu])

  return (
    <div
      data-block-card
      tabIndex={-1}
      onFocus={onFocus}
      className={`rounded-xl border border-line bg-card shadow-card ${block.hidden ? 'opacity-60' : ''} ${dragging ? 'opacity-40' : ''}`}
    >
      <div className="flex items-center gap-2 border-b border-line px-3 py-2">
        <span
          className="cursor-grab text-mute"
          draggable
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          aria-hidden="true"
        >
          ⋮⋮
        </span>
        <span className="text-lg" aria-hidden="true">
          {meta?.icon ?? '•'}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-navy">{meta?.label ?? block.type}</p>
          <p className="truncate text-xs text-mute">{blockPreview(block)}</p>
        </div>
        {block.hidden && <span className="text-xs font-semibold text-mute">Hidden</span>}
        <button type="button" className="px-2 text-sm text-navy" onClick={onToggleCollapse} aria-expanded={!collapsed}>
          {collapsed ? 'Expand' : 'Collapse'}
        </button>
        <div className="relative">
          <button type="button" className="px-2 text-lg" aria-label="Block actions" onClick={onMenu}>
            ⋯
          </button>
          {menuOpen && (
            <div
              ref={menuRef}
              className="absolute right-0 top-full z-20 mt-1 w-44 rounded-xl border border-line bg-card py-1 shadow-panel"
            >
              <MenuItem onClick={onDuplicate}>Duplicate</MenuItem>
              <MenuItem disabled={!canMoveUp} onClick={onMoveUp}>
                Move up
              </MenuItem>
              <MenuItem disabled={!canMoveDown} onClick={onMoveDown}>
                Move down
              </MenuItem>
              <MenuItem onClick={onToggleHidden}>{block.hidden ? 'Show' : 'Hide'}</MenuItem>
              <MenuItem danger onClick={onDelete}>
                Delete
              </MenuItem>
            </div>
          )}
        </div>
      </div>
      {!collapsed && (
        <div className="grid gap-3 p-4">
          <label className={labelClass}>
            Block title <span className="font-normal text-mute">(optional, shows in page outline)</span>
            <input
              className={fieldClass}
              value={block.title ?? ''}
              maxLength={200}
              onChange={(event) => onChange({ ...block, title: event.target.value })}
            />
          </label>
          <BlockBody block={block} onChange={onChange} knownKeys={knownKeys} />
        </div>
      )}
    </div>
  )
}

function MenuItem({ children, onClick, disabled = false, danger = false }) {
  return (
    <button
      type="button"
      disabled={disabled}
      className={`block w-full px-3 py-1.5 text-left text-sm hover:bg-soft disabled:opacity-40 ${danger ? 'text-danger' : 'text-ink'}`}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

function BlockBody({ block, onChange, knownKeys }) {
  switch (block.type) {
    case 'text':
      return <TextBlockEditor block={block} onChange={onChange} />
    case 'videoLink':
      return <VideoLinkEditor block={block} onChange={onChange} />
    case 'videoUpload':
      return <VideoUploadEditor block={block} onChange={onChange} />
    case 'file':
      return <FileBlockEditor block={block} onChange={onChange} />
    case 'image':
      return <ImageBlockEditor block={block} onChange={onChange} knownKeys={knownKeys} />
    case 'quickCheck':
      return <QuickCheckEditor block={block} onChange={onChange} />
    case 'embed':
      return <EmbedEditor block={block} onChange={onChange} />
    case 'callout':
      return <CalloutEditor block={block} onChange={onChange} />
    case 'comingSoon':
      return <ComingSoonEditor block={block} onChange={onChange} />
    default:
      return <p className="text-sm text-mute">This block type is not editable yet.</p>
  }
}

function TextBlockEditor({ block, onChange }) {
  const subs = block.blocks ?? []
  const setSubs = (next) => onChange({ ...block, blocks: next })
  return (
    <div className="grid gap-3">
      {subs.map((sub, index) => (
        <div key={index} className="rounded-lg border border-line bg-soft/40 p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-mute">{sub.type}</span>
            <div className="flex gap-2 text-xs">
              <button
                type="button"
                disabled={index === 0}
                className="text-navy disabled:opacity-40"
                onClick={() => {
                  const copy = [...subs]
                  ;[copy[index - 1], copy[index]] = [copy[index], copy[index - 1]]
                  setSubs(copy)
                }}
              >
                Up
              </button>
              <button
                type="button"
                disabled={index === subs.length - 1}
                className="text-navy disabled:opacity-40"
                onClick={() => {
                  const copy = [...subs]
                  ;[copy[index], copy[index + 1]] = [copy[index + 1], copy[index]]
                  setSubs(copy)
                }}
              >
                Down
              </button>
              <button
                type="button"
                className="text-danger"
                onClick={() => setSubs(subs.filter((_, i) => i !== index))}
              >
                Remove
              </button>
            </div>
          </div>
          <TextSubForm sub={sub} onChange={(next) => setSubs(subs.map((item, i) => (i === index ? next : item)))} />
        </div>
      ))}
      <label className={labelClass}>
        Add section
        <select
          className={fieldClass}
          defaultValue=""
          onChange={(event) => {
            const type = event.target.value
            if (!type) return
            setSubs([...subs, newTextSub(type)])
            event.target.value = ''
          }}
        >
          <option value="">Choose type…</option>
          {TEXT_SUB_TYPES.map((item) => (
            <option key={item.type} value={item.type}>
              {item.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}

function TextSubForm({ sub, onChange }) {
  if (sub.type === 'heading' || sub.type === 'paragraph') {
    const Tag = sub.type === 'heading' ? 'input' : 'textarea'
    return (
      <label className={labelClass}>
        Text
        <Tag
          className={`${fieldClass} ${sub.type === 'paragraph' ? 'min-h-24 py-2' : ''}`}
          value={sub.text ?? ''}
          onChange={(event) => onChange({ ...sub, text: event.target.value })}
        />
      </label>
    )
  }
  if (sub.type === 'list' || sub.type === 'steps') {
    return (
      <div className="grid gap-2">
        {(sub.items ?? []).map((item, index) => (
          <label key={index} className={labelClass}>
            Item {index + 1}
            <input
              className={fieldClass}
              value={item}
              onChange={(event) =>
                onChange({ ...sub, items: sub.items.map((row, i) => (i === index ? event.target.value : row)) })
              }
            />
          </label>
        ))}
        <button
          type="button"
          className="text-sm font-semibold text-navy"
          onClick={() => onChange({ ...sub, items: [...(sub.items ?? []), ''] })}
        >
          + Item
        </button>
      </div>
    )
  }
  if (sub.type === 'callout') {
    return (
      <div className="grid gap-2">
        <label className={labelClass}>
          Title
          <input
            className={fieldClass}
            value={sub.title ?? ''}
            onChange={(event) => onChange({ ...sub, title: event.target.value })}
          />
        </label>
        <label className={labelClass}>
          Text
          <textarea
            className={`${fieldClass} min-h-24 py-2`}
            value={sub.text ?? ''}
            onChange={(event) => onChange({ ...sub, text: event.target.value })}
          />
        </label>
      </div>
    )
  }
  if (sub.type === 'equation') {
    return (
      <div className="grid gap-2">
        <label className={labelClass}>
          Label
          <input
            className={fieldClass}
            value={sub.label ?? ''}
            onChange={(event) => onChange({ ...sub, label: event.target.value })}
          />
        </label>
        <label className={labelClass}>
          Equation
          <input
            className={fieldClass}
            value={sub.text ?? ''}
            onChange={(event) => onChange({ ...sub, text: event.target.value })}
          />
        </label>
      </div>
    )
  }
  if (sub.type === 'table') {
    return (
      <div className="grid gap-2">
        <label className={labelClass}>
          Header (comma-separated)
          <input
            className={fieldClass}
            value={(sub.head ?? []).join(', ')}
            onChange={(event) =>
              onChange({
                ...sub,
                head: event.target.value.split(',').map((cell) => cell.trim()),
              })
            }
          />
        </label>
        {(sub.rows ?? []).map((row, rowIndex) => (
          <label key={rowIndex} className={labelClass}>
            Row {rowIndex + 1}
            <input
              className={fieldClass}
              value={row.join(', ')}
              onChange={(event) => {
                const cells = event.target.value.split(',').map((cell) => cell.trim())
                onChange({
                  ...sub,
                  rows: sub.rows.map((r, i) => (i === rowIndex ? cells : r)),
                })
              }}
            />
          </label>
        ))}
        <button
          type="button"
          className="text-sm font-semibold text-navy"
          onClick={() => onChange({ ...sub, rows: [...(sub.rows ?? []), ['']] })}
        >
          + Row
        </button>
      </div>
    )
  }
  if (sub.type === 'code') {
    return (
      <div className="grid gap-2">
        <label className={labelClass}>
          File label
          <input
            className={fieldClass}
            value={sub.file ?? ''}
            onChange={(event) => onChange({ ...sub, file: event.target.value })}
          />
        </label>
        <label className={labelClass}>
          Code
          <textarea
            className={`${fieldClass} min-h-32 py-2 font-mono text-sm`}
            value={sub.code ?? ''}
            onChange={(event) => onChange({ ...sub, code: event.target.value })}
          />
        </label>
      </div>
    )
  }
  return null
}

function VideoLinkEditor({ block, onChange }) {
  const parsed = block.url?.trim() ? parseVideoUrl(block.url) : null
  const linkError = parsed && (parsed.error || (parsed.provider !== 'YOUTUBE' && parsed.provider !== 'VIMEO' && 'Use YouTube or Vimeo.'))
  return (
    <div className="grid gap-3">
      <label className={labelClass}>
        Video URL
        <input
          className={fieldClass}
          placeholder="https://www.youtube.com/watch?v=…"
          value={block.url ?? ''}
          aria-invalid={Boolean(linkError)}
          onChange={(event) => {
            const url = event.target.value
            const next = parseVideoUrl(url)
            onChange({
              ...block,
              url,
              startSeconds: next?.start ?? block.startSeconds ?? 0,
            })
          }}
        />
      </label>
      {parsed && !linkError && (
        <p className="text-sm font-semibold text-navy">
          {PROVIDER_LABEL[parsed.provider] ?? parsed.provider} · {parsed.videoId}
        </p>
      )}
      {linkError && (
        <p role="alert" className="text-sm text-danger">
          {linkError}
        </p>
      )}
      {parsed && !linkError && (
        <VideoPlayer
          key={`${parsed.videoId}-${block.startSeconds}`}
          provider={parsed.provider}
          videoId={parsed.videoId}
          sourceUrl={block.url}
          start={block.startSeconds}
          title="Video preview"
        />
      )}
      <label className={labelClass}>
        Title
        <input
          className={fieldClass}
          value={block.videoTitle ?? ''}
          onChange={(event) => onChange({ ...block, videoTitle: event.target.value })}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={labelClass}>
          Start (seconds)
          <input
            className={fieldClass}
            type="number"
            min={0}
            value={block.startSeconds ?? 0}
            onChange={(event) => onChange({ ...block, startSeconds: Number(event.target.value) })}
          />
        </label>
        <label className={labelClass}>
          Duration (seconds, optional)
          <input
            className={fieldClass}
            type="number"
            min={0}
            value={block.durationSeconds ?? ''}
            onChange={(event) => onChange({ ...block, durationSeconds: event.target.value })}
          />
        </label>
      </div>
      <label className={labelClass}>
        Note
        <textarea
          className={`${fieldClass} min-h-24 py-2`}
          value={block.note ?? ''}
          onChange={(event) => onChange({ ...block, note: event.target.value })}
        />
      </label>
    </div>
  )
}

function VideoUploadEditor({ block, onChange }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(null)
  const [picker, setPicker] = useState(false)
  const upload = async (file) => {
    if (!file) return
    setBusy(true)
    setProgress(0)
    try {
      const init = await api('/admin/media/uploads/init', {
        method: 'POST',
        body: JSON.stringify({
          kind: 'VIDEO',
          fileName: file.name,
          size: file.size,
          contentType: file.type || 'video/mp4',
        }),
      })
      const target = init.upload
      if (target.mode === 'local') {
        const response = await fetch(target.url, {
          method: 'PUT',
          headers: {
            ...(target.headers ?? {}),
            Authorization: `Bearer ${getAccessToken() || ''}`,
          },
          body: file,
        })
        if (!response.ok) throw new Error('Upload failed')
        setProgress(100)
      } else if (target.mode === 's3-put') {
        const response = await fetch(target.url, {
          method: 'PUT',
          headers: target.headers ?? {},
          body: file,
        })
        if (!response.ok) throw new Error('Upload failed')
        setProgress(100)
      } else {
        throw new Error('Unsupported upload mode')
      }
      const done = await api(`/admin/media/uploads/${init.id}/complete`, { method: 'POST', body: '{}' })
      onChange({
        ...block,
        mediaKey: done.key,
        videoTitle: block.videoTitle || done.displayName || file.name,
        durationSeconds: done.durationSeconds ?? block.durationSeconds,
      })
      toast('Video ready')
    } catch (exception) {
      toast(exception instanceof ApiError ? exception.message : exception.message || 'Upload failed', 'err')
    } finally {
      setBusy(false)
      setProgress(null)
    }
  }
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        <label className={labelClass}>
          Choose video
          <input
            type="file"
            accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
            disabled={busy}
            onChange={(event) => upload(event.target.files?.[0])}
          />
        </label>
        <button type="button" className="self-end text-sm font-semibold text-navy" onClick={() => setPicker(true)}>
          Library…
        </button>
      </div>
      {picker && (
        <MediaPicker
          kind="VIDEO"
          onClose={() => setPicker(false)}
          onPick={(asset) => {
            onChange({
              ...block,
              mediaKey: asset.key,
              videoTitle: block.videoTitle || asset.displayName || asset.originalName,
              durationSeconds: asset.durationSeconds ?? block.durationSeconds,
            })
            setPicker(false)
          }}
        />
      )}
      {progress != null && (
        <p className="text-sm text-mute">{busy ? `Uploading… ${progress}%` : 'Processing…'}</p>
      )}
      {block.mediaKey && (
        <div className="rounded-xl border border-line bg-soft/40 p-3">
          <p className="text-xs font-bold uppercase tracking-wide text-mute">Video link</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <code className="text-sm text-navy">/api/media/{block.mediaKey}/stream</code>
            <button
              type="button"
              className="text-sm font-semibold text-navy"
              onClick={() => navigator.clipboard?.writeText(`/api/media/${block.mediaKey}/stream`)}
            >
              Copy
            </button>
          </div>
          <video
            className="mt-3 max-h-56 w-full rounded-lg bg-ink"
            controls
            controlsList="nodownload"
            src={`/api/media/${block.mediaKey}/stream`}
          />
        </div>
      )}
      <label className={labelClass}>
        Title
        <input
          className={fieldClass}
          value={block.videoTitle ?? ''}
          onChange={(event) => onChange({ ...block, videoTitle: event.target.value })}
        />
      </label>
      <label className={labelClass}>
        Start time (seconds)
        <input
          className={fieldClass}
          type="number"
          min={0}
          value={block.startSeconds ?? 0}
          onChange={(event) => onChange({ ...block, startSeconds: Number(event.target.value) })}
        />
      </label>
      <label className={labelClass}>
        Duration (seconds, optional)
        <input
          className={fieldClass}
          type="number"
          min={0}
          value={block.durationSeconds ?? ''}
          onChange={(event) => onChange({ ...block, durationSeconds: event.target.value })}
        />
      </label>
    </div>
  )
}

function FileBlockEditor({ block, onChange }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [picker, setPicker] = useState(false)
  const upload = async (file) => {
    if (!file) return
    setBusy(true)
    try {
      const init = await api('/admin/media/uploads/init', {
        method: 'POST',
        body: JSON.stringify({
          kind: 'FILE',
          fileName: file.name,
          size: file.size,
          contentType: file.type || 'application/octet-stream',
        }),
      })
      const target = init.upload
      const putUrl = target.url
      const response = await fetch(putUrl, {
        method: 'PUT',
        headers: {
          ...(target.headers ?? {}),
          ...(target.mode === 'local' ? { Authorization: `Bearer ${getAccessToken() || ''}` } : {}),
        },
        body: file,
      })
      if (!response.ok) throw new Error('Upload failed')
      const done = await api(`/admin/media/uploads/${init.id}/complete`, { method: 'POST', body: '{}' })
      onChange({
        ...block,
        mediaKey: done.key,
        displayName: block.displayName || done.displayName || file.name,
      })
      toast('File ready')
    } catch (exception) {
      toast(exception instanceof ApiError ? exception.message : exception.message || 'Upload failed', 'err')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        <label className={labelClass}>
          Choose file
          <input type="file" disabled={busy} onChange={(event) => upload(event.target.files?.[0])} />
        </label>
        <button type="button" className="self-end text-sm font-semibold text-navy" onClick={() => setPicker(true)}>
          Library…
        </button>
      </div>
      {picker && (
        <MediaPicker
          kind="FILE"
          onClose={() => setPicker(false)}
          onPick={(asset) => {
            onChange({
              ...block,
              mediaKey: asset.key,
              displayName: block.displayName || asset.displayName || asset.originalName,
            })
            setPicker(false)
          }}
        />
      )}
      {block.mediaKey && <p className="text-sm text-mute">Key: {block.mediaKey}</p>}
      <label className={labelClass}>
        Display name
        <input
          className={fieldClass}
          value={block.displayName ?? ''}
          onChange={(event) => onChange({ ...block, displayName: event.target.value })}
        />
      </label>
      <label className={labelClass}>
        Description
        <textarea
          className={`${fieldClass} min-h-20 py-2`}
          value={block.description ?? ''}
          onChange={(event) => onChange({ ...block, description: event.target.value })}
        />
      </label>
    </div>
  )
}

const MEDIA_UUID =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/

function mediaKeyFromInput(value) {
  const trimmed = (value ?? '').trim()
  if (!trimmed) return { key: null, reason: 'empty' }
  const fromPath = trimmed.match(/\/api\/media\/([0-9a-fA-F-]{36})(?:\/|$|\?|#)/)
  if (fromPath && MEDIA_UUID.test(fromPath[1])) return { key: fromPath[1] }
  if (MEDIA_UUID.test(trimmed)) return { key: trimmed }
  if (/\/api\/media\//.test(trimmed) || /^[0-9a-fA-F-]{8,}$/.test(trimmed)) {
    return { key: null, reason: 'incomplete' }
  }
  return { key: null, reason: 'invalid' }
}

function ImageBlockEditor({ block, onChange, knownKeys }) {
  const toast = useToast()
  const client = useQueryClient()
  const [uploading, setUploading] = useState(false)
  const [picker, setPicker] = useState(false)
  const [urlDraft, setUrlDraft] = useState('')
  const addImage = (key, previewUrl, { trust = false } = {}) => {
    if (!key) return false
    if (!trust && knownKeys && !knownKeys.has(key)) {
      toast('That media key is not in the library', 'err')
      return false
    }
    const images = block.images ?? []
    if (images.some((row) => row.key === key)) {
      toast('That image is already in this block', 'err')
      return false
    }
    onChange({
      ...block,
      images: [...images, { key, alt: '', caption: '', previewUrl: previewUrl || `/api/media/${key}` }],
    })
    return true
  }
  const upload = async (file) => {
    if (!file) return
    setUploading(true)
    try {
      const body = new FormData()
      body.append('file', file)
      const asset = await api('/admin/media', { method: 'POST', body })
      await client.invalidateQueries({ queryKey: ['admin-media-keys'] })
      addImage(asset.key, asset.url, { trust: true })
    } catch (exception) {
      toast(exception instanceof ApiError ? exception.message : 'Upload failed', 'err')
    } finally {
      setUploading(false)
    }
  }
  const addFromUrl = () => {
    const parsed = mediaKeyFromInput(urlDraft)
    if (!parsed.key) {
      toast(
        parsed.reason === 'incomplete'
          ? 'URL/key is incomplete — copy the full value from Media (Copy URL)'
          : 'Paste a full media URL or key, then click Add',
        'err',
      )
      return
    }
    if (addImage(parsed.key)) setUrlDraft('')
  }
  const images = block.images ?? []
  return (
    <div className="grid gap-3">
      <label className={labelClass}>
        Layout
        <select
          className={fieldClass}
          value={block.layout ?? 'single'}
          onChange={(event) => onChange({ ...block, layout: event.target.value })}
        >
          <option value="single">Single</option>
          <option value="gallery">Gallery</option>
        </select>
      </label>
      {images.map((image, index) => {
        const missing = Boolean(knownKeys && image.key && !knownKeys.has(image.key))
        const src = missing ? '' : image.previewUrl || (image.key ? `/api/media/${image.key}` : '')
        return (
        <div
          key={image.key ?? index}
          className={`rounded-xl border p-3 ${missing ? 'border-danger/40 bg-danger/5' : 'border-line bg-soft/30'}`}
        >
          <div className="flex flex-wrap gap-3">
            {src ? (
              <img src={src} alt="" className="h-24 w-24 rounded-lg border border-line object-cover" />
            ) : (
              <div className="grid h-24 w-24 place-items-center rounded-lg border border-dashed border-danger/40 bg-card text-center text-[11px] font-semibold text-danger">
                Missing
              </div>
            )}
            <div className="grid min-w-0 flex-1 gap-2">
              {missing && (
                <p role="alert" className="text-sm text-danger">
                  This file is missing from media storage. Remove it or re-upload.
                </p>
              )}
              <label className={labelClass}>
                Alt text <span className="text-danger">*</span>
                <input
                  className={fieldClass}
                  required
                  value={image.alt ?? ''}
                  onChange={(event) =>
                    onChange({
                      ...block,
                      images: images.map((row, i) => (i === index ? { ...row, alt: event.target.value } : row)),
                    })
                  }
                />
              </label>
              <label className={labelClass}>
                Caption
                <input
                  className={fieldClass}
                  value={image.caption ?? ''}
                  onChange={(event) =>
                    onChange({
                      ...block,
                      images: images.map((row, i) => (i === index ? { ...row, caption: event.target.value } : row)),
                    })
                  }
                />
              </label>
            </div>
            <button
              type="button"
              className="text-sm font-semibold text-danger"
              onClick={() =>
                onChange({
                  ...block,
                  images: images.filter((_, i) => i !== index),
                })
              }
            >
              Remove
            </button>
          </div>
        </div>
        )
      })}
      <label className={labelClass}>
        Image URL or key
        <span className="mt-0.5 block font-normal text-mute">Paste full `/api/media/…` URL, then click Add (typing alone does not attach it).</span>
        <div className="mt-1 flex flex-wrap gap-2">
          <input
            className={`${fieldClass} min-w-0 flex-1`}
            placeholder="/api/media/xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
            value={urlDraft}
            onChange={(event) => setUrlDraft(event.target.value)}
            onBlur={() => {
              if (urlDraft.trim()) addFromUrl()
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                addFromUrl()
              }
            }}
          />
          <button type="button" className="rounded-lg border border-line px-3 py-2 text-sm font-semibold text-navy" onClick={addFromUrl}>
            Add
          </button>
        </div>
      </label>
      <div className="flex flex-wrap items-end gap-2">
        <label className={`${labelClass} min-w-0 flex-1`}>
          Upload image
          <input
            className={fieldClass}
            type="file"
            accept="image/*"
            disabled={uploading}
            onChange={(event) => {
              upload(event.target.files?.[0])
              event.target.value = ''
            }}
          />
        </label>
        <button type="button" className="rounded-lg border border-line px-3 py-2 text-sm font-semibold text-navy" onClick={() => setPicker(true)}>
          Library…
        </button>
      </div>
      {picker && (
        <MediaPicker
          kind="IMAGE"
          onClose={() => setPicker(false)}
          onPick={(asset) => {
            addImage(asset.key, asset.url)
            setPicker(false)
          }}
        />
      )}
      {uploading && <p className="text-sm text-mute">Uploading…</p>}
    </div>
  )
}

function QuickCheckEditor({ block, onChange }) {
  const options = block.options ?? []
  const setOptions = (next) => onChange({ ...block, options: next })
  return (
    <div className="grid gap-3">
      <label className={labelClass}>
        Question
        <textarea
          className={`${fieldClass} min-h-20 py-2`}
          value={block.question ?? ''}
          onChange={(event) => onChange({ ...block, question: event.target.value })}
        />
      </label>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Options (mark correct)</legend>
        <div className="grid gap-2">
          {options.map((option, index) => (
            <div key={option.id} className="flex items-center gap-2">
              <input
                type="radio"
                name={`correct-${block.id}`}
                checked={block.correctOptionId === option.id}
                onChange={() => onChange({ ...block, correctOptionId: option.id })}
              />
              <input
                className={fieldClass}
                value={option.text}
                placeholder={`Option ${index + 1}`}
                onChange={(event) =>
                  setOptions(options.map((row) => (row.id === option.id ? { ...row, text: event.target.value } : row)))
                }
              />
              <button
                type="button"
                className="text-sm text-danger"
                disabled={options.length <= 2}
                onClick={() => {
                  const rest = options.filter((row) => row.id !== option.id)
                  onChange({
                    ...block,
                    options: rest,
                    correctOptionId: block.correctOptionId === option.id ? rest[0]?.id ?? '' : block.correctOptionId,
                  })
                }}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      </fieldset>
      {options.length < 6 && (
        <button
          type="button"
          className="text-sm font-semibold text-navy"
          onClick={() => setOptions([...options, { id: newId(), text: '' }])}
        >
          + Option
        </button>
      )}
      <label className={labelClass}>
        Explanation
        <textarea
          className={`${fieldClass} min-h-24 py-2`}
          value={block.explanation ?? ''}
          onChange={(event) => onChange({ ...block, explanation: event.target.value })}
        />
      </label>
    </div>
  )
}

function EmbedEditor({ block, onChange }) {
  let host = ''
  try {
    host = block.url ? new URL(block.url).hostname.replace(/^www\./, '') : ''
  } catch {
    host = ''
  }
  const showPreview = host && block.url?.startsWith('https://')
  return (
    <div className="grid gap-3">
      <label className={labelClass}>
        Embed URL
        <input
          className={fieldClass}
          placeholder="https://…"
          value={block.url ?? ''}
          onChange={(event) => onChange({ ...block, url: event.target.value })}
        />
      </label>
      <p className="text-sm text-mute">Only hosts on the server allowlist can be saved and shown to learners.</p>
      {showPreview && (
        <iframe
          title="Embed preview"
          src={block.url}
          className="aspect-video w-full rounded-xl border border-line"
          sandbox="allow-scripts allow-same-origin allow-presentation"
          referrerPolicy="strict-origin-when-cross-origin"
          loading="lazy"
        />
      )}
    </div>
  )
}

function CalloutEditor({ block, onChange }) {
  return (
    <div className="grid gap-3">
      <label className={labelClass}>
        Tone
        <select
          className={fieldClass}
          value={block.tone ?? 'info'}
          onChange={(event) => onChange({ ...block, tone: event.target.value })}
        >
          <option value="info">Info</option>
          <option value="tip">Tip</option>
          <option value="warning">Warning</option>
        </select>
      </label>
      <label className={labelClass}>
        Text
        <textarea
          className={`${fieldClass} min-h-28 py-2`}
          value={block.text ?? ''}
          onChange={(event) => onChange({ ...block, text: event.target.value })}
        />
      </label>
    </div>
  )
}

function ComingSoonEditor({ block, onChange }) {
  return (
    <div className="grid gap-3">
      <label className={labelClass}>
        What&apos;s missing
        <input
          className={fieldClass}
          value={block.what ?? ''}
          onChange={(event) => onChange({ ...block, what: event.target.value })}
        />
      </label>
      <label className={labelClass}>
        Waiting for
        <input
          className={fieldClass}
          value={block.waitingFor ?? ''}
          onChange={(event) => onChange({ ...block, waitingFor: event.target.value })}
        />
      </label>
      <p className="text-xs text-mute">Learners only see a generic coming-soon card; these notes stay in the admin.</p>
    </div>
  )
}

function AddBlockButton({ children, open, onOpen, onClose }) {
  const panel = useRef(null)
  useEffect(() => {
    if (!open) return undefined
    const onPointer = (event) => {
      if (panel.current?.contains(event.target)) return
      onClose()
    }
    document.addEventListener('mousedown', onPointer)
    return () => document.removeEventListener('mousedown', onPointer)
  }, [open, onClose])
  return (
    <div className="relative">
      <button
        type="button"
        className="rounded-full border border-dashed border-line px-4 py-1.5 text-sm font-semibold text-navy hover:bg-soft"
        onClick={() => (open ? onClose() : onOpen())}
      >
        + Add block
      </button>
      {open && (
        <div
          ref={panel}
          className="absolute left-1/2 z-20 mt-2 w-72 -translate-x-1/2 rounded-xl border border-line bg-card py-1 shadow-panel"
        >
          {ADD_BLOCK_TYPES.map((item) => (
            <button
              key={item.type}
              type="button"
              disabled={item.disabled}
              className="flex w-full gap-3 px-3 py-2 text-left hover:bg-soft disabled:cursor-not-allowed disabled:opacity-50"
              onClick={() => {
                if (!item.disabled) children(item.type)
              }}
            >
              <span className="text-lg" aria-hidden="true">
                {item.icon}
              </span>
              <span>
                <span className="block text-sm font-semibold text-navy">
                  {item.label}
                  {item.disabled ? ' · Next step' : ''}
                </span>
                <span className="block text-xs text-mute">{item.desc}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function VersionDrawer({ contentPath, onClose, onRestore }) {
  const query = useQuery({
    queryKey: ['content-versions', contentPath],
    queryFn: () => api(contentPath('/content/versions')),
  })
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-navy/30">
      <button type="button" className="flex-1" aria-label="Close history" onClick={onClose} />
      <aside className="flex h-full w-full max-w-md flex-col border-l border-line bg-card shadow-panel">
        <header className="flex items-center justify-between border-b border-line px-4 py-3">
          <h3 className="font-display text-lg font-bold text-navy">Version history</h3>
          <button type="button" className="text-sm font-semibold text-navy" onClick={onClose}>
            Close
          </button>
        </header>
        <div className="flex-1 overflow-y-auto p-4">
          {query.isLoading && (
            <div className="grid gap-2" role="status" aria-busy="true" aria-label="Loading">
              {[0, 1, 2, 3].map((index) => (
                <div key={index} className="h-16 animate-pulse rounded-xl bg-soft" />
              ))}
            </div>
          )}
          {query.error && <p className="text-sm text-danger">{query.error.message}</p>}
          <ul className="grid gap-2">
            {(query.data ?? []).map((row) => (
              <li key={row.version} className="rounded-xl border border-line p-3 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-navy">
                      v{row.version}
                      {row.published ? ' · Published' : ' · Draft'}
                    </p>
                    <p className="text-xs text-mute">
                      {row.createdAt ? exactTime(row.createdAt) : ''}
                      {row.blockCount != null ? ` · ${row.blockCount} blocks` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="shrink-0 font-semibold text-navy"
                    onClick={() => onRestore(row.version)}
                  >
                    Restore
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {query.data?.length === 0 && <p className="text-sm text-mute">No versions yet.</p>}
        </div>
      </aside>
    </div>
  )
}

function asDate(value) {
  if (!value) return null
  const text = String(value)
  return new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(text) ? text : `${text}Z`)
}

function exactTime(value) {
  return asDate(value)?.toLocaleString() ?? ''
}

function savedWhen(value) {
  const date = asDate(value)
  if (!date) return 'Not saved yet'
  const minutes = Math.floor((Date.now() - date.getTime()) / 60000)
  if (minutes < 1) return 'Saved just now'
  if (minutes < 60) return `Saved ${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `Saved ${hours} h ago`
  return `Saved ${date.toLocaleDateString()}`
}