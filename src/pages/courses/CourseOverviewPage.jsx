import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChipLayout } from '../../shared/components/bench/ChipLayout'
import { useCourseProgress, useCourseTree } from '../../api/queries'
import { modulePath } from '../modules/components/ModuleSidebar'
import { CheckMark } from '../modules/components/ModuleSidebar'
import { findModuleById, flatten, isModuleDone, percentDone, useCompleted } from '../../shared/hooks/useModuleProgress'
import { CourseSkeleton } from '../../shared/components/Skeleton'
import { VideoPlayer } from '../../shared/components/VideoPlayer'
import { isAdmin, isStudent, useAuth } from '../../shared/auth/AuthContext'
import { QueryState } from '../../shared/components/QueryState'
import { AccessCta } from './components/AccessCta'
import { BenchHeroPreview } from './components/BenchHeroPreview'
import { FaqAccordion } from './components/FaqAccordion'
import { TourHardwareButton } from './components/TourHardwareButton'
import {
  accentClasses,
  audienceLabel,
  journeyRowBody,
  journeyRowMeta,
  journeyRowTitle,
  normalizeKitItem,
  normalizeTool,
  seriesStatusLabel,
  trackLabel,
} from '../../data/seriesUtils'

function LockIcon({ className = 'h-4 w-4' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  )
}

function formatDuration(seconds) {
  if (seconds == null || seconds === '') return null
  const total = Number(seconds)
  if (!Number.isFinite(total) || total < 0) return null
  const m = Math.floor(total / 60)
  const s = Math.round(total % 60)
  if (m === 0) return `${s}s`
  if (s === 0) return `${m} min`
  return `${m}:${String(s).padStart(2, '0')}`
}

function Row({ courseSlug, module, hasAccess, completed, depth = 0 }) {
  const children = module.children ?? []
  const locked = module.locked && !hasAccess
  const done = !locked && isModuleDone(completed, module.id)
  const inner = (
    <>
      {locked ? (
        <span className="grid h-6 w-6 flex-none place-items-center text-mute" title="Locked">
          <LockIcon />
        </span>
      ) : done ? (
        <span className="grid h-6 w-6 flex-none place-items-center rounded-full bg-navy" title="Completed">
          <CheckMark className="h-3.5 w-3.5" />
        </span>
      ) : (
        <span aria-hidden="true" className="h-6 w-6 flex-none rounded-full border-2 border-mute/50" />
      )}
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className={`font-semibold ${locked ? 'text-navy/70' : 'text-navy'}`}>
          <span className="mr-2 text-mute">{module.number}</span>
          {module.title}
          {module.freePreview && (
            <span className="ml-2 rounded bg-soft px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-navy uppercase">
              Free
            </span>
          )}
        </span>
        {module.summary && <span className="max-w-[72ch] text-sm text-mute">{module.summary}</span>}
      </span>
      {!locked && (
        <span aria-hidden="true" className="text-xl text-navy transition-transform group-hover:translate-x-1">
          →
        </span>
      )}
    </>
  )
  return (
    <li className={locked ? 'select-none' : undefined}>
      {locked ? (
        <div
          style={{ paddingLeft: 8 + depth * 28 }}
          className="flex items-center gap-4 border-b border-line/60 py-4 pr-2 blur-[2px]"
          aria-hidden="true"
        >
          {inner}
        </div>
      ) : (
        <Link
          to={modulePath(courseSlug, module.path ?? [module.slug])}
          style={{ paddingLeft: 8 + depth * 28 }}
          className="group flex items-center gap-4 border-b border-line py-4 pr-2 no-underline hover:bg-soft"
        >
          {inner}
        </Link>
      )}
      {children.length > 0 && (
        <ul>
          {children.map((child) => (
            <Row
              key={child.id}
              courseSlug={courseSlug}
              module={child}
              hasAccess={hasAccess}
              completed={completed}
              depth={depth + 1}
            />
          ))}
        </ul>
      )}
    </li>
  )
}

function IntroPlayer({ intro }) {
  if (!intro || intro.type === 'NONE') return null
  const title = intro.title || 'Course intro'
  if (intro.type === 'LINK' && intro.provider && intro.videoId) {
    return (
      <VideoPlayer
        provider={intro.provider}
        videoId={intro.videoId}
        title={title}
        thumbnailUrl={intro.posterUrl || undefined}
        fit="contain"
        lazy
      />
    )
  }
  if (intro.type === 'UPLOAD' && intro.url) {
    return (
      <VideoPlayer
        provider="MP4"
        sourceUrl={intro.url}
        title={title}
        thumbnailUrl={intro.posterUrl || undefined}
        fit="contain"
        lazy
      />
    )
  }
  return null
}

function IntroModal({ open, onClose, intro }) {
  const player = <IntroPlayer intro={intro} />
  if (!open || !player) return null
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Watch intro"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-card bg-card shadow-panel"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="font-display text-lg font-bold">Watch intro · free</h2>
          <button type="button" className="rounded-lg px-3 py-1 text-sm font-semibold" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="p-4">{player}</div>
      </div>
    </div>
  )
}

function BenchPreview({ course }) {
  const type = course.benchType ?? 'MODEL_3D'
  const poster = course.coverImageUrl

  if (type === 'MODEL_3D') {
    return <BenchHeroPreview posterUrl={poster} title={course.title} />
  }

  const labels = course.diagramLabels ?? []
  const imageSrc = type === 'IMAGE' && poster ? poster : null

  return (
    <div
      className="relative overflow-hidden rounded-card border border-line bg-gradient-to-br from-soft to-white p-4 shadow-card"
    >
      <div className="relative mx-auto aspect-square max-w-md">
        {imageSrc ? (
          <img src={imageSrc} alt="" className="w-full rounded-lg object-contain" />
        ) : (
          <ChipLayout drawn color="#0f1a8c" stroke={2} label="" />
        )}
        {labels.map((dot) => (
          <span
            key={dot.id ?? dot.label}
            className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-signal ring-2 ring-white"
            style={{ left: `${dot.x ?? 50}%`, top: `${dot.y ?? 50}%` }}
            title={dot.label}
          />
        ))}
      </div>
    </div>
  )
}

function useScrollSpy(sectionIds) {
  const [active, setActive] = useState(sectionIds[0] ?? '')
  useEffect(() => {
    const nodes = sectionIds.map((id) => document.getElementById(id)).filter(Boolean)
    if (!nodes.length) return undefined
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)
        if (visible[0]?.target.id) setActive(visible[0].target.id)
      },
      { rootMargin: '-40% 0px -50% 0px', threshold: [0, 0.2, 0.5] },
    )
    nodes.forEach((n) => io.observe(n))
    return () => io.disconnect()
  }, [sectionIds])
  return active
}

export default function CourseOverviewPage() {
  const { slug } = useParams()
  const { user } = useAuth()
  const query = useCourseTree(slug)
  const [completed, setCompleted] = useCompleted(slug)
  const [introOpen, setIntroOpen] = useState(false)
  const course = query.data?.course
  const viewer = query.data?.viewer
  const courseId = course?.id
  const studentLive = Boolean(user && isStudent(user) && viewer?.hasAccess)
  const progressQuery = useCourseProgress(courseId, studentLive)
  const intro = course?.introVideo
  const hasIntro = intro && intro.type !== 'NONE'
  const comingSoon = course?.seriesStatus === 'COMING_SOON'
  const accent = accentClasses(course?.accentColor)

  const nodes = query.data?.nodes ?? []
  const all = flatten(nodes)

  useEffect(() => {
    if (course) document.title = `${course.title} · Q Bench Learning`
    return () => {
      document.title = 'Q Bench Learning · QbitForce'
    }
  }, [course])

  useEffect(() => {
    for (const row of progressQuery.data?.lessons ?? []) {
      if (row.complete) setCompleted(row.moduleId, true)
    }
  }, [progressQuery.data?.lessons, setCompleted])

  const serverPercent = progressQuery.data?.course?.percent
  const percent =
    serverPercent != null ? Math.round(Number(serverPercent)) : percentDone(nodes, completed)
  const lastModuleId = progressQuery.data?.course?.lastModuleId
  const continueModule =
    (lastModuleId && findModuleById(nodes, lastModuleId)) ||
    all.find((node) => !node.locked && !isModuleDone(completed, node.id)) ||
    all.find((node) => !node.locked)
  const hasAccess = Boolean(viewer?.hasAccess || isAdmin(user))
  const startPath = continueModule ? modulePath(slug, continueModule.path ?? [continueModule.slug]) : null

  const workflow = course?.workflowSteps ?? []
  const outcomes = course?.outcomes ?? []
  const journey = course?.journey ?? []
  const tiers = course?.tiers ?? []
  const kit = (course?.kitItems ?? []).map(normalizeKitItem).filter(Boolean)
  const tools = (course?.tools ?? []).map(normalizeTool).filter(Boolean)
  const faq = course?.faq ?? []
  const labels = course?.diagramLabels ?? []
  const keyFacts = course?.keyFacts ?? []

  const showSyllabus = !comingSoon && nodes.length > 0
  const tabs = useMemo(() => {
    const list = [{ id: 'overview', label: 'Overview' }]
    if (journey.length) list.push({ id: 'journey', label: 'Journey' })
    if (labels.length || kit.length || tools.length || course?.benchTourUrl) {
      list.push({ id: 'bench', label: 'Bench & kit' })
    }
    if (showSyllabus) list.push({ id: 'syllabus', label: 'Syllabus' })
    list.push({ id: 'certificate', label: 'Certificate' })
    if (faq.length) list.push({ id: 'faq', label: 'FAQ' })
    return list
  }, [journey.length, labels.length, kit.length, tools.length, course?.benchTourUrl, showSyllabus, faq.length])

  const sectionIds = useMemo(() => tabs.map((t) => `section-${t.id}`), [tabs])
  const activeTab = useScrollSpy(sectionIds)

  const scrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <QueryState query={query} skeleton={<CourseSkeleton />}>
      {query.data && course && (
        <div className="bg-card">
          <section className="page-under-header bg-shell text-shell-text">
            <div className="container-page py-8 sm:py-10">
              <p className="text-xs font-bold tracking-[0.14em] text-shell-mute uppercase">
                <Link to="/courses" className="text-shell-mute no-underline hover:text-white">
                  Courses
                </Link>
                {course.seriesNumber != null && (
                  <>
                    {' · '}
                    QBench Series · Course {course.seriesNumber}
                    {course.track ? ` · ${trackLabel(course.track)}` : ''}
                  </>
                )}
              </p>
              <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)]">
                <div className="order-1">
                  <h1 className="max-w-[22ch] font-display text-[clamp(28px,3.4vw,42px)] font-bold leading-[1.1] tracking-[-0.01em]">
                    {course.tagline || course.title}
                  </h1>
                  {course.tagline && (
                    <p className="mt-2 text-lg font-semibold text-shell-text/90">{course.title}</p>
                  )}
                  {course.description && (
                    <p className="mt-4 max-w-[52ch] text-sm leading-6 text-shell-text/85">{course.description}</p>
                  )}
                  {keyFacts.length > 0 && (
                    <ul className="mt-5 flex flex-wrap gap-2">
                      {keyFacts.map((f) => (
                        <li
                          key={`${f.label}-${f.value}`}
                          className="rounded-full border border-shell-line bg-white/5 px-3 py-1 text-xs font-semibold"
                        >
                          <span className="text-white">{f.value}</span>
                          <span className="text-shell-mute"> · {f.label}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-4 flex flex-wrap gap-2 text-sm text-shell-mute">
                    {course.durationWeeks && <span>{course.durationWeeks} weeks</span>}
                    {course.audience && <span>{audienceLabel(course.audience)}</span>}
                    <span>{seriesStatusLabel(course.seriesStatus)}</span>
                  </div>
                  <div className="mt-6 flex flex-wrap gap-3">
                    {comingSoon ? (
                      <Link
                        to={`/enquiry?course=${encodeURIComponent(slug)}`}
                        className="inline-flex min-h-11 items-center justify-center bg-white px-5 py-3 text-sm font-semibold text-navy no-underline hover:bg-white/90"
                      >
                        Notify me / Enquire
                      </Link>
                    ) : (
                      <AccessCta slug={slug} viewer={viewer} percent={percent} startPath={startPath} />
                    )}
                    {hasIntro && (
                      <button
                        type="button"
                        className="inline-flex min-h-11 items-center justify-center border border-shell-line px-5 py-3 text-sm font-semibold text-white hover:bg-white/10"
                        onClick={() => setIntroOpen(true)}
                      >
                        Watch intro · free
                      </button>
                    )}
                  </div>
                </div>
                <div className="order-2 lg:order-none">
                  <BenchPreview course={course} />
                  <TourHardwareButton url={course.benchTourUrl} className="mt-4" />
                </div>
              </div>
            </div>
          </section>

          <div
            className="sticky z-20 border-b border-line bg-card/95 backdrop-blur"
            style={{ top: 'var(--site-header-offset)' }}
          >
            <div className="container-page flex gap-1 overflow-x-auto py-2">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => scrollTo(`section-${tab.id}`)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold ${
                    activeTab === `section-${tab.id}` ? 'bg-navy text-white' : 'text-navy hover:bg-soft'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="container-page py-12">
            <div id="section-overview" className="scroll-mt-32">
              {workflow.length > 0 && (
                <ol className="flex flex-wrap gap-2">
                  {workflow.map((step, i) => (
                    <li key={step} className="flex items-center gap-2 text-sm font-semibold text-navy">
                      {i > 0 && <span className="text-signal">→</span>}
                      <span className="rounded-full border border-line bg-surface px-3 py-1">{step}</span>
                    </li>
                  ))}
                </ol>
              )}
              {outcomes.length > 0 && (
                <section className="mt-12">
                  <h2 className="font-display text-2xl font-bold">What you&apos;ll gain</h2>
                  <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                    {outcomes.map((line) => (
                      <li key={line} className="rounded-card border border-line bg-surface/40 px-4 py-3 text-sm text-mute">
                        {typeof line === 'string' ? line : line.title ?? line.body}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>

            {journey.length > 0 && (
              <section id="section-journey" className="mt-16 scroll-mt-32">
                <h2 className="font-display text-2xl font-bold">Journey</h2>
                {course.journeyType === 'MODES' ? (
                  <ul className="mt-6 grid gap-4 sm:grid-cols-2">
                    {journey.map((row) => (
                      <li key={journeyRowTitle(row)} className="rounded-card border border-line p-5 shadow-card">
                        <p className="label-signal">{journeyRowMeta(row)}</p>
                        <h3 className="mt-2 font-display text-lg font-bold">{journeyRowTitle(row)}</h3>
                        <p className="mt-2 text-sm text-mute">{journeyRowBody(row)}</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <ol className="mt-6 border-l-2 border-line pl-6">
                    {journey.map((row) => (
                      <li key={journeyRowTitle(row)} className="relative pb-8 last:pb-0">
                        <span className="absolute -left-[1.6rem] top-1 h-3 w-3 rounded-full bg-signal" />
                        <p className="text-xs font-bold text-mute uppercase">{journeyRowMeta(row)}</p>
                        <h3 className="mt-1 font-display text-lg font-bold">{journeyRowTitle(row)}</h3>
                        {journeyRowBody(row) && <p className="mt-1 text-sm text-mute">{journeyRowBody(row)}</p>}
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            )}

            {tiers.length > 0 && (
              <section className="mt-16">
                <h2 className="font-display text-2xl font-bold">Hardware tiers</h2>
                <ul className="mt-6 grid gap-4 md:grid-cols-3">
                  {tiers.map((tier) => (
                    <li key={tier.name} className={`rounded-card border border-line border-t-4 p-5 ${accent.border}`}>
                      <p className="text-xs font-bold text-mute uppercase">Tier {tier.tier}</p>
                      <h3 className="mt-2 font-display text-lg font-bold">{tier.name}</h3>
                      <p className="mt-2 text-sm text-mute">{tier.body}</p>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {(labels.length || kit.length || tools.length || course.benchTourUrl) && (
              <section id="section-bench" className="mt-16 scroll-mt-32">
                <h2 className="font-display text-2xl font-bold">Inside the bench</h2>
                {labels.length > 0 && (
                  <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                    {labels.map((l) => (
                      <li key={l.id ?? l.label} className="rounded-lg border border-line px-3 py-2 text-sm">
                        <span className="font-semibold text-navy">{l.label}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <TourHardwareButton url={course.benchTourUrl} className="mt-6" />
                {kit.length > 0 && (
                  <div className="mt-10">
                    <h3 className="font-display text-lg font-bold">Kit</h3>
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {kit.map((k) => (
                        <li
                          key={k.item}
                          className="rounded-full border border-line bg-soft px-3 py-1.5 text-xs font-semibold text-navy"
                          title={k.use}
                        >
                          {k.item}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {tools.length > 0 && (
                  <div className="mt-8">
                    <h3 className="font-display text-lg font-bold">Tools & software</h3>
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {tools.map((t) => (
                        <li
                          key={t.name}
                          className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-navy"
                          title={t.use}
                        >
                          {t.name}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            )}

            {showSyllabus && (
              <section id="section-syllabus" className="mt-16 scroll-mt-32">
                <h2 className="font-display text-2xl font-bold">Syllabus</h2>
                {!hasAccess && (
                  <p className="mt-2 text-sm text-mute">Modules unlock after your access is granted.</p>
                )}
                <ul className="mt-5 border-t border-line">
                  {nodes.map((module) => (
                    <Row
                      key={module.id}
                      courseSlug={slug}
                      module={module}
                      hasAccess={hasAccess}
                      completed={completed}
                    />
                  ))}
                </ul>
              </section>
            )}

            <section id="section-certificate" className="mt-16 scroll-mt-32 rounded-card border border-line bg-surface/50 p-6">
              <h2 className="font-display text-2xl font-bold">Assessment & certificate</h2>
              <p className="mt-3 max-w-[60ch] text-sm leading-relaxed text-mute">
                Complete module quizzes and the final assessment to earn a QBench Series certificate with a QR code for
                verification. Your college licence dashboard can report completion for accreditation.
              </p>
            </section>

            <section className="mt-16 rounded-card border border-navy/15 bg-navy p-6 text-white sm:p-8">
              <h2 className="font-display text-xl font-bold text-white">For colleges</h2>
              <p className="mt-2 max-w-[50ch] text-sm text-on-navy-mute">
                Seat-based licensing, faculty dashboards, and downloadable reports for your programme.
              </p>
              <Link
                to="/enquiry?type=COLLEGE"
                className="mt-5 inline-flex min-h-11 items-center bg-white px-5 py-3 text-sm font-semibold text-navy no-underline"
              >
                Enquire for a college licence
              </Link>
            </section>

            {faq.length > 0 && (
              <section id="section-faq" className="mt-16 scroll-mt-32">
                <h2 className="font-display text-2xl font-bold">FAQ</h2>
                <FaqAccordion items={faq} className="mt-6" />
              </section>
            )}

            {course.nextCourseSlug && (
              <Link
                to={`/courses/${course.nextCourseSlug}`}
                className="mt-16 flex items-center justify-between gap-4 rounded-card border border-line bg-card p-6 no-underline shadow-card hover:border-navy/30"
              >
                <div>
                  <p className="text-xs font-bold text-mute uppercase">Next in series</p>
                  <p className="mt-1 font-display text-lg font-bold text-navy">Continue to the next course →</p>
                </div>
              </Link>
            )}
          </div>

          <IntroModal open={introOpen} onClose={() => setIntroOpen(false)} intro={intro} />
        </div>
      )}
    </QueryState>
  )
}