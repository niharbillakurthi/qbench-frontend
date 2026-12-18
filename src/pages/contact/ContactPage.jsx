import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api, ApiError } from '../../api/client'
import { Container } from '../../shared/components/Container'

const field =
  'min-h-12 w-full rounded-lg border border-ink/40 bg-soft/20 px-3.5 text-base text-ink outline-none shadow-sm transition placeholder:text-mute focus:border-navy focus:bg-white focus:ring-4 focus:ring-navy/15'
const labelCls = 'flex flex-col gap-1.5 text-sm font-semibold text-ink'

export default function ContactPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const courses = useQuery({ queryKey: ['public-courses'], queryFn: () => api('/public/courses') })
  const settings = useQuery({ queryKey: ['public-settings'], queryFn: () => api('/public/settings') })
  const typeParam = (params.get('type') || 'DEMO').toUpperCase()
  const initialType = typeParam === 'QUOTE' ? 'QUOTE' : 'DEMO'
  const courseSlug = params.get('course') ?? ''
  const matched = useMemo(
    () => (courses.data ?? []).find((c) => c.slug === courseSlug),
    [courses.data, courseSlug],
  )

  const [form, setForm] = useState({
    type: initialType,
    fullName: '',
    email: '',
    phone: '',
    organisation: '',
    courseId: '',
    message: '',
    consent: false,
    website: '',
    turnstileToken: 'dev-bypass',
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (key) => (e) =>
    setForm((cur) => ({
      ...cur,
      [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value,
    }))

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (!form.consent) {
      setError('Please tick the consent box to continue.')
      return
    }
    if (!form.message.trim()) {
      setError('Please add a short message.')
      return
    }
    setBusy(true)
    try {
      const consentVersion = settings.data?.consentVersion
      if (!consentVersion) {
        setError('Could not load consent settings. Please refresh and try again.')
        setBusy(false)
        return
      }
      await api('/public/enquiries', {
        method: 'POST',
        body: JSON.stringify({
          type: form.type,
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          phone: form.phone.trim() || null,
          organisation: form.organisation.trim() || null,
          roleLabel: form.type === 'DEMO' ? 'demo' : 'quote',
          courseId: form.courseId ? Number(form.courseId) : matched?.id ?? null,
          message: form.message.trim(),
          consentVersion,
          turnstileToken: form.turnstileToken,
          website: form.website,
        }),
      })
      navigate('/enquiry/thanks')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page-under-header bg-card">
      <Container className="band max-w-[720px]">
        <p className="label-signal">Contact</p>
        <h1 className="mt-3 font-display text-[clamp(32px,5vw,44px)] font-bold tracking-[-0.02em] text-navy">
          {form.type === 'QUOTE' ? 'Request a quote' : 'Request a demo'}
        </h1>
        <p className="mt-3 text-[17px] text-mute">
          Tell us about your lab or programme. We reply within two working days.
        </p>

        <form onSubmit={submit} className="mt-10 grid gap-5" noValidate>
          <input type="text" name="website" value={form.website} onChange={set('website')} className="hidden" tabIndex={-1} autoComplete="off" aria-hidden />

          <fieldset className="grid gap-2">
            <legend className="text-sm font-semibold text-ink">I want to</legend>
            <div className="flex flex-wrap gap-3">
              {[
                { value: 'DEMO', label: 'Book a demo' },
                { value: 'QUOTE', label: 'Request a quote' },
              ].map((opt) => (
                <label key={opt.value} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line px-4 text-sm font-semibold has-[:checked]:border-navy has-[:checked]:bg-navy/5">
                  <input type="radio" name="type" value={opt.value} checked={form.type === opt.value} onChange={set('type')} className="accent-navy" />
                  {opt.label}
                </label>
              ))}
            </div>
          </fieldset>

          <label className={labelCls}>
            Full name *
            <input required className={field} value={form.fullName} onChange={set('fullName')} autoComplete="name" />
          </label>
          <label className={labelCls}>
            Work email *
            <input required type="email" className={field} value={form.email} onChange={set('email')} autoComplete="email" />
          </label>
          <label className={labelCls}>
            Phone
            <input className={field} value={form.phone} onChange={set('phone')} autoComplete="tel" />
          </label>
          <label className={labelCls}>
            Organisation
            <input className={field} value={form.organisation} onChange={set('organisation')} autoComplete="organization" />
          </label>
          <label className={labelCls}>
            Lab / product
            <select
              className={field}
              value={form.courseId || matched?.id || ''}
              onChange={set('courseId')}
            >
              <option value="">Select (optional)</option>
              {(courses.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </label>
          <label className={labelCls}>
            Message *
            <textarea required rows={5} className={`${field} py-3`} value={form.message} onChange={set('message')} />
          </label>

          <label className="flex items-start gap-3 text-sm text-ink">
            <input type="checkbox" checked={form.consent} onChange={set('consent')} className="mt-1 accent-navy" />
            <span>I agree to be contacted about this request and related QbitForce products.</span>
          </label>

          {error && <p className="rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger">{error}</p>}

          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-12 items-center justify-center rounded-full bg-navy px-6 text-[15px] font-semibold text-white disabled:opacity-60"
          >
            {busy ? 'Sending…' : 'Submit'}
          </button>
          <p className="text-sm text-mute">
            Looking for course access instead?{' '}
            <Link to="/enquiry" className="font-semibold text-navy">
              Student / college enquiry
            </Link>
          </p>
        </form>
      </Container>
    </div>
  )
}
