import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api, ApiError } from '../../api/client'
import { SITE } from '../../data/site'
import { SERIES_CARD_COPY } from '../../data/homeDefaults'

const ENQUIRY_COURSES = ['q-bench', 'qbench-sens'].map((slug) => ({ slug, ...SERIES_CARD_COPY[slug] }))

const field =
  'min-h-12 w-full rounded-xl border border-line bg-card px-4 text-base text-ink outline-none transition placeholder:text-mute/70 hover:border-navy/40 focus:border-navy focus:ring-4 focus:ring-navy/10'
const label = 'flex flex-col gap-2 text-[15px] font-semibold text-ink'
const hint = 'text-[13px] font-normal leading-5 text-mute'
const requiredMark = <span className="text-danger" aria-hidden="true"> *</span>
const eyebrow = 'flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.14em] text-navy'
const redDot = <span className="inline-block h-2 w-2 rounded-full bg-signal" aria-hidden="true" />
const pillButton =
  'inline-flex h-12 items-center justify-center rounded-full bg-navy px-7 text-[17px] font-semibold text-white no-underline transition hover:bg-navy-deep disabled:opacity-60'

function StepHeading({ number, title, text }) {
  return (
    <div className="flex items-start gap-4">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-navy font-display text-sm font-bold text-white">
        {number}
      </span>
      <div>
        <h2 className="font-display text-[24px] font-bold leading-tight tracking-tight text-navy">{title}</h2>
        <p className={`${hint} mt-1`}>{text}</p>
      </div>
    </div>
  )
}

function FieldLabel({ children, required = false }) {
  return (
    <span>
      {children}
      {required ? requiredMark : null}
    </span>
  )
}

export default function EnquiryPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const courses = useQuery({ queryKey: ['public-courses'], queryFn: () => api('/public/courses') })
  const settings = useQuery({ queryKey: ['public-settings'], queryFn: () => api('/public/settings') })
  const preselected = ENQUIRY_COURSES.find((course) => course.slug === params.get('course'))
  const [form, setForm] = useState({
    type: 'INDIVIDUAL',
    fullName: '',
    email: '',
    phone: '',
    organisation: '',
    city: '',
    state: '',
    roleLabel: 'student',
    designation: 'FACULTY',
    designationOther: '',
    courseSlug: preselected?.slug ?? '',
    studentsRequested: '',
    message: '',
    consent: false,
    website: '',
    turnstileToken: 'dev-bypass',
  })
  const selectedCourse = ENQUIRY_COURSES.find((course) => course.slug === form.courseSlug)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (key) => (event) =>
    setForm((current) => ({
      ...current,
      [key]: event.target.type === 'checkbox' ? event.target.checked : event.target.value,
    }))

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    if (!form.consent) {
      setError('Please tick the consent box to continue.')
      return
    }
    if (form.type === 'COLLEGE') {
      if (!form.organisation.trim() || !form.city.trim() || !form.state.trim()) {
        setError('College name, city and state are required.')
        return
      }
      if (!form.courseSlug) {
        setError('Please select a course.')
        return
      }
      const seats = Number(form.studentsRequested)
      if (!Number.isInteger(seats) || seats < 1 || seats > 10000) {
        setError('Number of students must be between 1 and 10000.')
        return
      }
      if (form.designation === 'OTHER' && !form.designationOther.trim()) {
        setError('Please enter your designation.')
        return
      }
      if (!form.message.trim()) {
        setError('Please add a short message about your college request.')
        return
      }
    }
    setBusy(true)
    try {
      const consentVersion = settings.data?.consentVersion
      if (!consentVersion) {
        setError('Could not load consent settings. Please refresh and try again.')
        setBusy(false)
        return
      }
      const college = form.type === 'COLLEGE'
      const publishedCourse = (courses.data ?? []).find((course) => course.slug === form.courseSlug)
      // A course that is not published yet has no id, so the team reads the choice from the message.
      const courseNote = selectedCourse && !publishedCourse ? `Course: ${selectedCourse.title}\n` : ''
      await api(
        '/public/enquiries',
        {
          method: 'POST',
          body: JSON.stringify({
            type: form.type,
            fullName: form.fullName.trim(),
            email: form.email.trim().toLowerCase(),
            phone: form.phone.trim(),
            organisation: form.organisation.trim() || null,
            city: college ? form.city.trim() : null,
            state: college ? form.state.trim() : null,
            roleLabel: college
              ? form.designation === 'OTHER'
                ? form.designationOther.trim()
                : form.designation
              : form.roleLabel,
            designation: college ? form.designation : null,
            designationOther:
              college && form.designation === 'OTHER' ? form.designationOther.trim() : null,
            courseId: publishedCourse?.id ?? null,
            studentsRequested: college ? Number(form.studentsRequested) : null,
            learners: college ? Number(form.studentsRequested) : null,
            message: (courseNote + form.message.trim()).trim().slice(0, 1000) || null,
            consentVersion,
            website: form.website || '',
            turnstileToken: form.turnstileToken || '',
          }),
        },
        { redirectOnAuthFailure: false },
      )
      navigate('/enquiry/thanks', { replace: true })
    } catch (exception) {
      setError(exception instanceof ApiError ? exception.message : 'Could not send your request')
    } finally {
      setBusy(false)
    }
  }

  const isCollege = form.type === 'COLLEGE'

  return (
    <div className="bg-surface">
      <section className="page-under-header border-b border-line bg-card">
        <div className="mx-auto w-full max-w-[1240px] px-6 py-12 lg:py-16">
          <p className={eyebrow}>
            {redDot}
            {preselected ? `${preselected.title} · Enquiry` : 'Enquiry'}
          </p>
          <h1 className="mt-4 max-w-[18ch] font-display text-[40px] font-bold leading-[1.05] tracking-tight text-navy lg:text-[56px]">
            Request course access
          </h1>
          <p className="mt-4 max-w-[56ch] text-[18px] leading-7 text-mute text-pretty">
            Tell us who you are and what you need. We review every request and usually reply within 2 working days.
          </p>
        </div>
      </section>

      <div className="mx-auto w-full max-w-[1240px] px-6 py-12 lg:py-16">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-10">
          <form onSubmit={submit} className="rounded-[22px] border border-line bg-card p-6 shadow-card sm:p-8">
            <StepHeading number={1} title="Your details" text="Fields marked * are required." />

            <div className="mt-6 grid gap-5">
              <fieldset>
                <legend className="mb-3 text-[15px] font-semibold text-ink">Who is this request for?</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    {
                      value: 'INDIVIDUAL',
                      label: 'Individual learner',
                      blurb: 'For yourself — student, faculty, or professional.',
                    },
                    {
                      value: 'COLLEGE',
                      label: 'College / institution',
                      blurb: 'For a class or campus licence with many seats.',
                    },
                  ].map((opt) => {
                    const active = form.type === opt.value
                    return (
                      <label
                        key={opt.value}
                        className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-signal ${
                          active ? 'border-navy bg-navy/[0.04] ring-1 ring-navy' : 'border-line bg-card hover:border-navy/40'
                        }`}
                      >
                        <input
                          type="radio"
                          name="enquiryType"
                          className="sr-only"
                          checked={active}
                          onChange={() => setForm((current) => ({ ...current, type: opt.value }))}
                        />
                        <span
                          className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${
                            active ? 'border-navy' : 'border-line'
                          }`}
                          aria-hidden="true"
                        >
                          {active && <span className="h-2.5 w-2.5 rounded-full bg-navy" />}
                        </span>
                        <span className="flex flex-col gap-1">
                          <span className="text-[15px] font-bold text-navy">{opt.label}</span>
                          <span className="text-[13px] leading-5 text-mute">{opt.blurb}</span>
                        </span>
                      </label>
                    )
                  })}
                </div>
              </fieldset>

              {isCollege ? (
                <>
                  <p className="rounded-2xl border border-navy/15 bg-navy/[0.04] px-4 py-3 text-[15px] leading-6 text-ink">
                    You are requesting a <strong>college licence</strong>. Use an official email so we can
                    verify the institution.
                  </p>
                  <label className={label}>
                    <FieldLabel required>Your full name</FieldLabel>
                    <input
                      className={field}
                      required
                      autoComplete="name"
                      placeholder="e.g. Dr. Priya Sharma"
                      value={form.fullName}
                      onChange={set('fullName')}
                    />
                  </label>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className={label}>
                      <FieldLabel required>Your role at the college</FieldLabel>
                      <select
                        className={field}
                        required
                        value={form.designation}
                        onChange={set('designation')}
                      >
                        <option value="FACULTY">Faculty</option>
                        <option value="HOD">Head of Department (HOD)</option>
                        <option value="PRINCIPAL">Principal</option>
                        <option value="TPO">TPO (Training & Placement)</option>
                        <option value="OTHER">Other</option>
                      </select>
                    </label>
                    {form.designation === 'OTHER' && (
                      <label className={label}>
                        <FieldLabel required>Describe your role</FieldLabel>
                        <input
                          className={field}
                          required
                          maxLength={80}
                          placeholder="e.g. Lab coordinator"
                          value={form.designationOther}
                          onChange={set('designationOther')}
                        />
                      </label>
                    )}
                  </div>
                  <label className={label}>
                    <FieldLabel required>College name</FieldLabel>
                    <input
                      className={field}
                      required
                      autoComplete="organization"
                      placeholder="Official college or university name"
                      value={form.organisation}
                      onChange={set('organisation')}
                    />
                    <span className={hint}>Required for college / institution requests.</span>
                  </label>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className={label}>
                      <FieldLabel required>City</FieldLabel>
                      <input
                        className={field}
                        required
                        placeholder="e.g. Hyderabad"
                        value={form.city}
                        onChange={set('city')}
                      />
                    </label>
                    <label className={label}>
                      <FieldLabel required>State</FieldLabel>
                      <input
                        className={field}
                        required
                        placeholder="e.g. Telangana"
                        value={form.state}
                        onChange={set('state')}
                      />
                    </label>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className={label}>
                      <FieldLabel required>Official email</FieldLabel>
                      <input
                        className={field}
                        type="email"
                        required
                        autoComplete="email"
                        placeholder="you@college.edu"
                        value={form.email}
                        onChange={set('email')}
                      />
                      <span className={hint}>Prefer a college domain email if you have one.</span>
                    </label>
                    <label className={label}>
                      <FieldLabel required>Phone</FieldLabel>
                      <input
                        className={field}
                        type="tel"
                        required
                        autoComplete="tel"
                        inputMode="tel"
                        placeholder="+91 98765 43210"
                        value={form.phone}
                        onChange={set('phone')}
                      />
                    </label>
                  </div>
                </>
              ) : (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className={label}>
                      <FieldLabel required>Full name</FieldLabel>
                      <input
                        className={field}
                        required
                        autoComplete="name"
                        placeholder="Your name"
                        value={form.fullName}
                        onChange={set('fullName')}
                      />
                    </label>
                    <label className={label}>
                      <FieldLabel required>Email</FieldLabel>
                      <input
                        className={field}
                        type="email"
                        required
                        autoComplete="email"
                        placeholder="you@example.com"
                        value={form.email}
                        onChange={set('email')}
                      />
                    </label>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className={label}>
                      <FieldLabel required>Phone number</FieldLabel>
                      <input
                        className={field}
                        type="tel"
                        required
                        autoComplete="tel"
                        inputMode="tel"
                        placeholder="+91 98765 43210"
                        value={form.phone}
                        onChange={set('phone')}
                      />
                    </label>
                    <label className={label}>
                      <FieldLabel required>I am a</FieldLabel>
                      <select className={field} required value={form.roleLabel} onChange={set('roleLabel')}>
                        <option value="student">Student</option>
                        <option value="faculty">Faculty</option>
                        <option value="professional">Professional</option>
                        <option value="other">Other</option>
                      </select>
                    </label>
                  </div>
                  <label className={label}>
                    <FieldLabel>
                      Organisation or college
                      <span className="font-normal text-mute"> (optional)</span>
                    </FieldLabel>
                    <input
                      className={field}
                      autoComplete="organization"
                      placeholder="Where you study or work"
                      value={form.organisation}
                      onChange={set('organisation')}
                    />
                  </label>
                </>
              )}
            </div>

            <div className="my-8 border-t border-line" />
            <StepHeading
              number={2}
              title="Course request"
              text={isCollege ? 'Tell us which course and how many seats you need.' : 'Confirm the course you want access to.'}
            />

            <div className="mt-6 grid gap-5">
              <label className={label}>
                <FieldLabel required={isCollege}>Course</FieldLabel>
                <select className={field} required={isCollege} value={form.courseSlug} onChange={set('courseSlug')}>
                  <option value="">Select a course…</option>
                  {ENQUIRY_COURSES.map((course) => (
                    <option key={course.slug} value={course.slug}>
                      {course.title}
                    </option>
                  ))}
                </select>
              </label>

              {isCollege && (
                <label className={label}>
                  <FieldLabel required>Number of student seats</FieldLabel>
                  <input
                    className={field}
                    type="number"
                    required
                    min={1}
                    max={10000}
                    placeholder="e.g. 50"
                    value={form.studentsRequested}
                    onChange={set('studentsRequested')}
                  />
                  <span className={hint}>How many learners should get access under this licence?</span>
                </label>
              )}

              <label className={label}>
                <FieldLabel required={isCollege}>
                  Message
                  {!isCollege ? <span className="font-normal text-mute"> (optional)</span> : null}
                </FieldLabel>
                <textarea
                  className={`${field} min-h-28 resize-y py-3`}
                  required={isCollege}
                  maxLength={1000}
                  placeholder={
                    isCollege
                      ? 'Batch size, start date, department, or anything else we should know…'
                      : 'Optional — your background, timeline, or questions…'
                  }
                  value={form.message}
                  onChange={set('message')}
                />
                <span className={hint}>{form.message.length}/1000 characters</span>
              </label>

              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-surface px-4 py-4 text-[15px] leading-6 text-ink">
                <input
                  type="checkbox"
                  className="mt-1 h-5 w-5 shrink-0 accent-navy"
                  checked={form.consent}
                  onChange={set('consent')}
                />
                <span>
                  I agree to be contacted about this access request.
                  <span className="mt-1 block text-mute">
                    Access is only granted after our team reviews your enquiry.
                  </span>
                </span>
              </label>

              <label className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
                Website
                <input tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} />
              </label>

              {error && (
                <p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-[15px] text-danger">
                  {error}
                </p>
              )}

              <button type="submit" disabled={busy || settings.isLoading} className={`${pillButton} w-full sm:w-auto sm:justify-self-start`}>
                {busy ? 'Sending…' : 'Submit request'}
              </button>
            </div>
          </form>

          <aside className="grid gap-4 lg:sticky lg:top-[calc(var(--site-header-offset,5rem)+1.5rem)]">
            {selectedCourse && (
              <div className="rounded-[22px] border border-line bg-card p-6">
                <p className={eyebrow}>{redDot}Selected course</p>
                <h2 className="mt-3 font-display text-[22px] font-bold leading-tight text-navy">{selectedCourse.title}</h2>
                <p className="mt-1 text-[15px] text-mute">{selectedCourse.line}</p>
                {selectedCourse.meta !== selectedCourse.line && (
                  <p className="mt-3 text-[15px] text-mute">{selectedCourse.meta}</p>
                )}
              </div>
            )}

            <div className="rounded-[22px] bg-navy p-6 text-white sm:p-7">
              <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-on-navy-mute">What happens next</p>
              <ol className="mt-5 grid gap-4 text-[15px] leading-6">
                {[
                  'Submit this form with your details.',
                  'Our team reviews your request, usually within 2 working days.',
                  'Once approved, you get login details and can start learning.',
                ].map((step, index) => (
                  <li key={step} className="grid grid-cols-[auto_1fr] gap-3">
                    <span className="grid h-7 w-7 place-items-center rounded-full bg-white font-display text-xs font-bold text-navy">
                      {index + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="rounded-[22px] border border-line bg-card p-6">
              <h2 className="font-display text-[20px] font-bold text-navy">Prefer to talk first?</h2>
              <p className="mt-2 text-[15px] leading-6 text-mute">Email our team and we will help you choose the right setup.</p>
              <a
                href={`mailto:${SITE.contactEmail}`}
                className="mt-4 inline-flex text-[15px] font-semibold text-navy underline-offset-4 hover:underline"
              >
                {SITE.contactEmail}
              </a>
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}

export function EnquiryThanksPage() {
  return (
    <section className="page-under-header bg-surface">
      <div className="mx-auto flex w-full max-w-[720px] flex-col items-center px-6 py-20 text-center lg:py-28">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-navy text-white" aria-hidden="true">
          <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m5 12.5 4.5 4.5L19 7.5" />
          </svg>
        </span>
        <p className={`${eyebrow} mt-6`}>
          {redDot}
          Enquiry sent
        </p>
        <h1 className="mt-4 font-display text-[40px] font-bold leading-[1.05] tracking-tight text-navy lg:text-[56px]">
          Thank you
        </h1>
        <p className="mt-4 max-w-[42ch] text-[18px] leading-7 text-mute">
          We received your request. Our team will contact you within 2 working days.
        </p>
        <Link to="/" className={`${pillButton} mt-8`}>
          Back to home
        </Link>
      </div>
    </section>
  )
}
