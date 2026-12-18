import { Link } from 'react-router-dom'
import { useQueries, useQuery } from '@tanstack/react-query'
import { api } from '../../api/client'
import { findModuleById } from '../../shared/hooks/useModuleProgress'
import { modulePath } from '../modules/components/ModuleSidebar'
import { CourseSkeleton } from '../../shared/components/Skeleton'
import { QueryState } from '../../shared/components/QueryState'

function formatAccess(course) {
  if (course.accessEndedAt) return `Access ended on ${course.accessEndedAt.slice(0, 10)}`
  if (course.expiresAt) return `Access until ${course.expiresAt.slice(0, 10)}`
  return 'Access open'
}

export default function MyCoursesPage() {
  const query = useQuery({
    queryKey: ['my-courses'],
    queryFn: () => api('/student/me/courses'),
  })

  const courses = query.data ?? []
  const progressQueries = useQueries({
    queries: courses.map((course) => ({
      queryKey: ['course-progress', course.id ?? course.courseId],
      queryFn: () => api(`/student/progress/courses/${course.id ?? course.courseId}`),
      enabled: Boolean(course.id ?? course.courseId) && !course.accessEndedAt,
      retry: false,
    })),
  })
  const treeQueries = useQueries({
    queries: courses.map((course) => ({
      queryKey: ['course-tree', course.slug, 'my-courses-progress'],
      queryFn: () => api(`/public/courses/${course.slug}`, {}, { redirectOnAuthFailure: false }),
      enabled: Boolean(course.slug) && !course.accessEndedAt,
    })),
  })

  return (
    <div className="page-under-header bg-card">
      <div className="container-page max-w-5xl py-10 sm:py-14">
      <h1 className="font-display text-3xl font-bold text-navy sm:text-4xl">My courses</h1>
      <p className="mt-2 text-mute">Courses you have been granted access to.</p>
      <QueryState query={query} skeleton={<CourseSkeleton />}>
        {(query.data ?? []).length === 0 ? (
          <div className="mt-10 rounded-2xl border border-line bg-card p-8 text-center">
            <p className="text-lg text-ink">No courses yet.</p>
            <Link to="/courses" className="mt-4 inline-flex font-semibold text-navy no-underline hover:underline">
              Browse courses
            </Link>
          </div>
        ) : (
          <ul className="mt-8 grid gap-5">
            {courses.map((course, index) => {
              const progress = progressQueries[index]?.data?.course
              const tree = treeQueries[index]?.data?.nodes ?? []
              const percent = progress?.percent != null ? Math.round(Number(progress.percent)) : 0
              const lastId = progress?.lastModuleId
              const continueNode = lastId ? findModuleById(tree, lastId) : null
              const href = course.accessEndedAt
                ? `/enquiry?course=${encodeURIComponent(course.slug)}`
                : continueNode
                  ? modulePath(course.slug, continueNode.path ?? [continueNode.slug])
                  : `/courses/${course.slug}`
              const cta = course.accessEndedAt ? 'Request renewal' : percent > 0 ? 'Continue where you left off' : 'Continue'
              return (
                <li key={course.id ?? course.courseId ?? course.slug}>
                  <Link
                    to={href}
                    className="group grid overflow-hidden rounded-2xl border border-line bg-card shadow-card no-underline transition hover:border-navy/30 hover:shadow-panel sm:grid-cols-[minmax(0,280px)_minmax(0,1fr)]"
                  >
                    <div className="relative aspect-[16/10] overflow-hidden bg-shell sm:aspect-auto sm:min-h-[180px]">
                      {course.coverImageUrl ? (
                        <img
                          src={course.coverImageUrl}
                          alt=""
                          className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <div className="grid h-full min-h-[160px] place-items-center bg-gradient-to-br from-shell via-navy to-shell px-6 text-center">
                          <p className="font-display text-xl font-bold text-white/70">{course.title}</p>
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col justify-center p-5 sm:p-7">
                      {course.level && (
                        <p className="text-[11px] font-bold tracking-[0.14em] text-mute uppercase">{course.level}</p>
                      )}
                      <h2 className="mt-1 font-display text-2xl font-bold text-navy">{course.title}</h2>
                      {course.subtitle && (
                        <p className="mt-1 text-sm font-medium text-navy/75">{course.subtitle}</p>
                      )}
                      {course.description && (
                        <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-mute">{course.description}</p>
                      )}
                      <p className="mt-3 text-sm text-mute">{formatAccess(course)}</p>
                      {!course.accessEndedAt && (
                        <div className="mt-3 max-w-md">
                          <div
                            role="progressbar"
                            aria-label="Course progress"
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={percent}
                            className="h-1 bg-line"
                          >
                            <div className="h-full bg-navy transition-[width] duration-500" style={{ width: `${percent}%` }} />
                          </div>
                          <p className="mt-1 text-xs text-mute">{percent}% complete</p>
                        </div>
                      )}
                      <span
                        className={`mt-5 inline-flex w-fit rounded-lg px-4 py-2.5 text-sm font-semibold ${
                          course.accessEndedAt
                            ? 'border border-line text-navy'
                            : 'bg-navy text-white group-hover:bg-navy/90'
                        }`}
                      >
                        {cta}
                      </span>
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </QueryState>
      </div>
    </div>
  )
}
