import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { api } from '../../api/client'
import { Tabs } from '../../shared/components/Tabs'
import { AdminPageHeader } from './components/AdminUi'
import { FeedbackReportTab } from './components/FeedbackReportTab'
import { downloadCsv, tryServerCsv } from '../../api/reportDownload'
import { btnSecondary, fieldClass, panelClass } from './components/admin.css'

const REPORT_TABS = [
  { id: 'progress', label: 'Progress' },
  { id: 'feedback', label: 'Feedback' },
]

export function ReportsPage() {
  const firstCourse = useRef(true)
  const [params, setParams] = useSearchParams()
  const [courseId, setCourseId] = useState('')
  const [lessonFilter, setLessonFilter] = useState('')
  const tab = params.get('tab') === 'feedback' ? 'feedback' : 'progress'
  const setTab = (id) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.set('tab', id)
        return next
      },
      { replace: true },
    )

  const courses = useQuery({
    queryKey: ['admin-courses', 'reports'],
    queryFn: () => api('/admin/courses'),
  })

  const courseList = courses.data ?? []

  useEffect(() => {
    if (!courseList.length || !firstCourse.current) return
    firstCourse.current = false
    const wanted = courseList.find((course) => String(course.id) === params.get('course'))
    setCourseId(String((wanted ?? courseList[0]).id))
  }, [courseList, params])

  const overview = useQuery({
    queryKey: ['admin-report-overview', courseId],
    queryFn: () => api(`/admin/reports/courses/${courseId}/overview`),
    enabled: Boolean(courseId),
  })

  const lessons = useQuery({
    queryKey: ['admin-report-lessons', courseId],
    queryFn: () => api(`/admin/reports/courses/${courseId}/lessons`),
    enabled: Boolean(courseId),
  })

  const quizzes = useQuery({
    queryKey: ['admin-report-quizzes', courseId],
    queryFn: () => api(`/admin/reports/courses/${courseId}/quizzes`),
    enabled: Boolean(courseId),
  })

  const lessonRows = useMemo(() => {
    const q = lessonFilter.trim().toLowerCase()
    return (lessons.data ?? []).filter((row) => !q || String(row.title).toLowerCase().includes(q))
  }, [lessons.data, lessonFilter])

  const exportLessons = async () => {
    const path = `/admin/reports/courses/${courseId}/lessons`
    const ok = await tryServerCsv(path, `course-${courseId}-lessons.csv`)
    if (!ok) downloadCsv(`course-${courseId}-lessons.csv`, lessons.data ?? [])
  }

  const exportQuizzes = async () => {
    const path = `/admin/reports/courses/${courseId}/quizzes`
    const ok = await tryServerCsv(path, `course-${courseId}-quizzes.csv`)
    if (!ok) {
      const flat = (quizzes.data ?? []).map((row) => ({
        quizId: row.quizId,
        title: row.title,
        kind: row.kind,
        attempts: row.summary?.attempts,
        passRate: row.summary?.passRate,
      }))
      downloadCsv(`course-${courseId}-quizzes.csv`, flat)
    }
  }

  const courseTitle = courseList.find((course) => String(course.id) === String(courseId))?.title

  return (
    <div>
      <AdminPageHeader
        title="Reports"
        description="Course-wide progress, lesson drop-off, and quiz outcomes."
      />
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <label className="flex min-w-[12rem] flex-1 items-center gap-2 text-sm sm:max-w-md">
          <span className="shrink-0 text-mute">Course</span>
          <select className={fieldClass} value={courseId} onChange={(event) => setCourseId(event.target.value)}>
            {courseList.map((course) => (
              <option key={course.id} value={course.id}>
                {course.title}
              </option>
            ))}
          </select>
        </label>
      </div>

      {courseId && (
        <Tabs tabs={REPORT_TABS} value={tab} onChange={setTab} label="Report type">
          {tab === 'progress' ? (
        <>
          <OverviewCards title={courseTitle} data={overview.data} loading={overview.isLoading} error={overview.error} />

          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <section className={`${panelClass} p-4`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold text-navy">Lessons</h2>
                <button type="button" className={btnSecondary} onClick={exportLessons}>
                  Export CSV
                </button>
              </div>
              <input
                className={`${fieldClass} mt-3`}
                placeholder="Filter by title…"
                value={lessonFilter}
                onChange={(event) => setLessonFilter(event.target.value)}
              />
              {lessons.isLoading && <p className="mt-3 text-sm text-mute">Loading…</p>}
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[32rem] text-left text-sm">
                  <thead className="border-b border-line text-xs uppercase tracking-wide text-mute">
                    <tr>
                      <th className="py-2 pr-3">Lesson</th>
                      <th className="py-2 pr-3">Opened</th>
                      <th className="py-2 pr-3">Completed</th>
                      <th className="py-2 pr-3">Rate</th>
                      <th className="py-2 pr-3">Reading</th>
                      <th className="py-2 pr-3">Video</th>
                      <th className="py-2">Drop-off</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lessonRows.map((row) => (
                      <tr key={row.moduleId} className="border-b border-line/70 last:border-0">
                        <td className="py-2 pr-3 font-medium text-navy">{row.title}</td>
                        <td className="py-2 pr-3 text-mute">{row.opened}</td>
                        <td className="py-2 pr-3 text-mute">{row.completed}</td>
                        <td className="py-2 pr-3 text-mute">{row.completionRate != null ? `${row.completionRate}%` : '—'}</td>
                        <td className="py-2 pr-3 text-mute">
                          {formatSeconds(row.averageReadingSeconds)} / {formatSeconds(row.expectedReadingSeconds)}
                        </td>
                        <td className="py-2 pr-3 text-mute">
                          {row.averageVideoPercent != null ? `${row.averageVideoPercent}%` : '—'}
                        </td>
                        <td className="py-2 text-mute">{row.dropOff}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className={`${panelClass} p-4`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold text-navy">Quizzes</h2>
                <button type="button" className={btnSecondary} onClick={exportQuizzes}>
                  Export CSV
                </button>
              </div>
              {quizzes.isLoading && <p className="mt-3 text-sm text-mute">Loading…</p>}
              <ul className="mt-3 divide-y divide-line">
                {(quizzes.data ?? []).map((row) => (
                  <li key={row.quizId} className="py-3">
                    <p className="font-medium text-navy">{row.title}</p>
                    <p className="text-xs text-mute">{row.kind}</p>
                    {row.summary && typeof row.summary === 'object' && (
                      <p className="mt-1 text-sm text-mute">
                        Attempts {row.summary.attempts ?? '—'} · Pass rate{' '}
                        {row.summary.passRate != null ? `${row.summary.passRate}%` : '—'} · Avg score{' '}
                        {row.summary.averagePercent != null ? `${row.summary.averagePercent}%` : '—'}
                      </p>
                    )}
                    {(row.hardestQuestions ?? []).length > 0 && (
                      <ul className="mt-2 space-y-1 text-xs text-mute">
                        {row.hardestQuestions.slice(0, 3).map((q) => (
                          <li key={q.questionId}>
                            <a
                              className="text-navy underline-offset-2 hover:underline"
                              href={`/admin/quizzes?quizId=${row.quizId}&questionId=${q.questionId}`}
                            >
                              {q.percentCorrect}% correct — {String(q.text ?? '').slice(0, 80)}
                            </a>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
          ) : (
            <FeedbackReportTab courseId={courseId} />
          )}
        </Tabs>
      )}
    </div>
  )
}

function formatSeconds(total) {
  if (total == null || Number.isNaN(Number(total))) return '—'
  const seconds = Math.max(0, Math.round(Number(total)))
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}m ${String(s).padStart(2, '0')}s`
}

function OverviewCards({ title, data, loading, error }) {
  if (error) {
    return (
      <p role="alert" className="mt-4 text-danger">
        {error.message}
      </p>
    )
  }
  if (loading) return <p className="mt-6 text-sm text-mute">Loading overview…</p>
  if (!data) return null
  const cards = [
    { label: 'Students with access', value: data.studentsWithAccess },
    { label: 'Tracked learners', value: data.studentsTracked },
    { label: 'Avg progress', value: data.averageProgress != null ? `${data.averageProgress}%` : '—' },
    { label: 'Completion rate', value: data.completionRate != null ? `${data.completionRate}%` : '—' },
    {
      label: 'Avg active time',
      value:
        data.averageActiveSeconds != null
          ? `${Math.floor(data.averageActiveSeconds / 60)}m ${data.averageActiveSeconds % 60}s`
          : '—',
    },
  ]
  const distribution = data.progressDistribution ?? []
  const maxBucket = Math.max(1, ...distribution.map((row) => Number(row.count) || 0))
  return (
    <section className={`mt-6 ${panelClass} p-4`}>
      {title && <p className="text-sm font-semibold text-navy">{title}</p>}
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map((card) => (
          <div key={card.label} className="rounded-xl border border-line bg-soft/40 px-3 py-3">
            <p className="text-xs text-mute">{card.label}</p>
            <p className="mt-1 text-xl font-bold text-navy">{card.value ?? '—'}</p>
          </div>
        ))}
      </div>
      {distribution.length > 0 && (
        <div className="mt-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-mute">Progress distribution</p>
          <div className="mt-3 flex h-28 items-end gap-2">
            {distribution.map((row) => (
              <div key={row.bucket} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                <span className="text-xs text-mute">{row.count}</span>
                <div
                  className="w-full rounded-t bg-navy/80"
                  style={{ height: `${Math.max(4, (Number(row.count) / maxBucket) * 100)}%` }}
                  title={`${row.bucket}: ${row.count}`}
                />
                <span className="truncate text-[10px] text-mute">{row.bucket}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}