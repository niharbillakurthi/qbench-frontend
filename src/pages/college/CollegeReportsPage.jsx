import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api, ApiError } from '../../api/client'
import { AdminDetailSkeleton, AdminListSkeleton } from '../../shared/components/Skeleton'
import {
  AdminBackButton,
  AdminEmpty,
  AdminMasterDetail,
  AdminPageHeader,
} from '../admin/components/AdminUi'
import { tryServerCsv } from '../../api/reportDownload'
import { btnSecondary, fieldClass, panelClass, sectionLabel } from '../admin/components/admin.css'

function formatSeconds(total) {
  if (total == null || Number.isNaN(Number(total))) return '—'
  const seconds = Math.max(0, Math.round(Number(total)))
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}m ${String(s).padStart(2, '0')}s`
}

function normalizeStudents(data) {
  if (Array.isArray(data)) return data
  if (data?.students) return data.students
  return []
}

export function CollegeReportsPage() {
  const [selectedId, setSelectedId] = useState(null)
  const [q, setQ] = useState('')
  const [search, setSearch] = useState('')

  const overview = useQuery({
    queryKey: ['college-reports-overview'],
    queryFn: () => api('/college/reports/overview'),
  })

  const studentDetail = useQuery({
    queryKey: ['college-report-student', selectedId],
    queryFn: () => api(`/college/reports/students/${selectedId}`),
    enabled: Boolean(selectedId),
  })

  const students = normalizeStudents(overview.data?.students ?? overview.data?.learners)
  const filtered = students.filter((row) => {
    if (!search.trim()) return true
    const hay = `${row.name} ${row.email} ${row.rollNumber ?? ''}`.toLowerCase()
    return hay.includes(search.trim().toLowerCase())
  })

  const exportOverview = () => tryServerCsv('/college/reports/overview', 'college-class-overview.csv')
  const exportStudent = (id) =>
    tryServerCsv(`/college/reports/students/${id}`, `college-student-${id}-report.csv`)

  const detail = studentDetail.data

  return (
    <div>
      <AdminPageHeader
        title="Reports"
        description="Class progress overview and per-student learning detail."
        actions={
          <button type="button" className={btnSecondary} onClick={exportOverview}>
            Export class CSV
          </button>
        }
      />

      {overview.isLoading && <p className="mt-6 text-sm text-mute">Loading overview…</p>}
      {overview.isError && (
        <p role="alert" className="mt-6 text-sm text-danger">
          {overview.error instanceof ApiError ? overview.error.message : 'Could not load reports'}
        </p>
      )}

      {overview.data && (
        <section className={`mt-6 ${panelClass} p-4`}>
          <p className={sectionLabel}>Class overview</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Students', overview.data.studentCount ?? students.length],
              ['Avg progress', overview.data.averageProgress != null ? `${overview.data.averageProgress}%` : '—'],
              ['Quiz pass rate', overview.data.quizPassRate != null ? `${overview.data.quizPassRate}%` : '—'],
              [
                'Avg active time',
                overview.data.averageActiveSeconds != null
                  ? formatSeconds(overview.data.averageActiveSeconds)
                  : '—',
              ],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-line bg-soft/40 px-3 py-3">
                <p className="text-xs text-mute">{label}</p>
                <p className="mt-1 text-xl font-bold text-navy">{value ?? '—'}</p>
              </div>
            ))}
          </div>
          {(overview.data.lessons ?? overview.data.lessonStats ?? []).length > 0 && (
            <div className="mt-6 overflow-x-auto">
              <p className="text-xs font-semibold uppercase tracking-wide text-mute">Lessons</p>
              <table className="mt-2 w-full min-w-[32rem] text-left text-sm">
                <thead className="border-b border-line text-xs uppercase text-mute">
                  <tr>
                    <th className="py-2 pr-3">Lesson</th>
                    <th className="py-2 pr-3">Opened</th>
                    <th className="py-2 pr-3">Completed</th>
                    <th className="py-2">Rate</th>
                  </tr>
                </thead>
                <tbody>
                  {(overview.data.lessons ?? overview.data.lessonStats).map((row) => (
                    <tr key={row.moduleId ?? row.title} className="border-b border-line/70">
                      <td className="py-2 pr-3 font-medium text-navy">{row.title}</td>
                      <td className="py-2 pr-3 text-mute">{row.opened ?? '—'}</td>
                      <td className="py-2 pr-3 text-mute">{row.completed ?? '—'}</td>
                      <td className="py-2 text-mute">
                        {row.completionRate != null ? `${row.completionRate}%` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <form
        className="mt-6 flex w-full gap-2 sm:ml-auto sm:max-w-md sm:justify-end"
        onSubmit={(event) => {
          event.preventDefault()
          setSearch(q.trim())
        }}
      >
        <input
          className={`${fieldClass} min-w-0 flex-1`}
          placeholder="Filter students…"
          value={q}
          onChange={(event) => setQ(event.target.value)}
        />
        <button type="submit" className={`${btnSecondary} shrink-0`}>
          Filter
        </button>
      </form>

      <AdminMasterDetail
        selected={selectedId}
        className="lg:grid-cols-[minmax(0,1fr)_minmax(320px,1.1fr)]"
        list={
          <div className={`${panelClass} mt-6`}>
            {overview.isLoading && <AdminListSkeleton />}
            {!overview.isLoading && !filtered.length && (
              <AdminEmpty>No student report data yet.</AdminEmpty>
            )}
            {filtered.length > 0 && (
              <ul className="divide-y divide-line">
                {filtered.map((row) => (
                  <li key={row.id ?? row.studentId}>
                    <button
                      type="button"
                      className={`flex w-full flex-col gap-1 px-4 py-3 text-left hover:bg-soft/50 ${selectedId === (row.id ?? row.studentId) ? 'bg-soft/70' : ''}`}
                      onClick={() => setSelectedId(row.id ?? row.studentId)}
                    >
                      <span className="font-semibold text-navy">{row.name}</span>
                      <span className="text-sm text-mute">{row.email}</span>
                      <span className="text-xs text-mute">
                        Progress {row.progress != null ? `${row.progress}%` : row.averageProgress != null ? `${row.averageProgress}%` : '—'}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        }
        detail={
          <aside className={`${panelClass} mt-6 p-4`}>
            {!selectedId && <p className="text-sm text-mute">Select a student for detail.</p>}
            {selectedId && studentDetail.isLoading && <AdminDetailSkeleton />}
            {detail && (
              <div className="grid gap-3 text-sm">
                <AdminBackButton onClick={() => setSelectedId(null)} />
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-xl font-bold text-navy">{detail.name ?? detail.studentName}</h2>
                    <p className="text-mute">{detail.email}</p>
                  </div>
                  <button type="button" className={btnSecondary} onClick={() => exportStudent(selectedId)}>
                    Export CSV
                  </button>
                </div>
                <dl className="grid gap-2 rounded-lg bg-soft/50 p-3">
                  <div>
                    <dt className="text-xs font-bold uppercase text-mute">Overall progress</dt>
                    <dd className="font-semibold text-navy">
                      {detail.progress != null
                        ? `${detail.progress}%`
                        : detail.averageProgress != null
                          ? `${detail.averageProgress}%`
                          : '—'}
                    </dd>
                  </div>
                  {detail.quizPassRate != null && (
                    <div>
                      <dt className="text-xs font-bold uppercase text-mute">Quiz pass rate</dt>
                      <dd>{detail.quizPassRate}%</dd>
                    </div>
                  )}
                  {detail.activeSeconds != null && (
                    <div>
                      <dt className="text-xs font-bold uppercase text-mute">Active time</dt>
                      <dd>{formatSeconds(detail.activeSeconds)}</dd>
                    </div>
                  )}
                </dl>
                {(detail.modules ?? detail.lessons ?? []).length > 0 && (
                  <div>
                    <p className={sectionLabel}>Modules / lessons</p>
                    <ul className="mt-2 grid max-h-64 gap-2 overflow-y-auto">
                      {(detail.modules ?? detail.lessons).map((row) => (
                        <li key={row.moduleId ?? row.title} className="rounded-lg border border-line px-3 py-2">
                          <p className="font-medium text-navy">{row.title}</p>
                          <p className="text-xs text-mute">
                            {row.completed ? 'Completed' : row.opened ? 'Opened' : 'Not started'}
                            {row.percent != null ? ` · ${row.percent}%` : ''}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {(detail.quizzes ?? detail.quizAttempts ?? []).length > 0 && (
                  <div>
                    <p className={sectionLabel}>Quizzes</p>
                    <ul className="mt-2 grid gap-2">
                      {(detail.quizzes ?? detail.quizAttempts).map((row) => (
                        <li key={row.quizId ?? row.attemptId ?? row.title} className="rounded-lg border border-line px-3 py-2 text-xs">
                          <p className="font-medium text-navy">{row.title ?? row.quizTitle}</p>
                          <p className="text-mute">
                            {row.status}
                            {row.percent != null ? ` · ${row.percent}%` : ''}
                            {row.passed ? ' · Passed' : ''}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </aside>
        }
      />
    </div>
  )
}