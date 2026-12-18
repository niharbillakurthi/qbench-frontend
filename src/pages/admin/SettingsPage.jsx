import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from '../../api/client'
import { isSuperAdmin, useAuth } from '../../shared/auth/AuthContext'
import { AdminFormSkeleton } from '../../shared/components/Skeleton'
import { useToast } from '../../shared/components/Toast'
import { AdminPageHeader } from './components/AdminUi'
import { btnPrimary, fieldClass, labelClass, panelClass, sectionLabel } from './components/admin.css'
import { QuizSettingsFields, quizSettingsPayload } from './components/QuizSettingsFields'

export function SettingsPage() {
  const { user } = useAuth()
  const toast = useToast()
  const client = useQueryClient()
  const query = useQuery({ queryKey: ['admin-settings'], queryFn: () => api('/admin/settings') })
  const quizQuery = useQuery({
    queryKey: ['quiz-settings-global'],
    queryFn: () => api('/admin/quiz/settings'),
    enabled: isSuperAdmin(user),
  })
  const [form, setForm] = useState(null)
  const [quizForm, setQuizForm] = useState(null)
  const [error, setError] = useState('')
  const [quizError, setQuizError] = useState('')
  const [busy, setBusy] = useState(false)
  const [quizBusy, setQuizBusy] = useState(false)
  useEffect(() => {
    if (query.data) setForm(query.data)
  }, [query.data])
  useEffect(() => {
    if (quizQuery.data) setQuizForm(quizQuery.data)
  }, [quizQuery.data])

  const saveQuiz = async (event) => {
    event.preventDefault()
    setQuizError('')
    if (!quizForm) return
    setQuizBusy(true)
    try {
      const saved = await api('/admin/quiz/settings', {
        method: 'PUT',
        body: JSON.stringify(quizSettingsPayload(quizForm)),
      })
      setQuizForm(saved)
      client.setQueryData(['quiz-settings-global'], saved)
      toast('Quiz defaults saved')
    } catch (exception) {
      const message = exception instanceof ApiError ? exception.message : 'Save failed'
      setQuizError(message)
      toast(message, 'err')
    } finally {
      setQuizBusy(false)
    }
  }

  const save = async (event) => {
    event.preventDefault()
    setError('')
    if (
      !form.siteName.trim() ||
      !form.productName.trim() ||
      !form.contactEmail.includes('@') ||
      !form.footerText.trim()
    ) {
      setError('Fill in every field with a valid contact email.')
      return
    }
    setBusy(true)
    try {
      const payload = {
        ...form,
        homeHeadline: form.home_headline ?? '',
        homeSubtext: form.home_subtext ?? '',
        homeFaq: form.home_faq ?? '',
        homeInstitutionsBlurb: form.home_institutions_blurb ?? '',
        homeCertificateBlurb: form.home_certificate_blurb ?? '',
        adminMayGrantAccess:
          form.adminMayGrantAccess === true ||
          form.adminMayGrantAccess === 'true' ||
          form.adminMayGrantAccess === '1',
        adminCanViewEnquiries:
          form.adminCanViewEnquiries === true ||
          form.adminCanViewEnquiries === 'true' ||
          form.adminCanViewEnquiries === '1',
        adminCanViewStudentProgress:
          form.adminCanViewStudentProgress === true ||
          form.adminCanViewStudentProgress === 'true' ||
          form.adminCanViewStudentProgress === '1',
        inviteLinksEnabled:
          form.inviteLinksEnabled === true ||
          form.inviteLinksEnabled === 'true' ||
          form.inviteLinksEnabled === '1',
      }
      const saved = await api('/admin/settings', { method: 'PUT', body: JSON.stringify(payload) })
      setForm(saved)
      client.setQueryData(['admin-settings'], saved)
      toast('Site settings saved')
    } catch (exception) {
      const message = exception instanceof ApiError ? exception.message : 'Save failed'
      setError(message)
      toast(message, 'err')
    } finally {
      setBusy(false)
    }
  }

  if (query.error)
    return (
      <p role="alert" className="text-danger">
        {query.error.message}
      </p>
    )
  if (!form)
    return (
      <div>
        <AdminPageHeader title="Site settings" />
        <div className="mt-6">
          <AdminFormSkeleton />
        </div>
      </div>
    )
  return (
    <>
      <form onSubmit={save} className="max-w-xl">
        <AdminPageHeader title="Site settings" description="Public site copy and access defaults." />
        <div className={`mt-6 grid gap-4 p-4 sm:p-5 ${panelClass}`}>
          <p className={sectionLabel}>Home page</p>
          {[
            ['home_headline', 'Home headline'],
            ['home_subtext', 'Home subtext'],
            ['home_institutions_blurb', 'Institutions blurb'],
            ['home_certificate_blurb', 'Certificate blurb'],
          ].map(([key, label]) => (
            <label key={key} className={labelClass}>
              {label}
              <input
                className={fieldClass}
                value={form[key] ?? ''}
                onChange={(event) => setForm({ ...form, [key]: event.target.value })}
              />
            </label>
          ))}
          <label className={labelClass}>
            Home FAQ (JSON array of question / answer)
            <textarea
              className={`${fieldClass} min-h-32 py-2 font-mono text-xs`}
              value={form.home_faq ?? ''}
              onChange={(event) => setForm({ ...form, home_faq: event.target.value })}
            />
          </label>
          <p className={sectionLabel}>General</p>
          {[
            ['siteName', 'Site name'],
            ['productName', 'Product name'],
            ['contactEmail', 'Contact email'],
            ['footerText', 'Footer text'],
            ['salesEmail', 'Sales notification email'],
            ['defaultAccessDays', 'Default access duration (days)'],
            ['enquiryAutoReply', 'Enquiry auto-reply text'],
            ['adminMayGrantAccess', 'ADMIN may grant access (true/false)'],
            ['adminCanViewEnquiries', 'ADMIN may view enquiries (true/false)'],
            ['adminCanViewStudentProgress', 'ADMIN may view student progress (true/false)'],
            ['inviteLinksEnabled', 'Invite links (true/false, off until SMTP)'],
            ['consentVersion', 'Consent text version'],
            ['feedbackRedBelow', 'Feedback report: red below this % understood'],
            ['feedbackAmberBelow', 'Feedback report: green above this % understood'],
          ].map(([key, label]) => (
            <label key={key} className={labelClass}>
              {label}
              <input
                className={fieldClass}
                value={form[key] ?? ''}
                onChange={(event) => setForm({ ...form, [key]: event.target.value })}
                required={['siteName', 'productName', 'contactEmail', 'footerText'].includes(key)}
              />
            </label>
          ))}
        </div>
        {error && (
          <p role="alert" className="mt-4 text-sm text-danger">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className={`${btnPrimary} mt-6`}>
          {busy ? 'Saving…' : 'Save settings'}
        </button>
      </form>
      {isSuperAdmin(user) && (
        <form onSubmit={saveQuiz} className="mt-10 max-w-xl">
          <AdminPageHeader title="Quiz defaults" description="Global quiz rules inherited by every course." />
          {quizQuery.error && (
            <p role="alert" className="mt-4 text-sm text-danger">
              {quizQuery.error.message}
            </p>
          )}
          {!quizForm && quizQuery.isLoading && (
            <div className="mt-6">
              <AdminFormSkeleton />
            </div>
          )}
          {quizForm && (
            <div className={`mt-6 grid gap-4 p-4 sm:p-5 ${panelClass}`}>
              <p className={sectionLabel}>Global rules</p>
              <QuizSettingsFields value={quizForm} onChange={setQuizForm} />
            </div>
          )}
          {quizError && (
            <p role="alert" className="mt-4 text-sm text-danger">
              {quizError}
            </p>
          )}
          {quizForm && (
            <button type="submit" disabled={quizBusy} className={`${btnPrimary} mt-6`}>
              {quizBusy ? 'Saving…' : 'Save quiz defaults'}
            </button>
          )}
        </form>
      )}
    </>
  )
}
