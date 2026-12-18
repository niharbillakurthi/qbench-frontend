import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, ApiError } from '../../../api/client'
import { isStudent, useAuth } from '../../../shared/auth/AuthContext'
import { ModuleRatingCard } from './FeedbackCards'
import { modulePath } from './ModuleSidebar'

function answersFromAttempt(attempt) {
  const map = {}
  for (const q of attempt?.questions ?? []) {
    map[String(q.id)] = [...(q.selectedOptionIds ?? [])]
  }
  return map
}

function payloadFromAnswers(answers) {
  const body = {}
  for (const [key, value] of Object.entries(answers)) {
    body[key] = value
  }
  return body
}

function formatCountdown(seconds) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

function ScoreRing({ percent, passed }) {
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0))
  return (
    <div
      className="mx-auto grid h-36 w-36 place-items-center rounded-full"
      style={{
        background: `conic-gradient(${passed ? '#16a34a' : '#0f1a8c'} ${clamped * 3.6}deg, #e8ecf4 0)`,
      }}
      role="img"
      aria-label={`Score ${clamped} percent`}
    >
      <div className="grid h-[7.5rem] w-[7.5rem] place-items-center rounded-full bg-card text-center">
        <span className="text-3xl font-bold text-navy">{Math.round(clamped)}%</span>
      </div>
    </div>
  )
}

export function ModuleQuiz({
  quizId,
  courseSlug,
  nextModulePath,
  onPassed,
  onSummary,
  title: titleOverride,
  moduleNumber,
  autoAdvanceSeconds = 0,
  onAutoAdvance,
}) {
  const { user } = useAuth()
  const [phase, setPhase] = useState('idle')
  const [summary, setSummary] = useState(null)
  const [attempt, setAttempt] = useState(null)
  const [result, setResult] = useState(null)
  const [answers, setAnswers] = useState({})
  const [index, setIndex] = useState(0)
  const [listView, setListView] = useState(false)
  const [remaining, setRemaining] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [advanceLeft, setAdvanceLeft] = useState(null)
  const saveTimer = useRef(null)
  const onSummaryRef = useRef(onSummary)
  const onPassedRef = useRef(onPassed)
  onSummaryRef.current = onSummary
  onPassedRef.current = onPassed

  const loadSummary = useCallback(async ({ keepResult = false } = {}) => {
    setLoading(true)
    if (!keepResult) setError('')
    try {
      const data = await api(`/student/quizzes/${quizId}`, {}, { redirectOnAuthFailure: false })
      setSummary(data)
      onSummaryRef.current?.(data)
      const pass =
        data?.settings && data.bestPercent != null && Number(data.bestPercent) >= Number(data.settings.passPercent)
      if (pass) onPassedRef.current?.({ moduleId: data.moduleId, quizId: data.quizId ?? quizId })
      if (data?.inProgressAttemptId) {
        const existing = await api(`/student/quiz/attempts/${data.inProgressAttemptId}`, {}, { redirectOnAuthFailure: false })
        setAttempt(existing)
        setAnswers(answersFromAttempt(existing))
        setPhase('taking')
        setIndex(0)
      } else if (!keepResult) {
        setPhase('idle')
        setAttempt(null)
        setResult(null)
      } else {
        setAttempt(null)
      }
      if (keepResult) setError('')
    } catch (exception) {
      if (exception instanceof ApiError && exception.status === 404) {
        setSummary(null)
      } else if (!keepResult) {
        setError(exception instanceof ApiError ? exception.message : 'Could not load quiz')
      }
    } finally {
      setLoading(false)
    }
  }, [quizId])

  useEffect(() => {
    loadSummary()
  }, [loadSummary])

  const questions = attempt?.questions ?? []
  const unanswered = useMemo(
    () => questions.filter((q) => !(answers[String(q.id)]?.length > 0)),
    [questions, answers]
  )

  const submitAttempt = useCallback(async () => {
    if (!attempt?.attemptId) return
    setBusy(true)
    setError('')
    try {
      const scored = await api(`/student/quiz/attempts/${attempt.attemptId}/submit`, { method: 'POST' })
      setResult(scored)
      setPhase('result')
      onSummaryRef.current?.(scored)
      if (scored.passed) onPassedRef.current?.({ moduleId: scored.moduleId, quizId: scored.quizId ?? quizId })
      const scoredNext =
        scored.nextModule?.path && courseSlug ? modulePath(courseSlug, scored.nextModule.path) : null
      const advancePath = nextModulePath || scoredNext
      const shouldAdvance =
        scored.passed && scored.advanceToNextOnPass !== false && advancePath && autoAdvanceSeconds > 0
      setAdvanceLeft(shouldAdvance ? autoAdvanceSeconds : null)
      await loadSummary({ keepResult: true })
    } catch (exception) {
      setError(exception instanceof ApiError ? exception.message : 'Submit failed')
    } finally {
      setBusy(false)
    }
  }, [attempt?.attemptId, loadSummary, nextModulePath, autoAdvanceSeconds, courseSlug])

  useEffect(() => {
    if (advanceLeft == null || phase !== 'result') return undefined
    if (advanceLeft <= 0) {
      onAutoAdvance?.()
      return undefined
    }
    const timer = window.setTimeout(() => setAdvanceLeft((n) => (n == null ? null : n - 1)), 1000)
    return () => window.clearTimeout(timer)
  }, [advanceLeft, phase, onAutoAdvance])

  useEffect(() => {
    if (!attempt?.expiresAt || phase !== 'taking') {
      setRemaining(null)
      return undefined
    }
    const tick = () => {
      const end = new Date(String(attempt.expiresAt).endsWith('Z') ? attempt.expiresAt : `${attempt.expiresAt}Z`)
      const secs = Math.max(0, Math.floor((end.getTime() - Date.now()) / 1000))
      setRemaining(secs)
      if (secs === 0) submitAttempt()
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [attempt?.expiresAt, attempt?.attemptId, phase, submitAttempt])

  const queueSave = (nextAnswers) => {
    if (!attempt?.attemptId) return
    clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(async () => {
      try {
        await api(`/student/quiz/attempts/${attempt.attemptId}/answers`, {
          method: 'PUT',
          body: JSON.stringify(payloadFromAnswers(nextAnswers)),
        })
      } catch {
        // autosave failures are non-blocking
      }
    }, 400)
  }

  const choose = (questionId, optionId, multi) => {
    const key = String(questionId)
    setAnswers((current) => {
      let selected = current[key] ?? []
      if (multi) {
        selected = selected.includes(optionId) ? selected.filter((id) => id !== optionId) : [...selected, optionId]
      } else {
        selected = [optionId]
      }
      const next = { ...current, [key]: selected }
      queueSave(next)
      return next
    })
  }

  const start = async () => {
    setBusy(true)
    setError('')
    try {
      const started = await api(`/student/quizzes/${quizId}/attempts`, { method: 'POST' })
      setAttempt(started)
      setAnswers(answersFromAttempt(started))
      setIndex(0)
      setPhase('taking')
    } catch (exception) {
      setError(exception instanceof ApiError ? exception.message : 'Could not start quiz')
    } finally {
      setBusy(false)
    }
  }

  if (loading && !summary) {
    return (
      <section className="mt-10 rounded-2xl border border-line bg-surface p-6" aria-busy="true">
        <div className="h-6 w-40 animate-pulse rounded-lg bg-soft" />
        <div className="mt-4 h-24 animate-pulse rounded-xl bg-soft" />
      </section>
    )
  }

  if (!summary && !error) return null

  const rules = summary?.settings
  const best = summary?.bestPercent != null ? Number(summary.bestPercent) : null
  const bestPassed = rules && best != null && best >= Number(rules.passPercent)
  const cooldown = summary?.cooldownRemainingSeconds ?? 0
  const resultNextPath =
    nextModulePath ||
    (result?.nextModule?.path && courseSlug ? modulePath(courseSlug, result.nextModule.path) : null)
  const canOfferNext =
    Boolean(result?.passed) && result?.advanceToNextOnPass !== false && Boolean(resultNextPath)

  return (
    <section className="mt-10 rounded-2xl border border-line bg-surface p-5 sm:p-8" aria-label="Quiz">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-navy sm:text-2xl">{titleOverride ?? summary?.title ?? 'Quiz'}</h2>
          <p className="mt-1 text-sm text-mute">
            {rules?.questionCount ?? '—'} questions · pass {rules?.passPercent ?? '—'}%
            {rules?.timeLimitMinutes ? ` · ${rules.timeLimitMinutes} min limit` : ''}
          </p>
        </div>
        {best != null && (
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${bestPassed ? 'bg-success/15 text-success' : 'bg-soft text-navy'}`}>
            Best {Math.round(best)}%{bestPassed ? ' · Passed' : ''}
          </span>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-4 text-sm text-danger">
          {error}
        </p>
      )}

      {phase === 'idle' && summary && (
        <div className="mt-6 grid gap-4">
          <ul className="grid gap-2 text-sm text-mute">
            <li>Attempts used: {summary.attemptsUsed}{rules?.maxAttempts != null ? ` / ${rules.maxAttempts}` : ''}</li>
            {rules?.requireModuleCompletion && !summary.moduleComplete && (
              <li>Finish reading this module before you start.</li>
            )}
            {cooldown > 0 && <li>Cooldown: {formatCountdown(cooldown)} remaining</li>}
          </ul>
          <button
            type="button"
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-navy px-4 py-3 text-base font-semibold text-white disabled:opacity-50 sm:w-auto"
            disabled={!summary.canStart || busy}
            onClick={start}
          >
            {summary.inProgressAttemptId ? 'Resume attempt' : 'Start quiz'}
          </button>
          {!summary.canStart && summary.canStartReason && (
            <p className="text-sm text-mute">{summary.canStartReason}</p>
          )}
        </div>
      )}

      {phase === 'taking' && attempt && (
        <div className="mt-6 grid gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <p className="font-semibold text-navy">
              Question {index + 1} of {questions.length}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {remaining != null && (
                <span className="rounded-lg bg-card px-2 py-1 font-mono text-navy">{formatCountdown(remaining)}</span>
              )}
              <button type="button" className="rounded-lg border border-line bg-card px-3 py-2 font-semibold text-navy" onClick={() => setListView((v) => !v)}>
                {listView ? 'One question' : 'List view'}
              </button>
            </div>
          </div>

          {listView ? (
            <ul className="grid gap-4">
              {questions.map((q, qi) => (
                <li key={q.id} className="rounded-xl border border-line bg-card p-4">
                  <QuestionCard
                    question={q}
                    selected={answers[String(q.id)] ?? []}
                    onChoose={(optionId, multi) => choose(q.id, optionId, multi)}
                    labelPrefix={`${qi + 1}. `}
                  />
                </li>
              ))}
            </ul>
          ) : (
            questions[index] && (
              <QuestionCard
                question={questions[index]}
                selected={answers[String(questions[index].id)] ?? []}
                onChoose={(optionId, multi) => choose(questions[index].id, optionId, questions[index].type === 'MULTIPLE')}
              />
            )
          )}

          {!listView && (
            <nav className="flex flex-wrap gap-2">
              <button type="button" className="min-h-11 flex-1 rounded-xl border border-line bg-card px-4 font-semibold text-navy disabled:opacity-40 sm:flex-none" disabled={index === 0} onClick={() => setIndex((i) => i - 1)}>
                Previous
              </button>
              {index < questions.length - 1 ? (
                <button type="button" className="min-h-11 flex-1 rounded-xl bg-navy px-4 font-semibold text-white sm:flex-none" onClick={() => setIndex((i) => i + 1)}>
                  Next
                </button>
              ) : (
                <button type="button" className="min-h-11 flex-1 rounded-xl bg-navy px-4 font-semibold text-white sm:flex-none" onClick={() => setPhase('review')}>
                  Review & submit
                </button>
              )}
            </nav>
          )}

          {listView && (
            <button type="button" className="min-h-11 rounded-xl bg-navy px-4 font-semibold text-white" onClick={() => setPhase('review')}>
              Review & submit
            </button>
          )}
        </div>
      )}

      {phase === 'review' && (
        <div className="mt-6 grid gap-4">
          <p className="text-sm text-mute">Check unanswered questions before you submit.</p>
          <ol className="grid gap-2 text-sm">
            {questions.map((q, qi) => {
              const done = (answers[String(q.id)] ?? []).length > 0
              return (
                <li key={q.id} className={`rounded-lg border px-3 py-2 ${done ? 'border-line bg-card' : 'border-danger/40 bg-danger/5'}`}>
                  <button type="button" className="w-full text-left" onClick={() => { setIndex(qi); setListView(false); setPhase('taking') }}>
                    <span className="font-semibold text-navy">{qi + 1}. </span>
                    <span className="text-navy">{q.text}</span>
                    {!done && <span className="ml-2 text-danger">Unanswered</span>}
                  </button>
                </li>
              )
            })}
          </ol>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnSecondary()} onClick={() => setPhase('taking')}>
              Back
            </button>
            <button type="button" className="min-h-11 rounded-xl bg-navy px-4 font-semibold text-white disabled:opacity-50" disabled={busy} onClick={submitAttempt}>
              Submit quiz
            </button>
          </div>
          {unanswered.length > 0 && (
            <p className="text-sm text-danger">{unanswered.length} question(s) still unanswered.</p>
          )}
        </div>
      )}

      {phase === 'result' && result && (
        <div className="mt-6 grid gap-6 text-center">
          <ScoreRing percent={result.percent} passed={result.passed} />
          <p className="text-lg font-bold text-navy">{result.passed ? 'Passed' : 'Not yet — try again'}</p>
          <p className="text-mute">
            {result.score} / {result.total} correct
          </p>
          {result.showAnswers && (result.answers ?? []).length > 0 && (
            <ul className="grid gap-3 text-left text-sm">
              {result.answers.map((row) => (
                <li key={row.questionId} className={`rounded-xl border p-4 ${row.correct ? 'border-success/30 bg-success/5' : 'border-line bg-card'}`}>
                  <p className="font-semibold text-navy">{row.text}</p>
                  {row.explanation && <p className="mt-2 text-mute">{row.explanation}</p>}
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              type="button"
              className="min-h-11 rounded-xl border border-line bg-card px-4 font-semibold text-navy"
              onClick={() => {
                setAdvanceLeft(null)
                loadSummary()
              }}
            >
              {result.passed ? 'Done' : 'Try again'}
            </button>
            {canOfferNext && (
              <Link
                to={resultNextPath}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-navy px-4 font-semibold text-white no-underline"
                onClick={() => setAdvanceLeft(null)}
              >
                Next module
                {advanceLeft != null ? ` (${advanceLeft}s)` : ''}
              </Link>
            )}
          </div>
          {canOfferNext && advanceLeft != null && (
            <p className="text-sm text-mute">
              Opening the next module in {advanceLeft}s ·{' '}
              <button type="button" className="font-semibold text-navy underline" onClick={() => setAdvanceLeft(null)}>
                Cancel
              </button>
            </p>
          )}
          {isStudent(user) && result.moduleId != null && (
            <div className="text-left">
              <ModuleRatingCard topModuleId={result.moduleId} moduleNumber={moduleNumber} />
            </div>
          )}
        </div>
      )}
    </section>
  )
}

function btnSecondary() {
  return 'inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-card px-4 font-semibold text-navy'
}

function QuestionCard({ question, selected, onChoose, labelPrefix = '' }) {
  const multi = question.type === 'MULTIPLE'
  return (
    <div>
      <p className="text-base font-semibold text-navy sm:text-lg">
        {labelPrefix}
        {question.text}
      </p>
      {question.imageUrl && <img src={question.imageUrl} alt="" className="mt-4 max-h-48 rounded-xl object-contain" />}
      <ul className="mt-4 grid gap-2">
        {question.options.map((opt) => {
          const active = selected.includes(opt.id)
          return (
            <li key={opt.id}>
              <button
                type="button"
                className={`flex min-h-11 w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-base transition ${
                  active ? 'border-navy bg-navy/5 ring-1 ring-navy/20' : 'border-line bg-card hover:bg-soft'
                }`}
                onClick={() => onChoose(opt.id, multi)}
              >
                <span aria-hidden="true" className="text-mute">
                  {multi ? (active ? '☑' : '☐') : active ? '●' : '○'}
                </span>
                <span className="text-navy">{opt.label}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}