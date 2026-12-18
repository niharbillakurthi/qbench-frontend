import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { api } from '../../../api/client'
import { reasonLabel } from '../../../data/feedbackReasons'
import { btnSecondary, fieldClass, panelClass, sectionLabel } from './admin.css'
import { tryServerCsv } from '../../../api/reportDownload'

const BAR = { RED: 'bg-danger', AMBER: 'bg-warning', GREEN: 'bg-success' }
const STATUS_TEXT = { RED: 'Needs attention', AMBER: 'Watch', GREEN: 'Good' }

const isoDay = (offsetDays = 0) => new Date(Date.now() + offsetDays * 86_400_000).toISOString().slice(0, 10)
const stamp = (value) => String(value ?? '').replace('T', ' ').slice(0, 16)
const seconds = (total) => (total == null ? '—' : `${Math.floor(total / 60)}m ${String(total % 60).padStart(2, '0')}s`)
const label = (row) => [row.number, row.title].filter(Boolean).join(' · ')

export function FeedbackReportTab({ courseId }) {
  const [from, setFrom] = useState(() => isoDay(-29))
  const [to, setTo] = useState(() => isoDay())
  const [open, setOpen] = useState(null)
  const [exportError, setExportError] = useState('')
  const range = `from=${from}&to=${to}`

  const report = useQuery({
    queryKey: ['admin-feedback', courseId, from, to],
    queryFn: () => api(`/admin/reports/feedback/courses/${courseId}?${range}`),
    enabled: Boolean(courseId && from && to),
  })
  const data = report.data
  const thresholds = data?.thresholds

  const exportCsv = async () => {
    setExportError('')
    const ok = await tryServerCsv(`/admin/reports/feedback/courses/${courseId}/export?${range}`, `course-${courseId}-feedback.csv`)
    if (!ok) setExportError('Export failed. Try again.')
  }

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        <label className="grid gap-1 text-sm text-mute">
          From
          <input type="date" className={fieldClass} value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="grid gap-1 text-sm text-mute">
          To
          <input type="date" className={fieldClass} value={to} min={from} onChange={(e) => setTo(e.target.value)} />
        </label>
        <button type="button" className={btnSecondary} onClick={exportCsv}>
          Export CSV
        </button>
      </div>
      {exportError && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {exportError}
        </p>
      )}
      {report.isLoading && <p className="mt-6 text-sm text-mute">Loading feedback…</p>}
      {report.error && (
        <p role="alert" className="mt-6 text-danger">
          {report.error.message}
        </p>
      )}
      {data && (
        <>
          <SummaryCards summary={data.summary} />
          <section className={`mt-6 ${panelClass} p-4`} aria-labelledby="feedback-lessons">
            <h2 id="feedback-lessons" className="font-semibold text-navy">
              Lessons, lowest understood first
            </h2>
            <p className="mt-1 text-xs text-mute">
              Red below {thresholds.red}% · amber {thresholds.red}–{thresholds.amber}% · green above {thresholds.amber}%.
              Lessons with fewer than {data.minVotes} votes are not scored.
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[42rem] text-left text-sm">
                <thead className="border-b border-line text-xs uppercase tracking-wide text-mute">
                  <tr>
                    <th className="py-2 pr-3">Lesson</th>
                    <th className="py-2 pr-3">Understood</th>
                    <th className="py-2 pr-3">Votes</th>
                    <th className="py-2 pr-3">Module quiz avg</th>
                    <th className="py-2">Reading (avg / expected)</th>
                  </tr>
                </thead>
                <tbody>
                  {data.lessons.map((row) => (
                    <tr key={row.moduleId} className="border-b border-line/70 last:border-0">
                      <td className="py-2 pr-3">
                        <button
                          type="button"
                          className="min-h-11 text-left font-medium text-navy underline-offset-2 hover:underline"
                          onClick={() => setOpen(row.moduleId)}
                        >
                          {label(row)}
                        </button>
                      </td>
                      <td className="py-2 pr-3">
                        <Understood row={row} />
                      </td>
                      <td className="py-2 pr-3 text-mute">{row.votes}</td>
                      <td className="py-2 pr-3 text-mute">{row.quizAverage != null ? `${row.quizAverage}%` : '—'}</td>
                      <td className="py-2 text-mute">
                        {seconds(row.averageReadingSeconds)} / {seconds(row.expectedReadingSeconds)}
                      </td>
                    </tr>
                  ))}
                  {data.lessons.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-4 text-mute">
                        No published lessons yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
          <section className={`mt-6 ${panelClass} p-4`} aria-labelledby="feedback-modules">
            <h2 id="feedback-modules" className="font-semibold text-navy">
              Module ratings
            </h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[36rem] text-left text-sm">
                <thead className="border-b border-line text-xs uppercase tracking-wide text-mute">
                  <tr>
                    <th className="py-2 pr-3">Module</th>
                    <th className="py-2 pr-3">Average</th>
                    <th className="py-2 pr-3">Ratings</th>
                    <th className="py-2">Latest comments</th>
                  </tr>
                </thead>
                <tbody>
                  {data.modules.map((row) => (
                    <tr key={row.moduleId} className="border-b border-line/70 align-top last:border-0">
                      <td className="py-2 pr-3 font-medium text-navy">{label(row)}</td>
                      <td className="py-2 pr-3 text-mute">
                        {row.averageStars != null ? (
                          <>
                            <span aria-hidden="true" className="text-warning">
                              ★
                            </span>{' '}
                            {row.averageStars} <span className="sr-only">out of 5 stars</span>
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-2 pr-3 text-mute">{row.ratings}</td>
                      <td className="py-2 text-mute">
                        {row.latestComments.length === 0 && '—'}
                        <ul className="grid gap-1">
                          {row.latestComments.map((c, i) => (
                            <li key={i}>
                              <span className="text-warning" aria-hidden="true">
                                {'★'.repeat(c.stars)}
                              </span>
                              <span className="sr-only">{c.stars} stars.</span> “{c.comment}” · {c.studentName}
                            </li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  ))}
                  {data.modules.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-4 text-mute">
                        No published modules yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
      {open != null && <LessonDrawer courseId={courseId} moduleId={open} range={range} onClose={() => setOpen(null)} />}
    </div>
  )
}

function SummaryCards({ summary }) {
  const cards = [
    {
      label: 'Understood',
      value: summary.overallUnderstoodPercent != null ? `${summary.overallUnderstoodPercent}%` : '—',
      hint: '👍 of all lesson votes',
    },
    {
      label: 'Total responses',
      value: summary.totalResponses,
      hint: `${summary.lessonVotes} lesson votes · ${summary.moduleRatings} module ratings`,
    },
    {
      label: 'Average module rating',
      value: summary.averageModuleRating != null ? `${summary.averageModuleRating} / 5` : '—',
      hint: 'stars across all modules',
    },
    { label: 'Lessons needing attention', value: summary.lessonsNeedingAttention, hint: 'red or amber' },
  ]
  return (
    <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => (
        <div key={card.label} className="rounded-xl border border-line bg-soft/40 px-3 py-3">
          <p className="text-xs text-mute">{card.label}</p>
          <p className="mt-1 text-2xl font-bold text-navy">{card.value}</p>
          <p className="mt-1 text-xs text-mute">{card.hint}</p>
        </div>
      ))}
    </div>
  )
}

function Understood({ row }) {
  if (row.percent == null) return <span className="text-mute">Not enough votes</span>
  return (
    <div className="flex min-w-[10rem] items-center gap-2">
      <div className="h-2.5 w-28 overflow-hidden rounded-full bg-soft" aria-hidden="true">
        <div className={`h-full ${BAR[row.status]}`} style={{ width: `${row.percent}%` }} />
      </div>
      <span className="font-semibold text-navy">{row.percent}%</span>
      <span className="text-xs text-mute">{STATUS_TEXT[row.status]}</span>
    </div>
  )
}

function LessonDrawer({ courseId, moduleId, range, onClose }) {
  const closeRef = useRef(null)
  const detail = useQuery({
    queryKey: ['admin-feedback-lesson', courseId, moduleId, range],
    queryFn: () => api(`/admin/reports/feedback/courses/${courseId}/lessons/${moduleId}?${range}`),
  })
  const d = detail.data

  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (event) => event.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby="feedback-drawer-title">
      <button type="button" className="absolute inset-0 bg-ink/45" aria-label="Close lesson feedback" onClick={onClose} />
      <div className="absolute inset-y-0 right-0 flex w-full max-w-xl flex-col overflow-y-auto bg-card p-5 shadow-panel sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <h2 id="feedback-drawer-title" className="text-lg font-bold text-navy">
            {d ? label(d) : 'Lesson feedback'}
          </h2>
          <button ref={closeRef} type="button" className={btnSecondary} onClick={onClose}>
            Close
          </button>
        </div>
        {detail.isLoading && <p className="mt-4 text-sm text-mute">Loading…</p>}
        {detail.error && (
          <p role="alert" className="mt-4 text-danger">
            {detail.error.message}
          </p>
        )}
        {d && (
          <div className="mt-4 grid gap-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Understood row={d} />
              <span className="text-sm text-mute">{d.votes} votes in this period</span>
              <Link
                to={`/admin/courses/${courseId}/modules?module=${moduleId}`}
                className="text-sm font-semibold text-navy no-underline hover:underline"
              >
                Edit lesson →
              </Link>
            </div>
            <section aria-labelledby="drawer-trend">
              <p id="drawer-trend" className={sectionLabel}>
                % understood by week
              </p>
              <WeeklyLine points={d.weekly} />
            </section>
            <section aria-labelledby="drawer-reasons">
              <p id="drawer-reasons" className={sectionLabel}>
                Why students said “not really” ({d.notUnderstood})
              </p>
              {d.notUnderstood === 0 ? (
                <p className="mt-2 text-sm text-mute">No 👎 votes in this period.</p>
              ) : (
                <ul className="mt-2 grid gap-2">
                  {d.reasons.map((r) => (
                    <li key={r.reason} className="text-sm">
                      <div className="flex justify-between">
                        <span className="text-navy">{reasonLabel(r.reason)}</span>
                        <span className="text-mute">
                          {r.percent}% · {r.count}
                        </span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-soft" aria-hidden="true">
                        <div className="h-full bg-navy/70" style={{ width: `${r.percent}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section aria-labelledby="drawer-comments">
              <p id="drawer-comments" className={sectionLabel}>
                Comments, newest first
              </p>
              {d.comments.length === 0 && <p className="mt-2 text-sm text-mute">No comments yet.</p>}
              <ul className="mt-2 grid gap-3">
                {d.comments.map((c, i) => (
                  <li key={i} className="rounded-xl border border-line bg-soft/40 p-3 text-sm">
                    <p className="text-ink">{c.comment}</p>
                    <p className="mt-1 text-xs text-mute">
                      {c.studentName} · {c.understood ? '👍 Understood' : `👎 ${c.reasons.map(reasonLabel).join(', ') || 'Not really'}`} ·{' '}
                      {stamp(c.updatedAt)}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}
      </div>
    </div>
  )
}

function WeeklyLine({ points }) {
  if (points.length === 0) return <p className="mt-2 text-sm text-mute">No votes in this period.</p>
  const W = 300
  const H = 100
  const x = (i) => (points.length === 1 ? W / 2 : 8 + (i * (W - 16)) / (points.length - 1))
  const y = (pct) => H - 6 - (Number(pct) / 100) * (H - 12)
  const summary = points.map((p) => `week of ${p.weekStart}: ${p.percent}% from ${p.votes} votes`).join('; ')
  return (
    <div className="mt-2">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-28 w-full" role="img" aria-label={`Understood over time. ${summary}`}>
        {[0, 50, 100].map((g) => (
          <line key={g} x1="0" x2={W} y1={y(g)} y2={y(g)} className="stroke-line" strokeDasharray="3 3" />
        ))}
        <polyline
          fill="none"
          className="stroke-navy"
          strokeWidth="2"
          points={points.map((p, i) => `${x(i)},${y(p.percent)}`).join(' ')}
        />
        {points.map((p, i) => (
          <circle key={p.weekStart} cx={x(i)} cy={y(p.percent)} r="3.5" className="fill-navy">
            <title>{`Week of ${p.weekStart}: ${p.percent}% (${p.votes} votes)`}</title>
          </circle>
        ))}
      </svg>
      <p className="flex justify-between text-xs text-mute">
        <span>{points[0].weekStart}</span>
        <span>{points[points.length - 1].weekStart}</span>
      </p>
    </div>
  )
}
