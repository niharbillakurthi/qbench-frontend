import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import { AdminCardsSkeleton, AdminTableSkeleton } from '../../shared/components/Skeleton'
import { AdminPageHeader } from './components/AdminUi'
import { panelClass } from './components/admin.css'

function AttentionCard() {
  const query = useQuery({
    queryKey: ['admin-feedback-attention'],
    queryFn: () => api('/admin/reports/feedback/attention'),
  })
  const rows = query.data ?? []
  return (
    <section className={`mt-6 ${panelClass} p-4`} aria-labelledby="attention-title">
      <h2 id="attention-title" className="font-display text-lg font-bold text-navy">
        Lessons needing attention
      </h2>
      <p className="mt-1 text-sm text-mute">Lowest “understood” rate over the last 30 days.</p>
      {query.isLoading && <p className="mt-3 text-sm text-mute">Loading…</p>}
      {query.data && rows.length === 0 && (
        <p className="mt-3 text-sm text-mute">Nothing flagged. Lessons need at least 5 votes to be scored.</p>
      )}
      <ul className="mt-3 divide-y divide-line">
        {rows.map((row) => (
          <li key={row.moduleId}>
            <Link
              to={`/admin/reports?tab=feedback&course=${row.courseId}`}
              className="flex items-center justify-between gap-3 py-2 no-underline hover:bg-soft"
            >
              <span className="min-w-0">
                <span className="block truncate font-semibold text-navy">
                  {[row.number, row.title].filter(Boolean).join(' · ')}
                </span>
                <span className="text-xs text-mute">
                  {row.courseTitle} · {row.votes} votes
                </span>
              </span>
              <span className={`text-sm font-bold ${row.status === 'RED' ? 'text-danger' : 'text-warning'}`}>
                {row.percent}%
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {rows.length > 0 && (
        <Link
          to="/admin/reports?tab=feedback"
          className="mt-3 inline-flex text-sm font-semibold text-navy no-underline hover:underline"
        >
          Open feedback report
        </Link>
      )}
    </section>
  )
}

export function DashboardPage() {
  const query = useQuery({ queryKey: ['admin-dashboard'], queryFn: () => api('/admin/dashboard') })
  const data = query.data
  const tiles = data
    ? [
        ['Modules', data.modules],
        ['Published', data.published],
        ['Drafts', data.drafts],
      ]
    : []

  return (
    <div>
      <AdminPageHeader title="Dashboard" description="Overview of courses and recent edits." />
      {query.isLoading && (
        <>
          <AdminCardsSkeleton />
          <div className="mt-8">
            <div className="mb-3 h-6 w-28 animate-pulse rounded bg-soft" />
            <AdminTableSkeleton rows={4} />
          </div>
        </>
      )}
      {query.error && (
        <p role="alert" className="mt-6 text-danger">
          {query.error.message}
        </p>
      )}
      {data && (
        <>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {tiles.map(([label, value]) => (
              <div key={label} className={`${panelClass} p-4`}>
                <p className="text-sm text-mute">{label}</p>
                <p className="mt-2 font-display text-3xl font-bold text-navy">{value}</p>
              </div>
            ))}
          </div>
          <AttentionCard />
          <h2 className="mt-10 font-display text-xl font-bold text-navy">Courses</h2>
          <ul className="mt-3 grid gap-2 sm:hidden">
            {(data.courses ?? []).map((course) => (
              <li key={course.courseId} className={`${panelClass} p-4`}>
                <p className="font-semibold text-navy">{course.title}</p>
                <p className="mt-1 text-sm text-mute">
                  {course.modules} modules · {course.published} published · {course.drafts} drafts
                </p>
                <Link
                  to={`/admin/courses/${course.courseId}/modules`}
                  className="mt-3 inline-flex text-sm font-semibold text-navy no-underline hover:underline"
                >
                  Open modules
                </Link>
              </li>
            ))}
            {(data.courses ?? []).length === 0 && (
              <li className={`${panelClass} p-4 text-mute`}>
                No courses yet.{' '}
                <Link to="/admin/courses" className="font-semibold text-navy">
                  Create one
                </Link>
              </li>
            )}
          </ul>
          <div className={`mt-3 hidden overflow-x-auto sm:block ${panelClass}`}>
            <table className="w-full min-w-[36rem] text-left text-sm">
              <thead className="border-b border-line text-mute">
                <tr>
                  <th className="px-4 py-3 font-semibold">Course</th>
                  <th className="px-4 py-3 font-semibold">Modules</th>
                  <th className="px-4 py-3 font-semibold">Published</th>
                  <th className="px-4 py-3 font-semibold">Drafts</th>
                  <th className="px-4 py-3 font-semibold" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {(data.courses ?? []).map((course) => (
                  <tr key={course.courseId}>
                    <td className="px-4 py-3 font-semibold text-navy">{course.title}</td>
                    <td className="px-4 py-3">{course.modules}</td>
                    <td className="px-4 py-3">{course.published}</td>
                    <td className="px-4 py-3">{course.drafts}</td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/admin/courses/${course.courseId}/modules`}
                        className="font-semibold text-navy no-underline hover:underline"
                      >
                        Modules
                      </Link>
                    </td>
                  </tr>
                ))}
                {(data.courses ?? []).length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-mute">
                      No courses yet.{' '}
                      <Link to="/admin/courses" className="font-semibold text-navy">
                        Create one
                      </Link>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <h2 className="mt-10 font-display text-xl font-bold text-navy">Recently edited</h2>
          <ul className={`mt-3 divide-y divide-line ${panelClass}`}>
            {data.recentlyEdited.length === 0 && <li className="p-4 text-mute">Nothing edited yet.</li>}
            {data.recentlyEdited.map((item) => (
              <li key={`${item.courseId}-${item.id}`}>
                <Link
                  to={`/admin/courses/${item.courseId}/modules?module=${item.id}`}
                  className="flex flex-col gap-1 px-4 py-3 no-underline hover:bg-soft sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                >
                  <span className="min-w-0">
                    <span className="block font-semibold text-navy">{item.title}</span>
                    <span className="text-sm text-mute">
                      {item.courseTitle} · {item.detail}
                    </span>
                  </span>
                  <span className="flex items-center justify-between gap-3 sm:justify-end">
                    <span className="text-sm font-semibold text-navy">Edit</span>
                    <span className="text-xs text-mute">{String(item.updatedAt).replace('T', ' ').slice(0, 16)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
