import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from '../../api/client'

const SLUGS = [
  { slug: 'home', label: 'Home' },
  { slug: 'institutions', label: 'Institutions' },
  { slug: 'students', label: 'Students' },
  { slug: 'about', label: 'About' },
]

const field =
  'min-h-11 w-full rounded-lg border border-line bg-card px-3 font-mono text-sm text-ink outline-none focus:border-navy focus:ring-2 focus:ring-navy/15'

export function SitePagesAdminPage() {
  const { slug: routeSlug } = useParams()
  const slug = routeSlug || 'home'
  const qc = useQueryClient()
  const page = useQuery({
    queryKey: ['admin-site-page', slug],
    queryFn: () => api(`/admin/site/pages/${slug}`),
  })
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')

  useEffect(() => {
    if (page.data?.content != null) {
      setText(JSON.stringify(page.data.content, null, 2))
      setError('')
      setOk('')
    }
  }, [page.data])

  const save = useMutation({
    mutationFn: async () => {
      let content
      try {
        content = JSON.parse(text)
      } catch {
        throw new ApiError(400, 'JSON is not valid')
      }
      if (!content || typeof content !== 'object' || Array.isArray(content)) {
        throw new ApiError(400, 'Content must be a JSON object')
      }
      return api(`/admin/site/pages/${slug}`, {
        method: 'PUT',
        body: JSON.stringify({ content }),
      })
    },
    onSuccess: () => {
      setOk('Saved')
      setError('')
      qc.invalidateQueries({ queryKey: ['admin-site-page', slug] })
    },
    onError: (err) => {
      setOk('')
      setError(err instanceof ApiError ? err.message : 'Save failed')
    },
  })

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-navy">Site pages</h1>
        <p className="mt-1 text-sm text-mute">Edit marketing section JSON for the public company site.</p>
      </div>
      <nav className="flex flex-wrap gap-2">
        {SLUGS.map((item) => (
          <Link
            key={item.slug}
            to={`/admin/site/pages/${item.slug}`}
            className={`rounded-full px-4 py-2 text-sm font-semibold no-underline ${slug === item.slug ? 'bg-navy text-white' : 'border border-line bg-card text-navy'}`}
          >
            {item.label}
          </Link>
        ))}
        <Link to="/admin/site/resources" className="rounded-full border border-line bg-card px-4 py-2 text-sm font-semibold text-navy no-underline">
          Resources →
        </Link>
      </nav>
      {page.isLoading ? (
        <p className="text-mute">Loading…</p>
      ) : (
        <>
          <label className="grid gap-2 text-sm font-semibold text-ink">
            Content JSON · {slug}
            <textarea className={`${field} min-h-[28rem] py-3`} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
          </label>
          {error && <p className="text-sm text-danger">{error}</p>}
          {ok && <p className="text-sm text-navy">{ok}</p>}
          <button
            type="button"
            disabled={save.isPending}
            onClick={() => save.mutate()}
            className="inline-flex min-h-11 w-fit items-center rounded-full bg-navy px-5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {save.isPending ? 'Saving…' : 'Save page'}
          </button>
        </>
      )}
    </div>
  )
}
