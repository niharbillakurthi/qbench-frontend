import { useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { LAUNCH_MESSAGE, RESOURCE_MESSAGE, useComingSoon } from '../../shared/components/Toast'
import { usePublicCourses, useSitePage, useSiteResources } from '../../api/queries'
import { HOME_DEFAULTS, SERIES_CARD_COPY } from '../../data/homeDefaults'
import { sortBySeriesNumber } from '../../data/seriesUtils'

const heroBench = '/assets/home/hero/hero-bench.webp'
const resonatorCourse = '/assets/home/courses/qbench-resonator.jpg'
const sensCourse = '/assets/home/courses/qbench-sens.png'
const commCourse = '/assets/home/courses/qbench-comm.png'
const workflowDesign = '/assets/home/workflow/workflow-design.jpg'
const workflowSimulate = '/assets/home/workflow/workflow-simulate.jpg'
const workflowFabricate = '/assets/home/workflow/workflow-fabricate.jpg'
const workflowPackage = '/assets/home/workflow/workflow-package.jpg'
const workflowMeasure = '/assets/home/workflow/workflow-measure.jpg'
const portalLaptop = '/assets/home/portal/portal-laptop.jpg'

function pageHref(href) {
  if (href === '/about') return 'https://qbitforcequantum.com/'
  if (href === '/resources') return '/#resources'
  if (href === '/institutions') return '/enquiry'
  return href
}

function pick(admin, fallback) {
  if (admin == null) return fallback
  if (Array.isArray(admin)) return admin.length ? admin : fallback
  if (typeof admin === 'object') return Object.keys(admin).length ? { ...fallback, ...admin } : fallback
  return admin || fallback
}

function Wrap({ children, className = '' }) {
  return <div className={`page-gutter mx-auto w-full ${className}`}>{children}</div>
}

function Icon({ name, className = 'h-5 w-5' }) {
  const common = { className, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }
  switch (name) {
    case 'verified':
      return (
        <svg {...common}>
          <path d="M12 3 14.5 5.5 18 5l.5 3.5L21 12l-2.5 3.5L18 19l-3.5-.5L12 21l-2.5-2.5L6 19l-.5-3.5L3 12l2.5-3.5L6 5l3.5.5Z" />
          <path d="m8.5 12 2.2 2.2 4.8-4.8" />
        </svg>
      )
    case 'thermostat':
      return (
        <svg {...common}>
          <path d="M10 14.5V6a2 2 0 1 1 4 0v8.5a3.5 3.5 0 1 1-4 0Z" />
          <path d="M12 10v6" />
        </svg>
      )
    case 'menu_book':
      return (
        <svg {...common}>
          <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5" />
          <path d="M4 5.5V21" />
        </svg>
      )
    case 'account_balance':
      return (
        <svg {...common}>
          <path d="M3 10 12 4l9 6" />
          <path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18" />
        </svg>
      )
    case 'precision_manufacturing':
      return (
        <svg {...common}>
          <rect x="3" y="10" width="8" height="8" rx="1" />
          <path d="M11 14h4l3-4h3M15 10V6h4" />
        </svg>
      )
    case 'calendar_month':
      return (
        <svg {...common}>
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M8 3v4M16 3v4M3 10h18" />
        </svg>
      )
    case 'description':
      return (
        <svg {...common}>
          <path d="M7 3h7l5 5v13H7z" />
          <path d="M14 3v5h5M9 13h6M9 17h6" />
        </svg>
      )
    case 'analytics':
      return (
        <svg {...common}>
          <path d="M4 19V5M4 19h16" />
          <path d="M8 15v-4M12 15V8M16 15v-6" />
        </svg>
      )
    case 'groups':
      return (
        <svg {...common}>
          <circle cx="9" cy="8" r="3" />
          <path d="M3 19a6 6 0 0 1 12 0" />
          <circle cx="17" cy="9" r="2.4" />
          <path d="M16 19a5 5 0 0 1 5-4.5" />
        </svg>
      )
    case 'laptop_chromebook':
      return (
        <svg {...common}>
          <rect x="4" y="5" width="16" height="11" rx="1.5" />
          <path d="M2 19h20" />
        </svg>
      )
    case 'play_circle':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="m10 9 6 3-6 3z" />
        </svg>
      )
    case 'quiz':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M9.5 9a2.5 2.5 0 1 1 3.4 2.3c-.8.4-1.4 1-1.4 1.9M12 17h.01" />
        </svg>
      )
    case 'trending_up':
      return (
        <svg {...common}>
          <path d="M4 16 10 10l4 4 6-7" />
          <path d="M15 7h5v5" />
        </svg>
      )
    case 'qr_code_2':
      return (
        <svg {...common}>
          <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z" />
          <path d="M14 14h2v2h-2zM18 14h2v6h-2zM14 18h2v2h-2z" />
        </svg>
      )
    case 'domain':
      return (
        <svg {...common}>
          <path d="M4 20V6l8-3 8 3v14" />
          <path d="M9 20v-6h6v6M8 9h.01M12 9h.01M16 9h.01M8 13h.01M16 13h.01" />
        </svg>
      )
    case 'co_present':
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="12" rx="1.5" />
          <circle cx="9" cy="9" r="2" />
          <path d="M6 14c.6-1.6 1.8-2.4 3-2.4s2.4.8 3 2.4M14 8h4M14 11h4M8 20h8" />
        </svg>
      )
    case 'school':
      return (
        <svg {...common}>
          <path d="m3 10 9-5 9 5-9 5z" />
          <path d="M7 12.5V17c2 1.4 4 2 5 2s3-.6 5-2v-4.5" />
        </svg>
      )
    case 'download':
      return (
        <svg {...common}>
          <path d="M12 4v11M7 11l5 5 5-5M5 20h14" />
        </svg>
      )
    case 'arrow_forward':
      return (
        <svg {...common}>
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      )
    case 'notifications':
      return (
        <svg {...common}>
          <path d="M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 1.5 5.5H4.5S6 13 6 9Z" />
          <path d="M10 19a2 2 0 0 0 4 0" />
        </svg>
      )
    case 'picture_as_pdf':
    case 'article':
      return (
        <svg {...common}>
          <path d="M7 3h7l5 5v13H7z" />
          <path d="M14 3v5h5M9 13h6M9 17h4" />
        </svg>
      )
    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" />
        </svg>
      )
  }
}

const heroFocus =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal focus-visible:ring-offset-2 focus-visible:ring-offset-navy-deep'

function HeroArrow() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 17 17 7" />
      <path d="M9 7h8v8" />
    </svg>
  )
}

function HomeHero() {
  const launchSoon = useComingSoon(LAUNCH_MESSAGE)
  return (
    <section id="home-hero" className="relative h-[100vh] overflow-hidden">
      <img
        src={heroBench}
        alt="QBench glass-enclosed workstation with a laser cutting a resonator and a measurement instrument showing a resonance curve"
        width={1024}
        height={576}
        fetchPriority="high"
        loading="eager"
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover object-[70%_center] md:object-[75%_center]"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-[rgba(10,19,107,0.85)] md:hidden"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 hidden md:block"
        style={{
          background:
            'linear-gradient(to right, rgba(10,19,107,0.94) 0%, rgba(10,19,107,0.70) 40%, rgba(10,19,107,0.15) 75%, transparent 100%)',
        }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 hidden md:block"
        style={{ background: 'linear-gradient(to top, rgba(10,19,107,0.75) 0%, transparent 35%)' }}
        aria-hidden="true"
      />

      <div className="page-gutter relative z-10 mx-auto flex h-full w-full flex-col justify-center pb-8 pt-[calc(var(--site-header-offset)+1.5rem)]">
        <div className="max-w-[600px]">
          <p className="flex items-center gap-2 text-[12px] font-bold tracking-wide text-on-navy-mute">
            <span className="inline-block h-2 w-2 rounded-full bg-signal" aria-hidden="true" />
            QBENCH SERIES BY QBIT FORCE
          </p>
          <h1 className="mt-4 font-display text-[36px] font-bold leading-tight tracking-tight text-white md:text-[56px] lg:text-[64px]">
            Bring hands-on hardware training to your lab.
          </h1>
          <p className="mt-4 text-[18px] leading-7 text-on-navy-mute">
            Students design, simulate, fabricate, package and measure real microwave hardware, at room temperature, in any ordinary teaching lab.
          </p>
          <div className="mt-6 flex flex-col items-stretch gap-3 md:flex-row md:items-center">
            <Link to={{ pathname: '/', hash: '#courses' }} className={`group inline-flex w-full items-center gap-2 no-underline md:w-auto ${heroFocus}`}>
              <span className="inline-flex h-12 flex-1 items-center justify-center rounded-full bg-signal px-6 text-base font-semibold text-white md:flex-none">
                Explore QBench courses
              </span>
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-signal">
                <span className="motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:rotate-45">
                  <HeroArrow />
                </span>
              </span>
            </Link>
            <Link
              to="/enquiry"
              className={`inline-flex h-12 w-full items-center justify-center rounded-full border border-white/60 px-6 text-base font-semibold text-white no-underline hover:bg-white/10 md:w-auto ${heroFocus}`}
            >
              Request a demo
            </Link>
          </div>
          <p className="mt-4 text-[14px] text-on-navy-mute">
            Already enquired and have your login details?{' '}
            <Link to="/login" onClick={launchSoon} className={`text-white no-underline hover:underline ${heroFocus}`}>
              Sign in to access your courses →
            </Link>
          </p>
        </div>
      </div>
    </section>
  )
}

function SimulateGraphic({ className = 'h-full w-full text-navy' }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 200 140" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M20 35 H180" strokeOpacity="0.3" />
      <path d="M20 105 H180" strokeOpacity="0.3" />
      <path d="M25 40 C65 40, 80 40, 92 98 C98 122, 102 122, 108 98 C120 40, 135 40, 175 40" strokeWidth="2.5" />
      <circle cx="100" cy="116" r="4" className="text-signal" fill="currentColor" stroke="none" />
    </svg>
  )
}

const HOME_SERIES = ['q-bench', 'qbench-sens', 'qbench-comm']

const WORKFLOW_ART = {
  Design: { src: workflowDesign, alt: 'Meander resonator layout on a gridded design board' },
  Simulate: { src: workflowSimulate, alt: 'Simulated resonator board with a resonance curve' },
  Fabricate: { src: workflowFabricate, alt: 'Laser cutting a meander resonator into a board' },
  Package: { src: workflowPackage, alt: 'Shielded enclosure being fitted over a resonator board' },
  Measure: { src: workflowMeasure, alt: 'Resonator on the bench connected to a vector network analyzer' },
}

// Old placeholder paths that saved admin content may still hold; they are swapped for the local art.
const DEFAULT_WORKFLOW_IMAGES = new Set([
  '/images/tier-spark.jpg',
  '/images/bench-poster.jpg',
  '/images/tier-build.jpg',
  '/images/tier-score.jpg',
])

const HOME_COURSE_ART = {
  'q-bench': { src: resonatorCourse, alt: 'Gold resonator module in a Qbitforce acrylic display case', width: 1024, height: 768 },
  'qbench-sens': { src: sensCourse, alt: 'QBench-Sens carrier board with a loop probe over the copper line', width: 2115, height: 1525 },
  'qbench-comm': { src: commCourse, alt: 'Two QBench-Comm boards exchanging a wireless link', width: 1989, height: 1505 },
}

const HOME_COURSE_STATUS = {
  'q-bench': 'AVAILABLE',
  'qbench-sens': 'COMING_SOON',
  'qbench-comm': 'COMING_SOON',
}

const FALLBACK_SERIES = HOME_SERIES.map((slug, index) => ({
  slug,
  seriesNumber: index + 1,
  seriesStatus: HOME_COURSE_STATUS[slug],
}))

function CoursePlaceholder() {
  return (
    <svg aria-hidden="true" className="h-16 w-24 text-[#8A93B5]" viewBox="0 0 120 64" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="8" y="10" width="104" height="44" rx="6" strokeDasharray="4 4" />
      <circle cx="40" cy="32" r="8" />
      <circle cx="80" cy="32" r="8" />
      <path d="M48 32h24" />
    </svg>
  )
}

const courseFocus =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal focus-visible:ring-offset-2'

export function HomePage() {
  const coursesQuery = usePublicCourses()
  const pageQuery = useSitePage('home')
  const resourcesQuery = useSiteResources()
  const content = pageQuery.data?.content ?? {}
  const launchSoon = useComingSoon(LAUNCH_MESSAGE)
  const resourceSoon = useComingSoon(RESOURCE_MESSAGE)

  useEffect(() => {
    document.title = 'QBench Learning — Hands-on Microwave Hardware Labs by QBIT FORCE'
    const desc = document.querySelector('meta[name="description"]')
    if (desc) {
      desc.setAttribute(
        'content',
        'Students design, simulate, fabricate, package and measure real microwave hardware, at room temperature, in any ordinary teaching lab.',
      )
    }
  }, [])

  const trust = pick(content.trustStrip, HOME_DEFAULTS.trustStrip)
  const workflow = pick(content.workflow, HOME_DEFAULTS.workflow)
  const teachingLab = pick(content.teachingLab, HOME_DEFAULTS.teachingLab)
  const portal = pick(content.portal, HOME_DEFAULTS.portal)
  const resourcesIntro = pick(content.resourcesIntro, HOME_DEFAULTS.resourcesIntro)
  const finalCta = pick(content.finalCta, HOME_DEFAULTS.finalCta)
  const publishedResources = resourcesQuery.data ?? []
  const resourceCards = publishedResources.length
    ? publishedResources.slice(0, 3).map((r) => ({
        kind: r.resourceType || 'Resource',
        title: r.title,
        text: r.description || r.summary || '',
        href: pageHref(r.fileUrl || r.externalUrl || '/#resources'),
        action: r.fileUrl ? 'Download' : 'Read',
        download: Boolean(r.fileUrl),
        external: Boolean(r.externalUrl),
      }))
    : pick(content.resourceCards, HOME_DEFAULTS.resourceCards)

  const series = useMemo(() => {
    const live = new Map(sortBySeriesNumber(coursesQuery.data).map((course) => [course.slug, course]))
    return HOME_SERIES.map((slug, index) => live.get(slug) || FALLBACK_SERIES[index])
  }, [coursesQuery.data])

  const workflowSteps = workflow.steps || HOME_DEFAULTS.workflow.steps
  const teachingItems = teachingLab.items || HOME_DEFAULTS.teachingLab.items
  const portalFeatures = portal.features || HOME_DEFAULTS.portal.features

  return (
    <div className="bg-surface text-ink">
      <HomeHero />

      {trust?.length > 0 && (
        <section className="border-b border-line bg-surface">
          <Wrap className="grid grid-cols-1 gap-6 py-8 sm:grid-cols-2 lg:grid-cols-4">
            {trust.map((item) => (
              <div key={item.text} className="flex items-center gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-card text-navy">
                  <Icon name={item.icon || 'verified'} />
                </div>
                <span className="text-sm font-medium text-ink">{item.text}</span>
              </div>
            ))}
          </Wrap>
        </section>
      )}

      <section id="courses" className="border-b border-line bg-card py-12 lg:py-[88px]">
        <span id="qbench-family" className="sr-only" />
        <Wrap>
          <div className="grid items-stretch gap-8 lg:grid-cols-[minmax(240px,0.85fr)_minmax(0,1.6fr)] lg:gap-10">
            <div className="flex flex-col">
              <p className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.14em] text-navy">
                <span className="inline-block h-2 w-2 rounded-full bg-signal" aria-hidden="true" />
                QBench courses
              </p>
              <h2 className="mt-4 font-display text-[52px] font-bold leading-[1.08] tracking-tight text-navy sm:text-[64px] lg:text-[76px]">
                Design.
                <br />
                Fabricate.
                <br />
                Measure.
              </h2>
              <p className="mt-5 max-w-sm text-[16px] leading-7 text-mute">
                Modular room-temperature labs that take students from first microwave resonators to sensing and communication.
              </p>
              <div className="mt-6 flex min-h-12 items-stretch overflow-hidden rounded-2xl bg-surface lg:mt-auto">
                <span className="flex flex-1 items-center px-4 text-sm font-medium text-ink">Course 01 · QBench-Resonator</span>
                <Link
                  to="/courses/q-bench"
                  onClick={launchSoon}
                  className="inline-flex items-center bg-navy px-5 text-sm font-semibold text-white no-underline hover:bg-navy-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-signal"
                >
                  Explore
                </Link>
              </div>
            </div>

            <div>
              <div className="mb-4 flex justify-end">
                <Link to="/courses" onClick={launchSoon} className={`inline-flex items-center gap-1 text-sm font-semibold text-navy no-underline hover:text-navy-deep ${courseFocus}`}>
                  View all QBench labs
                  <Icon name="arrow_forward" className="h-4 w-4" />
                </Link>
              </div>
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1.45fr_1fr_1fr]">
              {series.map((course) => {
                const copy = SERIES_CARD_COPY[course.slug] || {}
                const art = HOME_COURSE_ART[course.slug]
                const available = HOME_COURSE_STATUS[course.slug] === 'AVAILABLE'
                const href = available ? `/courses/${course.slug}` : '/enquiry'
                return (
                  <li key={course.slug} className={course.slug === 'q-bench' ? 'sm:col-span-2 lg:col-span-1' : undefined}>
                    <Link
                      to={href}
                      onClick={launchSoon}
                      className={`relative flex h-[340px] flex-col overflow-hidden rounded-[22px] no-underline lg:h-[380px] ${courseFocus} ${
                        art || available ? 'bg-navy-deep text-white' : 'bg-surface text-ink'
                      }`}
                    >
                      {art ? (
                        <img
                          src={art.src}
                          alt={art.alt}
                          width={art.width}
                          height={art.height}
                          loading="lazy"
                          className={`absolute inset-0 h-full w-full object-cover object-center ${
                            course.slug === 'qbench-comm' ? 'lg:object-[35%_center]' : ''
                          }`}
                        />
                      ) : (
                        <span className="absolute inset-0 grid place-items-center">
                          <CoursePlaceholder />
                        </span>
                      )}
                      {art && <span className="absolute inset-0 bg-[linear-gradient(to_top,rgba(10,19,107,0.62)_0%,rgba(10,19,107,0.16)_28%,transparent_52%)]" aria-hidden="true" />}
                      <span className="relative flex items-start justify-between gap-2 p-3">
                        {course.slug === 'q-bench' ? (
                          <span className="shrink-0 whitespace-nowrap rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-ink">Course 01</span>
                        ) : (
                          <span />
                        )}
                        <span className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${available ? 'bg-success text-white' : 'bg-white text-mute'}`}>
                          {available ? 'Available' : 'Coming soon'}
                        </span>
                      </span>
                      <span className="relative mt-auto flex items-end justify-between gap-2 p-4">
                        <span>
                          <h3 className={`font-display text-lg font-bold leading-tight ${art || available ? 'text-white' : 'text-ink'}`}>
                            {copy.title || course.title}
                          </h3>
                          <span className={`mt-1 block text-[12px] leading-4 ${art || available ? 'text-on-navy-mute' : 'text-mute'}`}>
                            {copy.line}
                          </span>
                        </span>
                        {course.slug === 'q-bench' && (
                          <span className="shrink-0 text-right">
                            <span className="block font-display text-2xl font-bold leading-none text-white">14</span>
                            <span className="mt-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-on-navy-mute">Weeks</span>
                          </span>
                        )}
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
            </div>
          </div>
        </Wrap>
      </section>

      <section id="how-it-works" className="bg-surface py-12 lg:py-[88px]">
        <Wrap>
          <div className="mb-8 flex max-w-3xl flex-col">
            <p className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.14em] text-navy">
              <span className="inline-block h-2 w-2 rounded-full bg-signal" aria-hidden="true" />
              How it works
            </p>
            <h2 className="mt-4 font-display text-[40px] font-bold leading-[1.05] tracking-tight text-navy lg:text-[56px]">
              {workflow.title}
            </h2>
            <p className="mt-4 text-[18px] leading-7 text-mute text-pretty">{workflow.text}</p>
          </div>
          <ol className="grid grid-cols-1 gap-5 lg:grid-cols-5 lg:gap-3">
            {workflowSteps.map((step, i) => {
              const localArt = !step.imageUrl || DEFAULT_WORKFLOW_IMAGES.has(step.imageUrl) ? WORKFLOW_ART[step.title] : null
              const imageSrc = localArt?.src || step.imageUrl
              const last = i === workflowSteps.length - 1
              return (
                <li key={step.title || i} className="relative grid grid-cols-[2.25rem_minmax(0,1fr)] items-stretch gap-x-3 lg:flex lg:flex-col">
                  <div className="relative flex h-full justify-center lg:mb-4 lg:h-auto lg:w-full">
                    {!last && (
                      <span
                        className="absolute left-1/2 top-9 bottom-[-1.25rem] w-0 -translate-x-1/2 border-l-2 border-dotted border-navy/45 lg:top-[1.125rem] lg:bottom-auto lg:h-0 lg:w-[calc(100%+0.75rem)] lg:translate-x-0 lg:border-l-0 lg:border-t-2"
                        aria-hidden="true"
                      >
                        <span className="workflow-bead" style={{ animationDelay: `${i * 0.35}s` }} />
                      </span>
                    )}
                    <span className="relative z-10 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-navy font-display text-sm font-bold text-white ring-4 ring-surface">
                      {i + 1}
                    </span>
                  </div>
                  <article className="flex h-full min-w-0 flex-col overflow-hidden rounded-[22px] border border-line bg-card shadow-[0_18px_40px_-16px_rgb(11_18_64_/_0.42)]">
                    {imageSrc ? (
                      <img
                        src={imageSrc}
                        alt={localArt?.alt || ''}
                        width={1024}
                        height={768}
                        loading="lazy"
                        className="aspect-[4/3] w-full object-cover"
                      />
                    ) : (
                      <div className="flex aspect-[4/3] items-center justify-center bg-navy-deep p-4">
                        <SimulateGraphic className="h-full w-full text-on-navy-mute" />
                      </div>
                    )}
                    <div className="flex flex-1 flex-col gap-1.5 p-4">
                      <h3 className="font-display text-lg font-bold leading-tight text-ink">{step.title}</h3>
                      <p className="text-sm leading-5 text-mute">{step.text}</p>
                    </div>
                  </article>
                </li>
              )
            })}
          </ol>
        </Wrap>
      </section>

      <section id="teaching-lab" className="border-y border-line bg-card py-12 lg:py-[88px]">
        <Wrap>
          <div className="mb-8 flex max-w-2xl flex-col gap-2">
            <h2 className="font-display text-[28px] font-bold leading-[34px] tracking-[-0.4px] text-navy lg:text-[40px] lg:leading-[46px]">
              {teachingLab.title}
            </h2>
            <p className="text-[18px] leading-7 text-mute">{teachingLab.text}</p>
          </div>
          <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {teachingItems.map((item) => (
              <li key={item.title} className="flex items-start gap-4 rounded-[20px] border border-line bg-surface p-6">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-soft text-navy">
                  <Icon name={item.icon || 'description'} className="h-7 w-7" />
                </div>
                <div className="flex flex-col gap-1">
                  <h3 className="text-lg font-semibold text-ink">{item.title}</h3>
                  <p className="text-sm text-mute">{item.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </Wrap>
      </section>

      <section id="online-portal" className="bg-surface py-12 lg:py-[88px]">
        <Wrap>
          <div className="mb-8 flex max-w-3xl flex-col">
            <p className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.14em] text-navy">
              <span className="inline-block h-2 w-2 rounded-full bg-signal" aria-hidden="true" />
              Online portal
            </p>
            <h2 className="mt-4 font-display text-[40px] font-bold leading-[1.05] tracking-tight text-navy lg:text-[56px]">
              {portal.title}
            </h2>
            <p className="mt-4 text-[18px] leading-7 text-mute text-pretty">{portal.text}</p>
          </div>
          <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,0.75fr)] lg:gap-10">
            <img
              src={!portal.imageUrl || portal.imageUrl === '/images/tier-score.jpg' ? portalLaptop : portal.imageUrl}
              alt="Laptop showing the QBench online portal, with course modules and the EM simulation lesson"
              width={1024}
              height={576}
              loading="lazy"
              className="h-auto w-full"
            />
            <div className="flex flex-col gap-6">
              <ul className="flex flex-col gap-3">
                {portalFeatures.map((feature) => (
                  <li key={feature.text} className="flex items-center gap-4 rounded-[18px] border border-line bg-card px-4 py-3 shadow-[0_18px_40px_-16px_rgb(11_18_64_/_0.42)]">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-soft text-navy">
                      <Icon name={feature.icon || 'play_circle'} />
                    </span>
                    <span className="text-base font-medium text-ink">{feature.text}</span>
                  </li>
                ))}
              </ul>
              <div>
                <Link
                  to="/login"
                  onClick={launchSoon}
                  className="inline-flex h-12 items-center justify-center rounded-full bg-navy px-6 text-base font-semibold text-white no-underline hover:bg-navy-deep"
                >
                  Sign in
                </Link>
              </div>
            </div>
          </div>
        </Wrap>
      </section>

      <section id="resources" className="border-y border-line bg-card py-12 lg:py-[88px]">
        <Wrap>
          <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="flex max-w-2xl flex-col gap-2">
              <h2 className="font-display text-[28px] font-bold leading-[34px] text-navy lg:text-[40px] lg:leading-[46px]">
                {resourcesIntro.title}
              </h2>
              <p className="text-[18px] leading-7 text-mute">{resourcesIntro.text}</p>
            </div>
            <Link to="/#resources" className="inline-flex shrink-0 items-center gap-1 text-base font-semibold text-navy no-underline hover:text-navy-deep">
              <span>All resources</span>
              <Icon name="arrow_forward" className="h-[18px] w-[18px]" />
            </Link>
          </div>
          <ul className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-3">
            {resourceCards.map((card) => {
              const href = pageHref(card.href)
              const inner = (
                <>
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-bold uppercase tracking-[0.96px] text-navy">{card.kind}</span>
                      <span className="text-mute">
                        <Icon name={card.download ? 'picture_as_pdf' : 'article'} />
                      </span>
                    </div>
                    <h3 className="font-display text-xl font-bold text-ink">{card.title}</h3>
                    {card.text && <p className="text-base leading-[25px] text-mute">{card.text}</p>}
                  </div>
                  <span className="inline-flex items-center gap-1 text-sm font-medium text-navy">
                    {card.download && <Icon name="download" className="h-4 w-4" />}
                    <span>{card.action}</span>
                    {!card.download && <Icon name="arrow_forward" className="h-4 w-4" />}
                  </span>
                </>
              )
              const className =
                'flex h-full flex-col justify-between gap-6 rounded-[20px] border border-line bg-surface p-6 no-underline'
              return (
                <li key={card.title} className="h-full">
                  {card.external || href?.startsWith('http') ? (
                    <a href={href} target="_blank" rel="noopener noreferrer" onClick={resourceSoon} className={className}>
                      {inner}
                    </a>
                  ) : href?.startsWith('/api') || (card.download && href?.includes('.')) ? (
                    <a href={href} onClick={resourceSoon} className={className}>
                      {inner}
                    </a>
                  ) : (
                    <Link to={href || '/#resources'} onClick={resourceSoon} className={className}>
                      {inner}
                    </Link>
                  )}
                </li>
              )
            })}
          </ul>
        </Wrap>
      </section>

      <section id="request-demo" className="bg-navy-deep py-12 lg:py-[88px]">
        <Wrap>
          <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
            <div className="flex max-w-2xl flex-col gap-4">
              <h2 className="font-display text-[28px] font-bold leading-[34px] text-white lg:text-[40px] lg:leading-[46px] text-balance">
                {finalCta.headline}
              </h2>
              {finalCta.text && <p className="text-[18px] leading-7 text-on-navy-mute text-pretty">{finalCta.text}</p>}
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-4">
              <Link
                to="/contact?type=DEMO"
                className="inline-flex h-12 items-center justify-center rounded-full bg-card px-8 text-base font-semibold text-navy no-underline hover:bg-soft"
              >
                Request a demo
              </Link>
              <Link
                to="/login"
                onClick={launchSoon}
                className="inline-flex h-12 items-center justify-center rounded-full border border-on-navy-mute px-8 text-base font-semibold text-white no-underline hover:bg-navy"
              >
                Sign in
              </Link>
            </div>
          </div>
        </Wrap>
      </section>
    </div>
  )
}
