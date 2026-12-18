import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Container } from '../../shared/components/Container'
import { useCourseTree, usePublicCourses } from '../../api/queries'
import { CourseSkeleton } from '../../shared/components/Skeleton'

const SUBNAV = [
  { id: 'overview', label: 'Overview' },
  { id: 'included', label: "What's included" },
  { id: 'experiments', label: 'Experiments' },
  { id: 'curriculum', label: 'Curriculum' },
  { id: 'specs', label: 'Specs' },
  { id: 'downloads', label: 'Downloads' },
]

function formatBytes(n) {
  if (n == null || Number.isNaN(Number(n))) return null
  const v = Number(n)
  if (v < 1024) return `${v} B`
  if (v < 1024 * 1024) return `${(v / 1024).toFixed(1)} KB`
  return `${(v / (1024 * 1024)).toFixed(1)} MB`
}

function scrollToId(id) {
  const el = document.getElementById(id)
  if (!el) return
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
}

export default function LabProductPage() {
  const { slug } = useParams()
  const { data: course, isLoading, isError } = useCourseTree(slug)
  const allLabs = usePublicCourses()
  const [active, setActive] = useState('overview')

  useEffect(() => {
    if (course?.title) {
      document.title = `${course.title} · QbitForce`
      const desc = document.querySelector('meta[name="description"]')
      if (desc) {
        desc.setAttribute('content', course.tagline || course.shortLine || course.description || course.title)
      }
    }
    return () => {
      document.title = 'Q Bench Learning · QbitForce'
    }
  }, [course])

  useEffect(() => {
    const ids = SUBNAV.map((s) => s.id)
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]
        if (visible?.target?.id) setActive(visible.target.id)
      },
      { rootMargin: '-30% 0px -55% 0px', threshold: [0.1, 0.4] },
    )
    ids.forEach((id) => {
      const el = document.getElementById(id)
      if (el) io.observe(el)
    })
    return () => io.disconnect()
  }, [course?.id])

  const related = useMemo(() => {
    const ids = Array.isArray(course?.relatedLabIds) ? course.relatedLabIds : []
    const list = allLabs.data ?? []
    if (!ids.length) return list.filter((l) => l.slug !== slug).slice(0, 3)
    return ids.map((id) => list.find((l) => l.id === id)).filter(Boolean)
  }, [course, allLabs.data, slug])

  if (isLoading) return <CourseSkeleton />
  if (isError || !course) {
    return (
      <div className="page-under-header bg-card">
        <Container className="band">
          <h1 className="font-display text-3xl font-bold text-navy">Lab not found</h1>
          <Link to="/labs" className="mt-4 inline-block font-semibold text-navy">
            ← All labs
          </Link>
        </Container>
      </div>
    )
  }

  const comingSoon = course.seriesStatus === 'COMING_SOON'
  const heroSrc = course.heroImageUrl || course.coverImageUrl
  const included = Array.isArray(course.includedItems) ? course.includedItems : []
  const experiments = Array.isArray(course.experiments) ? course.experiments : []
  const specs = Array.isArray(course.productSpecs) ? course.productSpecs : []
  const downloads = Array.isArray(course.productDownloads) ? course.productDownloads : []
  const journey = Array.isArray(course.journey) ? course.journey : []
  const tourHref = course.benchTourUrl?.startsWith('http') ? course.benchTourUrl : course.benchTourUrl || '/bench-tour'

  if (comingSoon) {
    return (
      <div className="page-under-header bg-card">
        <Container className="band grid gap-10 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="label-signal">Coming soon</p>
            <h1 className="mt-3 font-display text-[clamp(32px,5vw,52px)] font-bold text-navy">{course.title}</h1>
            <p className="mt-4 text-[18px] text-mute">{course.tagline || course.shortLine || course.description}</p>
            <Link
              to={`/contact?type=DEMO&course=${encodeURIComponent(slug)}`}
              className="mt-8 inline-flex min-h-11 items-center rounded-full bg-navy px-5 text-[15px] font-semibold text-white no-underline"
            >
              Notify me / Request info
            </Link>
          </div>
          <div className="overflow-hidden rounded-2xl border border-line bg-soft">
            {heroSrc ? (
              <img src={heroSrc} alt="" width={680} height={425} className="aspect-[16/10] w-full object-cover" />
            ) : (
              <div className="grid aspect-[16/10] place-items-center font-display text-lg font-bold text-navy/30">{course.title}</div>
            )}
          </div>
        </Container>
      </div>
    )
  }

  return (
    <div className="page-under-header bg-card">
      <section className="border-b border-line bg-surface">
        <Container className="grid gap-10 py-12 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="label-signal">QBench labs</p>
            <h1 className="mt-3 font-display text-[clamp(32px,5vw,52px)] font-bold tracking-[-0.02em] text-navy">{course.title}</h1>
            <p className="mt-4 text-[18px] leading-7 text-mute">{course.tagline || course.shortLine || course.description}</p>
            {(course.productTag || course.audience) && (
              <div className="mt-4 flex flex-wrap gap-2">
                {course.productTag && (
                  <span className="rounded-full border border-line bg-card px-3 py-1 text-[12px] font-semibold text-navy">{course.productTag}</span>
                )}
                {course.audience && (
                  <span className="rounded-full border border-line bg-card px-3 py-1 text-[12px] font-semibold text-navy">{course.audience}</span>
                )}
                {course.durationWeeks && (
                  <span className="rounded-full border border-line bg-card px-3 py-1 text-[12px] font-semibold text-navy">{course.durationWeeks} weeks</span>
                )}
              </div>
            )}
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to={`/contact?type=QUOTE&course=${encodeURIComponent(slug)}`}
                className="inline-flex min-h-11 items-center rounded-full bg-navy px-5 text-[15px] font-semibold text-white no-underline"
              >
                Request a quote
              </Link>
              <Link
                to="/#resources"
                className="inline-flex min-h-11 items-center rounded-full border border-line bg-card px-5 text-[15px] font-semibold text-navy no-underline"
              >
                Download brochure
              </Link>
            </div>
            {course.benchTourUrl && (
              <a href={tourHref} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex text-[15px] font-semibold text-navy no-underline hover:underline">
                Tour the hardware ↗
              </a>
            )}
          </div>
          <div className="overflow-hidden rounded-2xl border border-line bg-soft">
            {course.heroVideoUrl ? (
              <video className="aspect-[16/10] w-full object-cover" controls playsInline poster={heroSrc || undefined} width={680} height={425}>
                <source src={course.heroVideoUrl} />
              </video>
            ) : heroSrc ? (
              <img src={heroSrc} alt="" width={680} height={425} className="aspect-[16/10] w-full object-cover" />
            ) : (
              <div className="grid aspect-[16/10] place-items-center font-display text-lg font-bold text-navy/30">{course.title}</div>
            )}
          </div>
        </Container>
      </section>

      <div className="sticky z-20 border-b border-line bg-card/95 backdrop-blur" style={{ top: 'var(--site-header-offset)' }}>
        <Container>
          <nav aria-label="On this page" className="flex h-12 items-stretch gap-1 overflow-x-auto">
            {SUBNAV.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => scrollToId(tab.id)}
                className={`relative shrink-0 px-3 text-[14px] font-semibold ${active === tab.id ? 'text-navy' : 'text-mute hover:text-navy'}`}
              >
                {tab.label}
                {active === tab.id && <span className="absolute inset-x-2 bottom-0 h-0.5 bg-signal" />}
              </button>
            ))}
          </nav>
        </Container>
      </div>

      <Container>
        {(course.overviewText || course.overviewMediaUrl) && (
          <section id="overview" className="band scroll-mt-40 grid gap-8 lg:grid-cols-2 lg:items-center">
            <div>
              <h2 className="font-display text-3xl font-bold text-navy">Overview</h2>
              <p className="mt-4 whitespace-pre-line text-[17px] leading-7 text-mute">{course.overviewText || course.description}</p>
            </div>
            {course.overviewMediaUrl && (
              <div className="overflow-hidden rounded-2xl border border-line">
                <img src={course.overviewMediaUrl} alt="" width={640} height={400} loading="lazy" className="aspect-[16/10] w-full object-cover" />
              </div>
            )}
          </section>
        )}

        {included.length > 0 && (
          <section id="included" className="band scroll-mt-40 border-t border-line">
            <h2 className="font-display text-3xl font-bold text-navy">What&apos;s included</h2>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {included.map((item) => (
                <li key={item.title} className="rounded-2xl border border-line bg-surface p-5">
                  <h3 className="font-display text-lg font-semibold text-navy">{item.title}</h3>
                  {item.text && <p className="mt-2 text-[16px] text-mute">{item.text}</p>}
                </li>
              ))}
            </ul>
          </section>
        )}

        {experiments.length > 0 && (
          <section id="experiments" className="band scroll-mt-40 border-t border-line">
            <h2 className="font-display text-3xl font-bold text-navy">Experiments</h2>
            <ul className="mt-8 grid gap-4 md:grid-cols-2">
              {experiments.map((ex) => (
                <li key={ex.title} className="rounded-2xl border border-line bg-surface p-5">
                  <h3 className="font-display text-lg font-semibold text-navy">{ex.title}</h3>
                  {ex.text && <p className="mt-2 text-[16px] text-mute">{ex.text}</p>}
                  {Array.isArray(ex.tags) && ex.tags.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {ex.tags.map((tag) => (
                        <span key={tag} className="rounded-full bg-navy/5 px-2.5 py-1 text-[12px] font-semibold text-navy">
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {(journey.length > 0 || course.durationWeeks) && (
          <section id="curriculum" className="band scroll-mt-40 border-t border-line">
            <h2 className="font-display text-3xl font-bold text-navy">Curriculum</h2>
            <p className="mt-3 text-[17px] text-mute">{course.durationWeeks || 14}-week timeline from first layout to measured readout.</p>
            {journey.length > 0 && (
              <ol className="mt-8 grid gap-3">
                {journey.map((row, i) => (
                  <li key={row.title || i} className="rounded-2xl border border-line bg-surface px-5 py-4">
                    <p className="text-[12px] font-bold tracking-wide text-signal uppercase">{row.weeks || `Stage ${i + 1}`}</p>
                    <h3 className="mt-1 font-display text-lg font-semibold text-navy">{row.title}</h3>
                    {(row.body || row.text) && <p className="mt-1 text-[15px] text-mute">{row.body || row.text}</p>}
                  </li>
                ))}
              </ol>
            )}
          </section>
        )}

        {specs.length > 0 && (
          <section id="specs" className="band scroll-mt-40 border-t border-line">
            <h2 className="font-display text-3xl font-bold text-navy">Specs</h2>
            <div className="mt-8 overflow-hidden rounded-2xl border border-line">
              <table className="w-full text-left text-[15px]">
                <tbody>
                  {specs.map((row) => (
                    <tr key={row.label} className="border-b border-line last:border-0">
                      <th className="w-[40%] bg-surface px-4 py-3 font-semibold text-navy">{row.label}</th>
                      <td className="px-4 py-3 text-mute">{row.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {downloads.length > 0 && (
          <section id="downloads" className="band scroll-mt-40 border-t border-line">
            <h2 className="font-display text-3xl font-bold text-navy">Downloads</h2>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2">
              {downloads.map((d) => (
                <li key={d.title} className="rounded-2xl border border-line bg-surface p-5">
                  <h3 className="font-display text-lg font-semibold text-navy">{d.title}</h3>
                  {d.fileSizeBytes != null && <p className="mt-1 text-[13px] text-mute">{formatBytes(d.fileSizeBytes)}</p>}
                  <p className="mt-3 text-[14px] text-mute">Media id {d.mediaId} — publish via Resources for public download links.</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="band border-t border-line">
          <div className="rounded-2xl border border-line bg-surface p-6 md:p-8">
            <h2 className="font-display text-2xl font-bold text-navy">Online course</h2>
            <p className="mt-2 max-w-2xl text-[16px] text-mute">
              {course.shortLine || course.description || 'Learners use the Q-Bench Learning portal for lessons, quizzes and certificates.'}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/login" className="inline-flex min-h-11 items-center rounded-full bg-navy px-5 text-[15px] font-semibold text-white no-underline">
                Student login
              </Link>
              <Link
                to={`/enquiry?course=${encodeURIComponent(slug)}`}
                className="inline-flex min-h-11 items-center rounded-full border border-line bg-card px-5 text-[15px] font-semibold text-navy no-underline"
              >
                Enquire
              </Link>
              <Link to={`/courses/${slug}`} className="inline-flex min-h-11 items-center px-3 text-[15px] font-semibold text-navy no-underline hover:underline">
                Course overview
              </Link>
            </div>
          </div>
        </section>

        {related.length > 0 && (
          <section className="band border-t border-line">
            <h2 className="font-display text-3xl font-bold text-navy">Related labs</h2>
            <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((lab) => (
                <li key={lab.id}>
                  <Link to={`/labs/${lab.slug}`} className="group block overflow-hidden rounded-2xl border border-line no-underline">
                    <div className="aspect-[16/10] bg-soft">
                      {(lab.heroImageUrl || lab.coverImageUrl) && (
                        <img src={lab.heroImageUrl || lab.coverImageUrl} alt="" width={400} height={250} loading="lazy" className="h-full w-full object-cover transition group-hover:scale-[1.03]" />
                      )}
                    </div>
                    <div className="p-4">
                      <h3 className="font-display text-lg font-semibold text-navy">{lab.title}</h3>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </Container>

      <section className="band bg-navy text-white">
        <Container className="flex flex-wrap items-center justify-between gap-6">
          <div>
            <h2 className="font-display text-3xl font-bold">Bring {course.title} to your lab</h2>
            <p className="mt-2 text-white/75">Request a quote or book a demo with our team.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to={`/contact?type=QUOTE&course=${encodeURIComponent(slug)}`} className="inline-flex min-h-11 items-center rounded-full bg-white px-5 text-[15px] font-semibold text-navy no-underline">
              Request a quote
            </Link>
            <Link to="/contact?type=DEMO" className="inline-flex min-h-11 items-center rounded-full border border-white/40 px-5 text-[15px] font-semibold text-white no-underline">
              Request a demo
            </Link>
          </div>
        </Container>
      </section>
    </div>
  )
}
