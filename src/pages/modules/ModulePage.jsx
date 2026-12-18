import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Blocks, headingLinks } from './components/Blocks'
import { CheckMark, ModuleSidebar, coursePath, modulePath, quizPath } from './components/ModuleSidebar'
import { useCourseProgress, useCourseTree, useModulePath } from '../../api/queries'
import {
  humanLockReason,
  isModuleDone,
  lastLeafUnder,
  lessonMapFromProgress,
  percentDone,
  rootAncestor,
  useCompleted,
} from '../../shared/hooks/useModuleProgress'
import { useLessonProgress } from '../../shared/hooks/useLessonProgress'
import { LessonSkeleton } from '../../shared/components/Skeleton'
import { QueryState } from '../../shared/components/QueryState'
import { api } from '../../api/client'
import { isStudent, useAuth } from '../../shared/auth/AuthContext'
import { useStudentEvents } from '../../shared/hooks/useStudentEvents'
import { LessonFeedbackCard, ModuleRatingCard } from './components/FeedbackCards'

/** Scrolls to the first match (falling back to the notes) so a student can revisit the lesson. */
function scrollToLesson(selector) {
  const target = document.querySelector(selector) ?? document.querySelector('#lesson-notes')
  if (!target) return
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' })
  target.focus({ preventScroll: true })
}

export default function ModulePage() {
  const { slug, '*': modulePathParam } = useParams()
  const path = modulePathParam ?? ''
  const navigate = useNavigate()
  const client = useQueryClient()
  const auth = useAuth()
  const query = useModulePath(slug, path)
  const meta = useCourseTree(slug)
  const courseTitle = meta.data?.course?.title ?? 'Course'
  const courseId = meta.data?.course?.id ?? query.data?.courseId ?? query.data?.course?.id
  const [completed, setCompleted] = useCompleted(slug)
  const [accessEnded, setAccessEnded] = useState(false)
  const [outlineOpen, setOutlineOpen] = useState(false)
  const module = query.data?.module
  const headings = headingLinks(module?.blocks, module?.slug ?? 'module')
  const isDone = module ? isModuleDone(completed, module.id) : false
  const endRef = useRef(null)
  const [seen, setSeen] = useState({ id: null })
  const here = seen.id === module?.id ? seen : {}
  const mark = (key) =>
    setSeen((current) =>
      current.id === module.id && current[key]
        ? current
        : { ...(current.id === module.id ? current : { id: module.id }), [key]: true }
    )
  const studentLive = Boolean(auth.user && isStudent(auth.user))
  const progressQuery = useCourseProgress(courseId, studentLive)
  const lessonById = lessonMapFromProgress(progressQuery.data?.lessons)
  const serverPercent = progressQuery.data?.course?.percent
  const percent =
    serverPercent != null
      ? Math.round(Number(serverPercent))
      : query.data
        ? percentDone(query.data.outline, completed)
        : 0
  const currentLesson = module ? lessonById.get(Number(module.id)) : null
  const readingMinutes = currentLesson
    ? Math.max(0, Math.round((currentLesson.readingActiveSeconds ?? 0) / 60))
    : 0
  const expectedReadingMinutes = currentLesson?.expectedReadingSeconds
    ? Math.max(1, Math.round(currentLesson.expectedReadingSeconds / 60))
    : null
  const videoPercentLabel = currentLesson ? Math.round(Number(currentLesson.videoPercent ?? 0)) : 0

  const progressHooks = useLessonProgress({
    moduleId: module?.id,
    courseId,
    enabled: studentLive && Boolean(module) && !accessEnded && !module?.locked,
    onScrolledToEnd: () => mark('scrolled'),
  })
  const canLoadQuizzes = studentLive && Boolean(courseId)

  const courseQuizzes = useQuery({
    queryKey: ['student-course-quizzes', courseId, auth.user?.id],
    queryFn: () => api(`/student/courses/${courseId}/quizzes`, {}, { redirectOnAuthFailure: false }),
    enabled: canLoadQuizzes,
    retry: false,
  })

  useEffect(() => {
    for (const row of progressQuery.data?.lessons ?? []) {
      if (row.complete) setCompleted(row.moduleId, true)
    }
  }, [progressQuery.data?.lessons, setCompleted])

  useEffect(() => {
    for (const quiz of courseQuizzes.data ?? []) {
      if (quiz.moduleId == null) continue
      const rules = quiz.settings
      const best = quiz.bestPercent != null ? Number(quiz.bestPercent) : null
      if (!rules || best == null || best < Number(rules.passPercent)) continue
      if (isModuleDone(completed, quiz.moduleId)) continue
      setCompleted(quiz.moduleId, true)
    }
  }, [courseQuizzes.data, completed, setCompleted])

  useStudentEvents({
    enabled: studentLive,
    onProgressUpdated: async (changedCourseId) => {
      if (courseId && String(changedCourseId) !== String(courseId)) return
      await client.invalidateQueries({ queryKey: ['course-progress', courseId] })
    },
    onModuleUnlocked: async (changedCourseId) => {
      if (courseId && String(changedCourseId) !== String(courseId)) return
      await Promise.all([
        client.invalidateQueries({ queryKey: ['course-progress', courseId] }),
        client.invalidateQueries({ queryKey: ['module-path'] }),
        client.invalidateQueries({ queryKey: ['course-tree'] }),
      ])
    },
    onAccessChanged: async (changedCourseId) => {
      if (courseId && String(changedCourseId) !== String(courseId)) return
      await Promise.all([
        client.invalidateQueries({ queryKey: ['module-path'] }),
        client.invalidateQueries({ queryKey: ['course-tree'] }),
        client.invalidateQueries({ queryKey: ['my-courses'] }),
        client.invalidateQueries({ queryKey: ['course-progress'] }),
      ])
      try {
        const snap = await api(`/student/access/${encodeURIComponent(slug)}`, {}, { redirectOnAuthFailure: false })
        const lost = snap && snap.hasAccess === false
        setAccessEnded(Boolean(lost))
        if (lost) {
          document.querySelectorAll('video').forEach((video) => {
            video.pause()
            video.removeAttribute('src')
            video.load()
          })
        }
      } catch {
        // invalidate alone is enough for unlock; keep prior lock state on transient errors
      }
    },
    onSessionRevoked: async () => {
      await auth.signOut()
      navigate('/login?revoked=1', { replace: true })
    },
  })

  useEffect(() => {
    if (!studentLive || !slug) return undefined
    const check = async () => {
      try {
        const snap = await api(`/student/access/${encodeURIComponent(slug)}`, {}, { redirectOnAuthFailure: false })
        if (snap && snap.hasAccess === false) setAccessEnded(true)
      } catch {
        // ignore transient
      }
    }
    check()
    const interval = setInterval(check, 15_000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') check()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
    }
  }, [studentLive, slug])

  useEffect(() => {
    const node = endRef.current
    if (!node || !module) return undefined
    let timer
    const observer = new IntersectionObserver(([entry]) => {
      clearTimeout(timer)
      if (entry.isIntersecting) {
        timer = setTimeout(() => {
          mark('scrolled')
          progressHooks.markScrolledToEnd()
        }, 2000)
      }
    })
    observer.observe(node)
    return () => {
      clearTimeout(timer)
      observer.disconnect()
    }
  }, [module?.id, progressHooks.markScrolledToEnd])
  useEffect(() => {
    if (!currentLesson?.complete || !module || isDone) return
    setCompleted(module.id, true)
    setSeen((current) => ({ ...current, advance: window.scrollY > 0 }))
  }, [currentLesson?.complete, module, isDone, setCompleted])
  useEffect(() => {
    if (module) document.title = `${module.title} · Q Bench Learning`
    return () => {
      document.title = 'Q Bench Learning · QbitForce'
    }
  }, [module])

  useEffect(() => {
    if (!outlineOpen) return undefined
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (event) => {
      if (event.key === 'Escape') setOutlineOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      document.removeEventListener('keydown', onKey)
    }
  }, [outlineOpen])

  useEffect(() => {
    setOutlineOpen(false)
  }, [path, slug])

  const { previous, next, children = [], breadcrumb = [], outline = [] } = query.data ?? {}
  const locked = Boolean(module?.locked || accessEnded)
  const lockReasonText = accessEnded
    ? 'Your access to this course has ended. Contact us to renew.'
    : humanLockReason(module?.lockReason) ?? 'This module is locked'
  const root = module && outline.length ? rootAncestor(outline, module.id) : null
  const lastInRoot = root ? lastLeafUnder(root) : null
  const moduleQuiz = (courseQuizzes.data ?? []).find(
    (quiz) => quiz.moduleId != null && root && Number(quiz.moduleId) === Number(root.id)
  )
  const showModuleQuizCard =
    Boolean(moduleQuiz && lastInRoot && Number(lastInRoot.id) === Number(module.id)) &&
    (currentLesson?.complete || isDone)
  const isDoneNow = currentLesson?.complete || isDone
  const hasVideo = Boolean(module?.blocks?.some((block) => block.type === 'videoLink' || block.type === 'videoUpload'))
  const showModuleRating =
    Boolean(root && lastInRoot && Number(lastInRoot.id) === Number(module?.id)) && Boolean(isDoneNow)
  return (
    <QueryState query={query} skeleton={<LessonSkeleton />}>
      {query.data && module && (
        <div className="page-under-header bg-card">
          <div className="grid lg:grid-cols-[280px_minmax(0,1fr)]">
            <aside aria-label="Course contents" className="hidden border-r border-line lg:block">
              <ModuleSidebar
                courseSlug={slug}
                courseTitle={courseTitle}
                outline={outline}
                current={module.id}
                completed={completed}
                percent={percent}
                quizzes={studentLive && courseQuizzes.data ? courseQuizzes.data : null}
                lessonProgress={lessonById}
                moduleGates={progressQuery.data?.modules}
              />
            </aside>
            <div
              className={`min-w-0 px-5 py-8 sm:px-8 lg:px-10 ${headings.length > 0 ? 'xl:grid xl:grid-cols-[minmax(0,1fr)_220px] xl:gap-10' : ''}`}
            >
              <article className="min-w-0 max-w-[1040px]">
                <div className="mb-6 lg:hidden">
                  <button
                    type="button"
                    className="inline-flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm font-semibold text-navy"
                    aria-expanded={outlineOpen}
                    onClick={() => setOutlineOpen(true)}
                  >
                    <span>Course contents · {percent}% complete</span>
                    <span aria-hidden="true">☰</span>
                  </button>
                  {outlineOpen && (
                    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Course contents">
                      <button
                        type="button"
                        className="absolute inset-0 bg-ink/45"
                        aria-label="Close course contents"
                        onClick={() => setOutlineOpen(false)}
                      />
                      <div className="absolute inset-y-0 left-0 flex w-[min(20rem,88vw)] flex-col bg-card shadow-panel">
                        <div className="flex items-center justify-between border-b border-line px-4 py-3">
                          <p className="font-semibold text-navy">Course contents</p>
                          <button
                            type="button"
                            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-navy hover:bg-soft"
                            aria-label="Close"
                            onClick={() => setOutlineOpen(false)}
                          >
                            ✕
                          </button>
                        </div>
                        <div className="min-h-0 flex-1 overflow-y-auto" onClick={() => setOutlineOpen(false)}>
                          <ModuleSidebar
                            courseSlug={slug}
                            courseTitle={courseTitle}
                            outline={outline}
                            current={module.id}
                            completed={completed}
                            percent={percent}
                            inline
                            quizzes={studentLive && courseQuizzes.data ? courseQuizzes.data : null}
                            lessonProgress={lessonById}
                            moduleGates={progressQuery.data?.modules}
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
                <nav aria-label="Breadcrumb" className="text-sm text-mute">
                  <Link to={coursePath(slug)} className="text-navy no-underline hover:underline">
                    {courseTitle}
                  </Link>
                  {breadcrumb.map((crumb) => (
                    <span key={crumb.path.join('/')}>
                      {' / '}
                      <Link to={modulePath(slug, crumb.path)} className="text-navy no-underline hover:underline">
                        {crumb.title}
                      </Link>
                    </span>
                  ))}
                </nav>
                <div className="mt-5 flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <span className="bg-soft px-2 py-1 text-navy">Module {module.number}</span>
                  {module.freePreview && (
                    <span className="bg-soft px-2 py-1 text-navy uppercase tracking-wide">Free</span>
                  )}
                  {locked && <span className="bg-soft px-2 py-1 text-mute">Locked</span>}
                  {module.estimatedMinutes && <span className="text-mute">{module.estimatedMinutes} min</span>}
                  {isDoneNow && <span className="bg-success/15 px-2 py-1 text-success">✓ Completed</span>}
                </div>
                {studentLive && !locked && (
                  <p className="mt-3 text-sm font-medium text-mute" role="status">
                    Video {videoPercentLabel}%
                    {expectedReadingMinutes != null
                      ? ` · Reading ${readingMinutes} of ${expectedReadingMinutes} min`
                      : readingMinutes > 0
                        ? ` · Reading ${readingMinutes} min`
                        : ''}
                  </p>
                )}
                <h1 className="mt-3 text-[clamp(28px,3vw,40px)] leading-[1.12] font-bold tracking-[-0.01em]">
                  {module.title}
                </h1>
                {module.summary && <p className="mt-4 max-w-[68ch] text-lg leading-8 text-mute">{module.summary}</p>}
                {locked ? (
                  <div className="mt-10 max-w-xl rounded-2xl border border-line bg-soft/40 p-6">
                    <div className="flex items-center gap-3">
                      <span className="grid h-10 w-10 place-items-center rounded-full bg-white text-mute">
                        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                          <rect x="5" y="11" width="14" height="10" rx="2" />
                          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                        </svg>
                      </span>
                      <p className="text-lg font-semibold text-navy">
                        {accessEnded ? 'Access ended' : 'This module is locked'}
                      </p>
                    </div>
                    <p className="mt-3 text-mute">{lockReasonText}</p>
                    <div className="mt-5 flex flex-wrap gap-3">
                      {accessEnded && (
                        <Link
                          to={`/enquiry?course=${encodeURIComponent(slug)}`}
                          className="inline-flex rounded-lg bg-navy px-4 py-2.5 text-sm font-semibold text-white no-underline"
                        >
                          Enquire for access
                        </Link>
                      )}
                      <Link
                        to={coursePath(slug)}
                        className="inline-flex rounded-lg border border-line px-4 py-2.5 text-sm font-semibold text-navy no-underline hover:bg-soft"
                      >
                        Course page
                      </Link>
                    </div>
                  </div>
                ) : (
                  <>
                    {module.coverImageUrl && (
                      <img
                        src={module.coverImageUrl}
                        alt={module.coverAlt || ''}
                        className="mt-8 max-h-80 w-full object-cover"
                      />
                    )}
                    {module.blocks?.length > 0 && (
                      <div id="lesson-notes" tabIndex={-1} className="mt-8 max-w-[75ch] text-lg leading-8 outline-none">
                        <Blocks
                          blocks={module.blocks}
                          slug={module.slug}
                          videoCallbacks={
                            studentLive
                              ? {
                                  onVideoReady: progressHooks.onVideoReady,
                                  onVideoProgress: progressHooks.onVideoProgress,
                                  onVideoEnded: progressHooks.onVideoEnded,
                                  onVideoPause: progressHooks.onVideoPause,
                                }
                              : undefined
                          }
                        />
                      </div>
                    )}
                    {showModuleQuizCard && moduleQuiz && (
                      <div className="mt-10 max-w-xl rounded-2xl border border-line bg-soft/50 p-6">
                        <p className="text-lg font-semibold text-navy">
                          You&apos;ve finished Module {root?.number ?? ''}. Take the quiz
                        </p>
                        <p className="mt-2 text-sm text-mute">
                          Passing unlocks the next section when your course uses sequential modules.
                        </p>
                        <Link
                          to={quizPath(slug, moduleQuiz.id ?? moduleQuiz.quizId)}
                          className="mt-4 inline-flex rounded-lg bg-navy px-4 py-2.5 text-sm font-semibold text-white no-underline"
                        >
                          Take module quiz
                        </Link>
                      </div>
                    )}
                    <div ref={endRef} />
                  </>
                )}
                {children.length > 0 && (
                  <section className="mt-10">
                    <h2 className="text-xl font-bold">In this module</h2>
                    <ul className="mt-4 border-t border-line">
                      {children.map((child) => (
                        <li key={child.id} className="border-b border-line">
                          <Link
                            to={modulePath(slug, child.path)}
                            className="group flex items-center justify-between gap-6 px-2 py-4 no-underline hover:bg-soft"
                          >
                            <span className="grid gap-1">
                              <span className="text-xs font-bold text-mute">
                                {child.number}
                                {isModuleDone(completed, child.id) ? ' · Completed' : ''}
                              </span>
                              <span className="font-semibold text-navy">{child.title}</span>
                              {child.summary && <span className="max-w-[68ch] text-sm text-mute">{child.summary}</span>}
                            </span>
                            {isModuleDone(completed, child.id) ? (
                              <span className="grid h-6 w-6 flex-none place-items-center rounded-full bg-navy">
                                <CheckMark />
                              </span>
                            ) : (
                              <span
                                aria-hidden="true"
                                className="text-xl text-navy transition-transform group-hover:translate-x-1"
                              >
                                →
                              </span>
                            )}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                {studentLive && !locked && (
                  <>
                    <LessonFeedbackCard
                      key={module.id}
                      moduleId={module.id}
                      hasVideo={hasVideo}
                      onRewatch={() => scrollToLesson('#lesson-notes video, #lesson-notes iframe')}
                      onReread={() => scrollToLesson('#lesson-notes')}
                    />
                    {showModuleRating && (
                      <ModuleRatingCard key={root.id} topModuleId={root.id} moduleNumber={root.number} />
                    )}
                  </>
                )}
                <div className="mt-10 border-t border-line pt-6">
                  {isDoneNow ? (
                    <p className="font-semibold text-success">✓ Lesson complete · {percent}% of the course</p>
                  ) : (
                    <p className="text-sm text-mute">
                      Finish the video and reading requirements to complete this lesson.
                    </p>
                  )}
                  {isDoneNow && next && here.advance && (
                    <AutoNext to={modulePath(slug, next.path)} onCancel={() => setSeen((c) => ({ ...c, advance: false }))} />
                  )}
                  <nav aria-label="Previous and next module" className="mt-5 grid gap-px bg-line sm:grid-cols-2">
                    {previous ? (
                      <Link
                        to={modulePath(slug, previous.path)}
                        className="group grid gap-1 bg-card px-5 py-4 no-underline hover:bg-soft"
                      >
                        <span className="text-xs font-bold text-mute">← Previous</span>
                        <span className="font-semibold text-navy">{previous.title}</span>
                      </Link>
                    ) : (
                      <span className="hidden bg-card sm:block" />
                    )}
                    {isDoneNow && next ? (
                      <Link
                        to={modulePath(slug, next.path)}
                        className="group grid gap-1 bg-navy px-5 py-4 text-right text-white no-underline"
                      >
                        <span className="text-xs font-bold text-white/70">Next module →</span>
                        <span className="font-semibold">{next.title}</span>
                      </Link>
                    ) : (
                      <span className="grid gap-1 bg-card px-5 py-4 text-right text-mute">
                        <span className="text-xs font-bold">{next ? 'Next module' : 'End of course'}</span>
                        <span className="text-sm">{next ? 'Appears when you finish this one' : 'Well done!'}</span>
                      </span>
                    )}
                  </nav>
                </div>
              </article>
              {headings.length > 0 && (
                <aside aria-label="On this page" className="hidden xl:block">
                  <nav className="sticky top-28 border-l border-line pl-4 text-sm">
                    <p className="font-semibold text-navy">On this page</p>
                    <ul className="mt-3 grid gap-2">
                      {headings.map((heading) => (
                        <li key={heading.id}>
                          <a href={`#${heading.id}`} className="text-mute no-underline hover:text-navy">
                            {heading.title}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </nav>
                </aside>
              )}
            </div>
          </div>
        </div>
      )}
    </QueryState>
  )
}

function AutoNext({ to, onCancel }) {
  const navigate = useNavigate()
  const [left, setLeft] = useState(6)
  useEffect(() => {
    if (left === 0) {
      navigate(to)
      return undefined
    }
    const timer = setTimeout(() => setLeft(left - 1), 1000)
    return () => clearTimeout(timer)
  }, [left, to, navigate])
  return (
    <p className="mt-2 text-sm text-mute" role="status">
      Opening the next module in {left}s ·{' '}
      <button type="button" className="font-semibold text-navy underline" onClick={onCancel}>
        Stay here
      </button>
    </p>
  )
}