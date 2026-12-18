import { useId, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from '../../../api/client'
import { useAuth } from '../../../shared/auth/AuthContext'
import { FEEDBACK_REASONS as REASONS } from '../../../data/feedbackReasons'

// Feedback is optional: a failed load or save only hides or annotates the card, it never blocks the lesson.

const MAX_COMMENT = 500
const quiet = { redirectOnAuthFailure: false }

const buttonBase =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition disabled:opacity-50'
const buttonPlain = `${buttonBase} border-line bg-card text-navy hover:bg-soft`
const buttonPrimary = `${buttonBase} border-navy bg-navy text-white hover:bg-navy-deep`
const linkButton = 'min-h-11 text-sm font-semibold text-navy underline underline-offset-2'

function useOwnAnswer(url, key) {
  const { user } = useAuth()
  const client = useQueryClient()
  const queryKey = [...key, user?.id]
  const query = useQuery({ queryKey, queryFn: () => api(url, {}, quiet), retry: false })
  const save = useMutation({
    mutationFn: (body) => api(url, { method: 'PUT', body: JSON.stringify(body) }, quiet),
    onSuccess: (data) => client.setQueryData(queryKey, data),
  })
  return { saved: query.data?.submitted ? query.data : null, hidden: query.isLoading || query.isError, save }
}

function messageOf(exception) {
  return exception instanceof ApiError ? exception.message : 'Could not save your feedback. Try again later.'
}

function Card({ id, title, children }) {
  return (
    <section aria-labelledby={id} className="mt-10 max-w-xl rounded-2xl border border-line bg-soft/40 p-5 sm:p-6">
      <h2 id={id} className="text-base font-semibold text-navy sm:text-lg">
        {title}
      </h2>
      <div aria-live="polite" className="mt-3">
        {children}
      </div>
    </section>
  )
}

function CommentField({ value, onChange }) {
  const id = useId()
  return (
    <div className="mt-4 grid gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-navy">
        Anything else? <span className="font-normal text-mute">(optional)</span>
      </label>
      <textarea
        id={id}
        value={value}
        maxLength={MAX_COMMENT}
        rows={3}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-line bg-white px-3 py-2 text-base text-ink outline-none focus:border-navy"
      />
      <p className="text-xs text-mute">
        {value.length}/{MAX_COMMENT} · plain text, no links
      </p>
    </div>
  )
}

function ErrorLine({ text }) {
  return text ? (
    <p role="alert" className="mt-3 text-sm text-danger">
      {text}
    </p>
  ) : null
}

export function LessonFeedbackCard({ moduleId, hasVideo, onRewatch, onReread }) {
  const { saved, hidden, save } = useOwnAnswer(`/student/lessons/${moduleId}/feedback`, ['lesson-feedback', moduleId])
  const [mode, setMode] = useState(null)
  const [reasons, setReasons] = useState([])
  const [comment, setComment] = useState('')
  const [error, setError] = useState('')
  if (hidden) return null
  const view = mode ?? (saved ? 'summary' : 'choose')
  const sendWith = (understood) => async () => {
    setError('')
    try {
      await save.mutateAsync({
        understood,
        reasons: understood ? [] : reasons,
        comment: understood ? null : comment.trim() || null,
      })
      setMode(null)
    } catch (exception) {
      setError(messageOf(exception))
    }
  }
  const openForm = () => {
    const prior = saved && !saved.understood ? saved : null
    setReasons(prior?.reasons ?? [])
    setComment(prior?.comment ?? '')
    setError('')
    setMode('form')
  }
  const toggle = (reason) =>
    setReasons((current) => (current.includes(reason) ? current.filter((r) => r !== reason) : [...current, reason]))
  const chosen = REASONS.filter(([code]) => saved?.reasons?.includes(code)).map(([, label]) => label)

  return (
    <Card id={`lesson-feedback-${moduleId}`} title="Did you understand this lesson?">
      {view === 'choose' && (
        <div className="flex flex-wrap gap-3">
          <button type="button" className={buttonPlain} disabled={save.isPending} onClick={sendWith(true)}>
            <span aria-hidden="true">👍</span> Yes
          </button>
          <button type="button" className={buttonPlain} disabled={save.isPending} onClick={openForm}>
            <span aria-hidden="true">👎</span> Not really
          </button>
        </div>
      )}
      {view === 'form' && (
        <div>
          <fieldset>
            <legend className="text-sm font-medium text-navy">What got in the way? Pick any that fit.</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {REASONS.map(([code, label]) => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={reasons.includes(code)}
                  onClick={() => toggle(code)}
                  className={`min-h-11 rounded-full border px-4 text-sm font-semibold transition ${
                    reasons.includes(code)
                      ? 'border-navy bg-navy text-white'
                      : 'border-line bg-card text-navy hover:bg-soft'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
          <CommentField value={comment} onChange={setComment} />
          <ErrorLine text={error} />
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" className={buttonPrimary} disabled={save.isPending} onClick={sendWith(false)}>
              {save.isPending ? 'Sending…' : 'Send'}
            </button>
            <button type="button" className={buttonPlain} onClick={() => setMode(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {view === 'summary' && saved && (
        <div>
          {saved.understood ? (
            <p className="text-sm text-ink">
              <span aria-hidden="true">👍</span> Thanks! You said this lesson made sense.
            </p>
          ) : (
            <>
              <p className="text-sm text-ink">
                <span aria-hidden="true">👎</span> Thanks for telling us
                {chosen.length > 0 ? `: ${chosen.join(', ')}` : ''}.
              </p>
              <p className="mt-3 text-sm font-medium text-navy">Want to re-watch the video or read the notes again?</p>
              <div className="mt-2 flex flex-wrap gap-3">
                {hasVideo && (
                  <button type="button" className={buttonPlain} onClick={onRewatch}>
                    Re-watch the video
                  </button>
                )}
                <button type="button" className={buttonPlain} onClick={onReread}>
                  Read the notes again
                </button>
              </div>
            </>
          )}
          <ErrorLine text={error} />
          <button type="button" className={`${linkButton} mt-2`} onClick={() => setMode('choose')}>
            Change
          </button>
        </div>
      )}
    </Card>
  )
}

function Stars({ value }) {
  return (
    <span aria-hidden="true" className="text-warning">
      {'★'.repeat(value)}
      <span className="text-line">{'★'.repeat(5 - value)}</span>
    </span>
  )
}

function StarPicker({ value, onChange, label }) {
  const name = useId()
  const [hover, setHover] = useState(0)
  const shown = hover || value
  return (
    <fieldset>
      <legend className="sr-only">{label}</legend>
      <div className="flex gap-1" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className="cursor-pointer" onMouseEnter={() => setHover(n)}>
            <input
              type="radio"
              name={name}
              value={n}
              checked={value === n}
              onChange={() => onChange(n)}
              className="peer sr-only"
            />
            <span className="sr-only">
              {n} {n === 1 ? 'star' : 'stars'} out of 5
            </span>
            <span
              aria-hidden="true"
              className={`grid h-11 w-11 place-items-center rounded-lg text-3xl peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-signal ${
                n <= shown ? 'text-warning' : 'text-line'
              }`}
            >
              ★
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function ModuleRatingCard({ topModuleId, moduleNumber }) {
  const label = moduleNumber ? `Module ${moduleNumber}` : 'this module'
  const { saved, hidden, save } = useOwnAnswer(`/student/modules/${topModuleId}/rating`, ['module-rating', topModuleId])
  const [editing, setEditing] = useState(false)
  const [stars, setStars] = useState(0)
  const [comment, setComment] = useState('')
  const [error, setError] = useState('')
  if (hidden) return null
  const showForm = editing || !saved
  const open = () => {
    setStars(saved?.stars ?? 0)
    setComment(saved?.comment ?? '')
    setError('')
    setEditing(true)
  }
  const send = async () => {
    if (stars < 1) {
      setError('Choose 1 to 5 stars first.')
      return
    }
    setError('')
    try {
      await save.mutateAsync({ stars, comment: comment.trim() || null })
      setEditing(false)
    } catch (exception) {
      setError(messageOf(exception))
    }
  }

  return (
    <Card id={`module-rating-${topModuleId}`} title={`How was ${label}?`}>
      {showForm ? (
        <div>
          <StarPicker value={stars} onChange={setStars} label={`Your rating for ${label}`} />
          <CommentField value={comment} onChange={setComment} />
          <ErrorLine text={error} />
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" className={buttonPrimary} disabled={save.isPending} onClick={send}>
              {save.isPending ? 'Sending…' : saved ? 'Update rating' : 'Send rating'}
            </button>
            {saved && (
              <button type="button" className={buttonPlain} onClick={() => setEditing(false)}>
                Cancel
              </button>
            )}
          </div>
        </div>
      ) : (
        <div>
          <p className="text-sm text-ink">
            Thanks! You rated {label} <Stars value={saved.stars} />
            <span className="sr-only">{saved.stars} out of 5 stars</span>
          </p>
          {saved.comment && <p className="mt-2 text-sm text-mute">“{saved.comment}”</p>}
          <button type="button" className={`${linkButton} mt-2`} onClick={open}>
            Change
          </button>
        </div>
      )}
    </Card>
  )
}
