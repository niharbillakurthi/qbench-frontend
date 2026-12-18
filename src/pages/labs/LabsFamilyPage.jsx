import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Container } from '../../shared/components/Container'
import { usePublicCourses } from '../../api/queries'

export default function LabsFamilyPage() {
  const courses = usePublicCourses()

  useEffect(() => {
    document.title = 'QBench labs · QbitForce'
    return () => {
      document.title = 'Q Bench Learning · QbitForce'
    }
  }, [])

  const labs = courses.data ?? []

  return (
    <div className="page-under-header bg-card">
      <Container className="band">
        <p className="label-signal">QBench labs</p>
        <h1 className="mt-3 font-display text-[clamp(32px,5vw,48px)] font-bold tracking-[-0.02em] text-navy">
          Hardware training kits for teaching labs
        </h1>
        <p className="mt-4 max-w-2xl text-[17px] leading-7 text-mute">
          Explore the QBench product family — turnkey benches, curricula and the online learning portal.
        </p>

        <ul className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {labs.map((lab) => (
            <li key={lab.id}>
              <Link
                to={`/labs/${lab.slug}`}
                className="group block overflow-hidden rounded-2xl border border-line bg-surface no-underline transition hover:border-navy/25"
              >
                <div className="aspect-[16/10] overflow-hidden bg-soft">
                  {lab.coverImageUrl ? (
                    <img
                      src={lab.coverImageUrl}
                      alt=""
                      width={400}
                      height={250}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                      loading="lazy"
                    />
                  ) : (
                    <div className="grid h-full place-items-center font-display text-sm font-bold text-navy/35">{lab.title}</div>
                  )}
                </div>
                <div className="p-5">
                  <span className="text-[11px] font-bold tracking-wide text-signal uppercase">
                    {lab.seriesStatus === 'COMING_SOON' ? 'Coming soon' : 'Available'}
                  </span>
                  <h2 className="mt-1 font-display text-xl font-semibold text-navy">{lab.title}</h2>
                  <p className="mt-2 line-clamp-2 text-[15px] text-mute">{lab.tagline || lab.shortLine || lab.description}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>

        {!courses.isLoading && labs.length === 0 && (
          <p className="mt-10 text-mute">No labs published yet.</p>
        )}
      </Container>
    </div>
  )
}
