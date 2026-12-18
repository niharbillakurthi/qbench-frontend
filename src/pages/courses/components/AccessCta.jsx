import { Link } from 'react-router-dom'

export function AccessCta({ slug, viewer, percent, startPath, compact = false }) {
  const admin = viewer?.isAdmin
  const loggedIn = viewer?.loggedIn
  const hasAccess = viewer?.hasAccess
  const expired = viewer?.expired
  const accessUntil = viewer?.accessUntil
  const untilLabel = accessUntil
    ? new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(String(accessUntil)) ? accessUntil : `${accessUntil}Z`).toLocaleDateString(
        undefined,
        { month: 'short', day: 'numeric', year: 'numeric' },
      )
    : null
  const primary =
    'inline-flex w-full min-h-11 items-center justify-center bg-navy px-5 py-3 text-sm font-semibold text-white no-underline hover:bg-navy/90 sm:w-auto'
  const secondary =
    'inline-flex w-full min-h-11 items-center justify-center border border-line px-5 py-3 text-sm font-semibold text-navy no-underline hover:bg-soft sm:w-auto'

  if (admin) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        {startPath && (
          <Link to={startPath} className={primary}>
            {percent > 0 ? 'Continue where you left off' : 'Start course'} →
          </Link>
        )}
        <Link to="/admin/courses" className="text-sm font-semibold text-navy no-underline hover:underline">
          Open in admin
        </Link>
      </div>
    )
  }

  if (loggedIn && hasAccess) {
    return (
      <div className="flex flex-wrap items-center gap-4">
        {startPath && (
          <Link to={startPath} className={primary}>
            {percent > 0 ? 'Continue where you left off' : 'Start course'} →
          </Link>
        )}
        {untilLabel && <p className="text-sm text-mute">{compact ? `Until ${untilLabel}` : `Access until ${untilLabel}`}</p>}
      </div>
    )
  }

  if (loggedIn && expired) {
    return (
      <div className="grid gap-2">
        <Link to={`/enquiry?course=${encodeURIComponent(slug)}`} className={`${primary} w-fit`}>
          Request renewal
        </Link>
        {untilLabel && <p className="text-sm text-mute">Access ended {untilLabel}</p>}
      </div>
    )
  }

  if (loggedIn) {
    return (
      <Link to={`/enquiry?course=${encodeURIComponent(slug)}`} className={primary}>
        Enquire for access
      </Link>
    )
  }

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Link to={`/enquiry?course=${encodeURIComponent(slug)}`} className={primary}>
          Enquire for access
        </Link>
        <Link to={`/login?next=${encodeURIComponent(`/courses/${slug}`)}`} className={secondary}>
          Sign in
        </Link>
      </div>
      {!compact && (
        <p className="text-sm text-mute">
          Already have an account?{' '}
          <Link
            to={`/login?next=${encodeURIComponent(`/courses/${slug}`)}`}
            className="font-semibold text-navy no-underline hover:underline"
          >
            Sign in to continue.
          </Link>
        </p>
      )}
    </div>
  )
}