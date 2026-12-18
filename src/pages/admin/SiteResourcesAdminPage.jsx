import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from '../../api/client'

const TYPES = ['BROCHURE', 'LAB_GUIDE', 'ARTICLE', 'VIDEO']
const field =
  'min-h-11 w-full rounded-lg border border-line bg-card px-3 text-sm text-ink outline-none focus:border-navy focus:ring-2 focus:ring-navy/15'

const empty = {
  title: '',
  resourceType: 'BROCHURE',
  mediaId: '',
  externalUrl: '',
  thumbnailMediaId: '',
  summary: '',
  published: false,
  sortOrder: 0,
}

export function SiteResourcesAdminPage() {
  const qc = useQueryClient()
  const list = useQuery({
    queryKey: ['admin-site-resources'],
    queryFn: () => api('/admin/site/resources'),
  })
  const [form, setForm] = useState(empty)
  const [editId, setEditId] = useState(null)
  const [error, setError] = useState('')

  const save = useMutation({
    mutationFn: async () => {
      const body = {
        title: form.title.trim(),
        resourceType: form.resourceType,
        mediaId: form.mediaId ? Number(form.mediaId) : null,
        externalUrl: form.externalUrl.trim() || null,
        thumbnailMediaId: form.thumbnailMediaId ? Number(form.thumbnailMediaId) : null,
        summary: form.summary.trim() || null,
        published: Boolean(form.published),
        sortOrder: Number(form.sortOrder) || 0,
      }
      if (editId) {
        return api(`/admin/site/resources/${editId}`, { method: 'PUT', body: JSON.stringify(body) })
      }
      return api('/admin/site/resources', { method: 'POST', body: JSON.stringify(body) })
    },
    onSuccess: () => {
      setForm(empty)
      setEditId(null)
      setError('')
      qc.invalidateQueries({ queryKey: ['admin-site-resources'] })
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Save failed'),
  })

  const remove = useMutation({
    mutationFn: (id) => api(`/admin/site/resources/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-site-resources'] }),
  })

  const startEdit = (row) => {
    setEditId(row.id)
    setForm({
      title: row.title ?? '',
      resourceType: row.resourceType ?? 'BROCHURE',
      mediaId: row.mediaId ?? '',
      externalUrl: row.externalUrl ?? '',
      thumbnailMediaId: row.thumbnailMediaId ?? '',
      summary: row.summary ?? '',
      published: Boolean(row.published),
      sortOrder: row.sortOrder ?? 0,
    })
  }

  return (
    <div className="grid gap-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-navy">Resources</h1>
          <p className="mt-1 text-sm text-mute">Brochures, guides, articles and videos for the public site.</p>
        </div>
        <Link to="/admin/site/pages/home" className="text-sm font-semibold text-navy no-underline hover:underline">
          ← Site pages
        </Link>
      </div>

      <form
        className="grid max-w-xl gap-3 rounded-2xl border border-line bg-card p-5"
        onSubmit={(e) => {
          e.preventDefault()
          save.mutate()
        }}
      >
        <h2 className="font-display text-lg font-bold text-navy">{editId ? 'Edit resource' : 'Add resource'}</h2>
        <label className="grid gap-1 text-sm font-semibold">
          Title
          <input className={field} required value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Type
          <select className={field} value={form.resourceType} onChange={(e) => setForm((f) => ({ ...f, resourceType: e.target.value }))}>
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Media id (PDF / file)
          <input className={field} value={form.mediaId} onChange={(e) => setForm((f) => ({ ...f, mediaId: e.target.value }))} placeholder="From Media library" />
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          External URL
          <input className={field} value={form.externalUrl} onChange={(e) => setForm((f) => ({ ...f, externalUrl: e.target.value }))} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Thumbnail media id
          <input className={field} value={form.thumbnailMediaId} onChange={(e) => setForm((f) => ({ ...f, thumbnailMediaId: e.target.value }))} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Summary
          <textarea className={`${field} py-2`} rows={3} value={form.summary} onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))} />
        </label>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={form.published} onChange={(e) => setForm((f) => ({ ...f, published: e.target.checked }))} />
          Published
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Sort order
          <input type="number" className={field} value={form.sortOrder} onChange={(e) => setForm((f) => ({ ...f, sortOrder: e.target.value }))} />
        </label>
        {error && <p className="text-sm text-danger">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={save.isPending} className="rounded-full bg-navy px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
            {save.isPending ? 'Saving…' : editId ? 'Update' : 'Create'}
          </button>
          {editId && (
            <button
              type="button"
              className="rounded-full border border-line px-5 py-2.5 text-sm font-semibold"
              onClick={() => {
                setEditId(null)
                setForm(empty)
              }}
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      <ul className="grid gap-3">
        {(list.data ?? []).map((row) => (
          <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-card px-4 py-3">
            <div>
              <p className="font-semibold text-navy">{row.title}</p>
              <p className="text-xs text-mute">
                {row.resourceType} · {row.published ? 'Published' : 'Draft'} · order {row.sortOrder}
              </p>
            </div>
            <div className="flex gap-2">
              <button type="button" className="rounded-lg border border-line px-3 py-1.5 text-sm font-semibold" onClick={() => startEdit(row)}>
                Edit
              </button>
              <button
                type="button"
                className="rounded-lg border border-danger/30 px-3 py-1.5 text-sm font-semibold text-danger"
                onClick={() => {
                  if (window.confirm('Delete this resource?')) remove.mutate(row.id)
                }}
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
