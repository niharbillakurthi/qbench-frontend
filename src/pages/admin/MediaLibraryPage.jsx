import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { api, ApiError, getAccessToken } from '../../api/client'
import { useConfirm } from '../../shared/components/Confirm'
import { AdminDetailSkeleton, AdminListSkeleton } from '../../shared/components/Skeleton'
import { useToast } from '../../shared/components/Toast'
import {
  AdminBackButton,
  AdminEmpty,
  AdminMasterDetail,
  AdminPageHeader,
  AdminStatusPill,
} from './components/AdminUi'
import { btnDanger, btnPrimary, btnSecondary, fieldClass, labelClass, panelClass, sectionLabel } from './components/admin.css'

const KINDS = [
  { value: '', label: 'All' },
  { value: 'IMAGE', label: 'Images' },
  { value: 'VIDEO', label: 'Videos' },
  { value: 'FILE', label: 'Files' },
]

const UPLOAD_OPTIONS = [
  {
    kind: 'IMAGE',
    label: 'Image',
    accept: 'image/jpeg,image/png,image/webp,image/gif,.jpg,.jpeg,.png,.webp,.gif',
  },
  {
    kind: 'VIDEO',
    label: 'Video',
    accept: 'video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov',
  },
  { kind: 'FILE', label: 'File', accept: undefined },
]

function formatBytes(n) {
  if (n == null) return '—'
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(1)} MB`
}

async function putBytes(init, file) {
  const target = init.upload
  const headers = { ...(target.headers ?? {}) }
  if (target.mode === 'local') {
    headers.Authorization = `Bearer ${getAccessToken() || ''}`
  }
  const response = await fetch(target.url, { method: 'PUT', headers, body: file })
  if (!response.ok) throw new Error('Upload failed')
}

function flattenModules(nodes, depth = 0, rows = []) {
  for (const node of nodes ?? []) {
    rows.push({
      id: node.id,
      title: `${'— '.repeat(depth)}${node.title || 'Untitled'}`,
    })
    if (node.children?.length) flattenModules(node.children, depth + 1, rows)
  }
  return rows
}

function mediaUrl(asset) {
  if (!asset?.url) return ''
  if (asset.kind === 'VIDEO') return `${asset.url}/stream`
  return asset.url
}

export function MediaLibraryPage() {
  const toast = useToast()
  const confirm = useConfirm()
  const navigate = useNavigate()
  const client = useQueryClient()
  const [kind, setKind] = useState('')
  const [q, setQ] = useState('')
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [busy, setBusy] = useState(false)
  const [uploadOpen, setUploadOpen] = useState(false)
  const [useCourseId, setUseCourseId] = useState('')
  const [useModuleId, setUseModuleId] = useState('')
  const uploadMenu = useRef(null)

  useEffect(() => {
    if (!uploadOpen) return undefined
    const onPointer = (event) => {
      if (!uploadMenu.current?.contains(event.target)) setUploadOpen(false)
    }
    const onKey = (event) => {
      if (event.key === 'Escape') setUploadOpen(false)
    }
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [uploadOpen])

  const list = useQuery({
    queryKey: ['admin-media', kind, search],
    queryFn: () => {
      const params = new URLSearchParams()
      if (kind) params.set('kind', kind)
      if (search) params.set('q', search)
      const qs = params.toString()
      return api(`/admin/media${qs ? `?${qs}` : ''}`)
    },
  })

  const detail = useQuery({
    queryKey: ['admin-media-one', selectedId],
    queryFn: () => api(`/admin/media/${selectedId}`),
    enabled: Boolean(selectedId),
  })

  const courses = useQuery({
    queryKey: ['admin-courses-media'],
    queryFn: () => api('/admin/courses'),
  })

  const tree = useQuery({
    queryKey: ['admin-media-tree', useCourseId],
    queryFn: () => api(`/admin/courses/${useCourseId}/modules/tree`),
    enabled: Boolean(useCourseId),
  })

  const moduleOptions = useMemo(() => flattenModules(tree.data?.nodes ?? []), [tree.data])

  const refresh = () => {
    client.invalidateQueries({ queryKey: ['admin-media'] })
    if (selectedId) client.invalidateQueries({ queryKey: ['admin-media-one', selectedId] })
  }

  const patch = useMutation({
    mutationFn: ({ id, body }) =>
      api(`/admin/media/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    onSuccess: () => {
      toast('Saved')
      refresh()
    },
    onError: (error) => toast(error.message || 'Save failed', 'err'),
  })

  const remove = useMutation({
    mutationFn: (id) => api(`/admin/media/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast('Deleted')
      setSelectedId(null)
      refresh()
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) {
        toast(error.message || 'Still in use', 'err')
        return
      }
      toast(error.message || 'Delete failed', 'err')
    },
  })

  const upload = async (file, uploadKind) => {
    if (!file) return
    setBusy(true)
    try {
      const init = await api('/admin/media/uploads/init', {
        method: 'POST',
        body: JSON.stringify({
          kind: uploadKind,
          fileName: file.name,
          size: file.size,
          contentType: file.type || 'application/octet-stream',
        }),
      })
      await putBytes(init, file)
      const done = await api(`/admin/media/uploads/${init.id}/complete`, { method: 'POST', body: '{}' })
      toast(`${uploadKind === 'IMAGE' ? 'Image' : uploadKind === 'VIDEO' ? 'Video' : 'File'} ready`)
      setSelectedId(done.id)
      refresh()
    } catch (exception) {
      toast(exception instanceof ApiError ? exception.message : exception.message || 'Upload failed', 'err')
    } finally {
      setBusy(false)
    }
  }

  const rows = list.data ?? []
  const asset = detail.data
  const usages = useMemo(() => asset?.usages ?? [], [asset])

  return (
    <div>
      <AdminPageHeader
        title="Media"
        description="Upload, rename, and see where files are used."
        actions={
          <div className="relative" ref={uploadMenu}>
            <button
              type="button"
              className={btnPrimary}
              disabled={busy}
              aria-expanded={uploadOpen}
              aria-haspopup="menu"
              onClick={() => setUploadOpen((open) => !open)}
            >
              {busy ? 'Uploading…' : 'Upload'}
            </button>
            {uploadOpen && (
              <div
                role="menu"
                className="absolute right-0 z-20 mt-2 w-40 rounded-2xl border border-line bg-card p-1 shadow-panel"
              >
                {UPLOAD_OPTIONS.map((option) => (
                  <label
                    key={option.kind}
                    role="menuitem"
                    className="block cursor-pointer rounded-xl px-3 py-2.5 text-sm font-semibold text-navy hover:bg-soft"
                  >
                    {option.label}
                    <input
                      type="file"
                      className="sr-only"
                      accept={option.accept}
                      disabled={busy}
                      onChange={(event) => {
                        setUploadOpen(false)
                        upload(event.target.files?.[0], option.kind)
                        event.target.value = ''
                      }}
                    />
                  </label>
                ))}
              </div>
            )}
          </div>
        }
      />

      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="flex flex-wrap gap-2">
          {KINDS.map((item) => (
            <button
              key={item.label}
              type="button"
              className={`rounded-xl px-3 py-2 text-sm font-semibold ${kind === item.value ? 'bg-navy text-white' : 'border border-line bg-card text-ink'}`}
              onClick={() => setKind(item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <form
          className="flex w-full gap-2 sm:ml-auto sm:w-auto"
          onSubmit={(event) => {
            event.preventDefault()
            setSearch(q.trim())
          }}
        >
          <input
            className={`${fieldClass} min-w-0 flex-1 sm:w-56`}
            placeholder="Search name…"
            value={q}
            onChange={(event) => setQ(event.target.value)}
          />
          <button type="submit" className={`${btnPrimary} shrink-0`}>
            Search
          </button>
        </form>
      </div>

      <AdminMasterDetail
        selected={selectedId}
        list={
          <div className={panelClass}>
            {list.isLoading && <AdminListSkeleton />}
            {list.error && (
              <p role="alert" className="p-4 text-danger">
                {list.error.message}
              </p>
            )}
            {!list.isLoading && !rows.length && <AdminEmpty>No media yet.</AdminEmpty>}
            {rows.length > 0 && (
              <>
                <ul className="divide-y divide-line lg:hidden">
                  {rows.map((row) => (
                    <li key={row.id}>
                      <button
                        type="button"
                        className="grid w-full gap-1.5 px-4 py-3.5 text-left hover:bg-soft/50"
                        onClick={() => setSelectedId(row.id)}
                      >
                        <span className="font-semibold text-navy">{row.displayName || row.originalName}</span>
                        <span className="flex flex-wrap items-center gap-2 text-xs text-mute">
                          <AdminStatusPill>{row.kind}</AdminStatusPill>
                          <span>
                            {formatBytes(row.sizeBytes)} · used {row.usedIn ?? 0}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="hidden overflow-x-auto lg:block">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-line bg-soft/50 text-xs uppercase tracking-wide text-mute">
                      <tr>
                        <th className="px-3 py-2.5 font-semibold">Name</th>
                        <th className="px-3 py-2.5 font-semibold">Kind</th>
                        <th className="px-3 py-2.5 font-semibold">Size</th>
                        <th className="px-3 py-2.5 font-semibold">Used</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr
                          key={row.id}
                          className={`cursor-pointer border-b border-line last:border-0 ${selectedId === row.id ? 'bg-soft/70' : 'hover:bg-soft/40'}`}
                          onClick={() => setSelectedId(row.id)}
                        >
                          <td className="px-3 py-2.5 font-medium text-navy">{row.displayName || row.originalName}</td>
                          <td className="px-3 py-2.5 text-mute">{row.kind}</td>
                          <td className="px-3 py-2.5 text-mute">{formatBytes(row.sizeBytes)}</td>
                          <td className="px-3 py-2.5 text-mute">{row.usedIn ?? 0}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        }
        detail={
          <aside className={`${panelClass} p-4`}>
            {!selectedId && <p className="text-sm text-mute">Select a file to edit metadata or delete.</p>}
            {selectedId && detail.isLoading && <AdminDetailSkeleton />}
            {asset && (
              <div className="grid gap-3">
                <AdminBackButton onClick={() => setSelectedId(null)} />
                {asset.kind === 'IMAGE' && (
                  <img
                    src={asset.url}
                    alt={asset.defaultAlt || asset.displayName || ''}
                    className="max-h-40 w-full rounded-xl object-contain bg-soft"
                    onError={(event) => {
                      event.currentTarget.replaceWith(
                        Object.assign(document.createElement('p'), {
                          className: 'rounded-xl border border-danger/40 bg-danger/5 p-3 text-sm text-danger',
                          textContent: 'Preview unavailable — file missing from storage.',
                        }),
                      )
                    }}
                  />
                )}
                {asset.kind === 'VIDEO' && (
                  <video src={`${asset.url}/stream`} controls className="max-h-40 w-full rounded-xl bg-ink" controlsList="nodownload" />
                )}
                <label className={labelClass}>
                  Display name
                  <input
                    className={fieldClass}
                    defaultValue={asset.displayName || ''}
                    key={`name-${asset.id}-${asset.updatedAt || asset.createdAt}`}
                    onBlur={(event) => {
                      const value = event.target.value.trim()
                      if (value && value !== asset.displayName) {
                        patch.mutate({ id: asset.id, body: { displayName: value } })
                      }
                    }}
                  />
                </label>
              {asset.kind === 'IMAGE' && (
                <label className={labelClass}>
                  Default alt
                  <input
                    className={fieldClass}
                    defaultValue={asset.defaultAlt || ''}
                    key={`alt-${asset.id}-${asset.updatedAt || asset.createdAt}`}
                    onBlur={(event) => {
                      const value = event.target.value
                      if (value !== (asset.defaultAlt || '')) {
                        patch.mutate({ id: asset.id, body: { defaultAlt: value } })
                      }
                    }}
                  />
                </label>
              )}
              <p className="text-xs text-mute">
                {asset.contentType} · {formatBytes(asset.sizeBytes)}
                {asset.width ? ` · ${asset.width}×${asset.height}` : ''}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className={btnSecondary}
                  onClick={async () => {
                    const url = mediaUrl(asset)
                    try {
                      await navigator.clipboard.writeText(url)
                      toast('URL copied')
                    } catch {
                      toast('Could not copy URL', 'err')
                    }
                  }}
                >
                  Copy URL
                </button>
                <button
                  type="button"
                  className={btnSecondary}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(asset.key)
                      toast('Key copied')
                    } catch {
                      toast('Could not copy key', 'err')
                    }
                  }}
                >
                  Copy key
                </button>
              </div>
              <div>
                <p className={sectionLabel}>Used in</p>
                {!usages.length && <p className="mt-1 text-sm text-mute">Not used yet.</p>}
                <ul className="mt-1 grid gap-1">
                  {usages.map((usage) => (
                    <li key={`${usage.type}-${usage.id}`} className="text-sm">
                      {usage.type === 'module' ? (
                        <Link
                          to={`/admin/courses/${usage.courseId}/modules?module=${usage.id}`}
                          className="font-semibold text-navy no-underline hover:underline"
                        >
                          {usage.title}
                        </Link>
                      ) : (
                        <span>{usage.title} (course cover)</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="grid gap-2 border-t border-line pt-3">
                <p className={sectionLabel}>Open in module (optional)</p>
                <label className={labelClass}>
                  Course
                  <select
                    className={fieldClass}
                    value={useCourseId}
                    onChange={(event) => {
                      setUseCourseId(event.target.value)
                      setUseModuleId('')
                    }}
                  >
                    <option value="">Select course…</option>
                    {(courses.data ?? []).map((course) => (
                      <option key={course.id} value={course.id}>
                        {course.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={labelClass}>
                  Module
                  <select
                    className={fieldClass}
                    value={useModuleId}
                    disabled={!useCourseId || tree.isLoading}
                    onChange={(event) => setUseModuleId(event.target.value)}
                  >
                    <option value="">{tree.isLoading ? 'Loading…' : 'Select module…'}</option>
                    {moduleOptions.map((module) => (
                      <option key={module.id} value={module.id}>
                        {module.title}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className={btnPrimary}
                  disabled={!useCourseId || !useModuleId}
                  onClick={() =>
                    navigate(`/admin/courses/${useCourseId}/modules?module=${useModuleId}`)
                  }
                >
                  Open module
                </button>
              </div>
              <button
                type="button"
                className={btnDanger}
                disabled={remove.isPending}
                onClick={async () => {
                  const ok = await confirm({
                    title: 'Delete this file?',
                    message: usages.length ? 'It may still be in use.' : 'This cannot be undone.',
                    action: 'Delete',
                    danger: true,
                  })
                  if (ok) remove.mutate(asset.id)
                }}
              >
                Delete
              </button>
            </div>
          )}
          </aside>
        }
      />
    </div>
  )
}

/** Compact picker for editors: returns selected asset via onPick. */
export function MediaPicker({ kind, onPick, onClose }) {
  const [search, setSearch] = useState('')
  const list = useQuery({
    queryKey: ['admin-media-picker', kind, search],
    queryFn: () => {
      const params = new URLSearchParams()
      if (kind) params.set('kind', kind)
      if (search) params.set('q', search)
      const qs = params.toString()
      return api(`/admin/media${qs ? `?${qs}` : ''}`)
    },
  })
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" role="dialog" aria-modal="true">
      <div className="max-h-[80vh] w-full max-w-lg overflow-auto rounded-xl border border-line bg-card p-4 shadow-panel">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-xl font-bold">Choose media</h2>
          <button type="button" className="text-sm font-semibold text-navy" onClick={onClose}>
            Close
          </button>
        </div>
        <input
          className={`${fieldClass} mt-3`}
          placeholder="Search…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <ul className="mt-3 grid gap-1">
          {list.isLoading && (
            <li className="grid gap-2 px-1 py-2" role="status" aria-busy="true" aria-label="Loading">
              {[0, 1, 2, 3].map((index) => (
                <div key={index} className="h-9 animate-pulse rounded-xl bg-soft" />
              ))}
            </li>
          )}
          {(list.data ?? []).map((row) => (
            <li key={row.id}>
              <button
                type="button"
                className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm hover:bg-soft"
                onClick={() => onPick(row)}
              >
                <span className="font-medium text-navy">{row.displayName || row.originalName}</span>
                <span className="text-mute">{row.kind}</span>
              </button>
            </li>
          ))}
          {!list.isLoading && !(list.data ?? []).length && <li className="px-3 py-2 text-sm text-mute">No matches.</li>}
        </ul>
      </div>
    </div>
  )
}
