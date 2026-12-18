import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../../api/client'
import { useAuth, isStudent } from '../../shared/auth/AuthContext'
import { usePublicCourses } from '../../api/queries'
import { CourseSkeleton } from '../../shared/components/Skeleton'
import { QueryState } from '../../shared/components/QueryState'
import {
  accentClasses,
  audienceLabel,
  seriesStatusLabel,
  sortBySeriesNumber,
  trackLabel,
} from '../../data/seriesUtils'

function FilterChip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3 py-1.5 text-sm font-semibold transition ${
        active ? 'border-navy bg-navy text-white' : 'border-line bg-card text-navy hover:bg-soft'
      }`}
    >
      {children}
    </button>
  )
}

export default function CoursesCatalogPage() {
  const query = usePublicCourses()
  const { user, loading } = useAuth()
  const myQuery = useQuery({
    queryKey: ['my-courses-catalog'],
    queryFn: () => api('/student/me/courses'),
    enabled: Boolean(user && isStudent(user)) && !loading,
    retry: false,
  })
  const accessSlugs = useMemo(
    () => new Set((myQuery.data ?? []).filter((c) => !c.accessEndedAt).map((c) => c.slug)),
    [myQuery.data],
  )

  const [statusFilter, setStatusFilter] = useState('ALL')
  const [audienceFilter, setAudienceFilter] = useState('ALL')
  const [trackFilter, setTrackFilter] = useState('ALL')

  useEffect(() => {
    document.title = 'Courses · Q Bench Learning'
    return () => {
      document.title = 'Q Bench Learning · QbitForce'
    }
  }, [])

  const tracks = useMemo(() => {
    const set = new Set()
    for (const c of query.data ?? []) {
      if (c.track) set.add(c.track)
    }
    return [...set].sort()
  }, [query.data])

  const courses = useMemo(() => {
    let list = sortBySeriesNumber(query.data)
    if (statusFilter !== 'ALL') list = list.filter((c) => c.seriesStatus === statusFilter)
    if (audienceFilter !== 'ALL') list = list.filter((c) => c.audience === audienceFilter)
    if (trackFilter !== 'ALL') list = list.filter((c) => c.track === trackFilter)
    return list
  }, [query.data, statusFilter, audienceFilter, trackFilter])

  return (
    <QueryState query={query} skeleton={<CourseSkeleton />}>
      <div className="page-under-header bg-card">
        <div className="container-page py-10 sm:py-14">
          <p className="text-xs font-bold tracking-[0.14em] text-mute uppercase">QBench Series</p>
          <h1 className="mt-3 max-w-[22ch] font-display text-[clamp(32px,4vw,48px)] leading-[1.1] font-bold tracking-[-0.01em]">
            Courses
          </h1>
          <p className="mt-4 max-w-[62ch] text-lg leading-8 text-mute">
            Choose a course to see the journey, bench kit, and syllabus. Watch the free intro before you enquire.
          </p>

          <div className="mt-8 flex flex-wrap gap-2" role="group" aria-label="Filter courses">
            <FilterChip active={statusFilter === 'ALL'} onClick={() => setStatusFilter('ALL')}>
              All
            </FilterChip>
            <FilterChip active={statusFilter === 'AVAILABLE'} onClick={() => setStatusFilter('AVAILABLE')}>
              Available
            </FilterChip>
            <FilterChip active={statusFilter === 'COMING_SOON'} onClick={() => setStatusFilter('COMING_SOON')}>
              Coming soon
            </FilterChip>
            <span className="mx-1 hidden h-8 w-px bg-line sm:block" aria-hidden="true" />
            <FilterChip active={audienceFilter === 'ALL'} onClick={() => setAudienceFilter('ALL')}>
              All levels
            </FilterChip>
            {['UG', 'PG', 'UG_PG'].map((a) => (
              <FilterChip key={a} active={audienceFilter === a} onClick={() => setAudienceFilter(a)}>
                {audienceLabel(a)}
              </FilterChip>
            ))}
            {tracks.length > 0 && (
              <>
                <span className="mx-1 hidden h-8 w-px bg-line sm:block" aria-hidden="true" />
                <FilterChip active={trackFilter === 'ALL'} onClick={() => setTrackFilter('ALL')}>
                  All tracks
                </FilterChip>
                {tracks.map((t) => (
                  <FilterChip key={t} active={trackFilter === t} onClick={() => setTrackFilter(t)}>
                    {trackLabel(t)}
                  </FilterChip>
                ))}
              </>
            )}
          </div>

          <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {courses.map((course) => {
              const accent = accentClasses(course.accentColor)
              const hasAccess = accessSlugs.has(course.slug)
              return (
                <li key={course.slug}>
                  <article className="flex h-full flex-col overflow-hidden rounded-card border border-line bg-card shadow-card">
                    <Link to={`/courses/${course.slug}`} className="group no-underline">
                      <div className="aspect-[16/9] bg-soft">
                        {course.coverImageUrl ? (
                          <img
                            src={course.coverImageUrl}
                            alt=""
                            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                          />
                        ) : (
                          <div className="grid h-full place-items-center bg-gradient-to-br from-soft to-navy/10 px-4 text-center">
                            <span className="font-display text-base font-bold text-navy/35">{course.title}</span>
                          </div>
                        )}
                      </div>
                      <div className="p-5">
                        <p className="text-xs font-bold tracking-wide text-mute uppercase">
                          QBench {course.seriesNumber ?? '—'}
                          {course.track ? ` · ${trackLabel(course.track)}` : ''}
                        </p>
                        <h2 className="mt-2 font-display text-xl font-bold text-navy">{course.title}</h2>
                        {course.shortLine && (
                          <p className="mt-2 text-sm text-mute line-clamp-2">{course.shortLine}</p>
                        )}
                        <p className="mt-3 text-sm text-mute">
                          {course.durationWeeks ? `${course.durationWeeks} weeks` : ''}
                          {course.audience ? ` · ${audienceLabel(course.audience)}` : ''}
                          {course.moduleCount != null ? ` · ${course.moduleCount} modules` : ''}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${accent.badge}`}>
                            {seriesStatusLabel(course.seriesStatus)}
                          </span>
                          {course.seriesStatus === 'AVAILABLE' && (
                            <span className="rounded-full bg-soft px-2 py-0.5 text-[10px] font-bold text-navy uppercase">
                              Certificate
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>
                    <div className="mt-auto border-t border-line px-5 py-4">
                      <Link
                        to={`/courses/${course.slug}`}
                        className="text-sm font-semibold text-navy no-underline hover:underline"
                      >
                        {hasAccess && course.seriesStatus === 'AVAILABLE' ? 'Continue →' : 'View course →'}
                      </Link>
                    </div>
                  </article>
                </li>
              )
            })}
          </ul>
          {courses.length === 0 && (
            <p className="mt-8 rounded-card border border-dashed border-line p-8 text-center text-mute">
              No courses match these filters.
            </p>
          )}
        </div>
      </div>
    </QueryState>
  )
}