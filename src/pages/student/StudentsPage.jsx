import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Container } from '../../shared/components/Container'
import { useSitePage } from '../../api/queries'

const ACCESS_WAYS = [
  {
    title: 'Via your college',
    text: 'If your institution holds a QBench licence, your faculty assigns you a seat — then sign in to the portal.',
  },
  {
    title: 'Individual enquiry',
    text: 'Request access yourself. Our team confirms enrolment and sends login instructions.',
  },
]

const COURSE_POINTS = [
  { title: 'Structured lessons', text: 'Modules that follow the same path as the bench labs.' },
  { title: 'Quizzes & progress', text: 'Check understanding as you go; your dashboard shows what is done.' },
  { title: 'Certificate with QR', text: 'Finish assessments to earn a certificate employers and colleges can verify.' },
]

export default function StudentsPage() {
  const page = useSitePage('students')
  const content = page.data?.content ?? {}

  useEffect(() => {
    document.title = 'For students · QbitForce'
    return () => {
      document.title = 'Q Bench Learning · QbitForce'
    }
  }, [])

  const points =
    Array.isArray(content.coursePoints) && content.coursePoints.length ? content.coursePoints : COURSE_POINTS
  const access = Array.isArray(content.accessWays) && content.accessWays.length ? content.accessWays : ACCESS_WAYS

  return (
    <div className="page-under-header bg-card">
      <section className="border-b border-line bg-surface">
        <Container className="band">
          <p className="label-signal">For students</p>
          <h1 className="mt-3 max-w-3xl font-display text-[clamp(32px,5vw,52px)] font-bold tracking-[-0.02em] text-navy">
            {content.hero?.headline || 'Learn on the bench and in the portal'}
          </h1>
          <p className="mt-4 max-w-2xl text-[18px] leading-7 text-mute">
            {content.hero?.text ||
              'Follow structured lessons, labs and quizzes. Finish with a verifiable certificate — access via your college or an individual enquiry.'}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/login" className="inline-flex min-h-11 items-center rounded-full bg-navy px-5 text-[15px] font-semibold text-white no-underline">
              Student login
            </Link>
            <Link to="/enquiry" className="inline-flex min-h-11 items-center rounded-full border border-line bg-card px-5 text-[15px] font-semibold text-navy no-underline">
              Request access
            </Link>
          </div>
        </Container>
      </section>

      <Container className="band">
        <h2 className="font-display text-3xl font-bold text-navy">How the online course works</h2>
        <ul className="mt-8 grid gap-4 md:grid-cols-3">
          {points.map((item) => (
            <li key={item.title} className="rounded-2xl border border-line bg-surface p-5">
              <h3 className="font-display text-lg font-semibold text-navy">{item.title}</h3>
              <p className="mt-2 text-[16px] text-mute">{item.text}</p>
            </li>
          ))}
        </ul>
      </Container>

      <section className="band bg-surface">
        <Container className="grid gap-10 lg:grid-cols-2 lg:items-center">
          <div>
            <h2 className="font-display text-3xl font-bold text-navy">Certificate with QR</h2>
            <p className="mt-4 text-[17px] leading-7 text-mute">
              Complete the required lessons and quizzes to earn a Certificate of Completion. The QR code lets colleges and
              employers verify authenticity.
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-card p-6 shadow-sm">
            <p className="label-signal">Sample</p>
            <p className="mt-4 font-display text-2xl font-bold text-navy">Certificate of Completion</p>
            <p className="mt-2 text-mute">Your Name · QBench</p>
            <div className="mt-6 grid size-16 place-items-center rounded border border-line bg-soft text-[10px] font-bold text-navy">
              QR
            </div>
          </div>
        </Container>
      </section>

      <Container className="band">
        <h2 className="font-display text-3xl font-bold text-navy">How to get access</h2>
        <ul className="mt-8 grid gap-4 md:grid-cols-2">
          {access.map((item) => (
            <li key={item.title} className="rounded-2xl border border-line bg-surface p-5">
              <h3 className="font-display text-lg font-semibold text-navy">{item.title}</h3>
              <p className="mt-2 text-[16px] text-mute">{item.text}</p>
            </li>
          ))}
        </ul>
        <Link to="/login" className="mt-10 inline-flex min-h-11 items-center rounded-full bg-navy px-5 text-[15px] font-semibold text-white no-underline">
          Student login
        </Link>
      </Container>
    </div>
  )
}
