import { Link } from 'react-router-dom'
import { SITE } from '../../data/site'

/** Q mark used in compact brand placements. */
export function QMark({ className = 'h-[22px] w-[22px]' }) {
  return (
    <img
      src="/assets/brand/faviconlogo.jpeg"
      alt=""
      className={`flex-none rounded-sm bg-white object-contain ${className}`}
      aria-hidden="true"
    />
  )
}

/** QBIT FORCE mark plus QBench Learning wordmark. */
export function ShellLogo({ inverted = false }) {
  return (
    <Link
      to="/"
      className="flex shrink-0 items-center gap-3 rounded-lg no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal focus-visible:ring-offset-2"
      aria-label={`${SITE.company} home`}
    >
      <img
        src="/assets/brand/logo.png"
        alt=""
        aria-hidden="true"
        className={`h-9 w-auto flex-none object-contain ${inverted ? 'brightness-0 invert' : ''}`}
      />
      <span className={`hidden h-7 w-px sm:block ${inverted ? 'bg-white/40' : 'bg-line'}`} aria-hidden="true" />
      <span className={`hidden font-display text-xl font-bold tracking-tight sm:inline ${inverted ? 'text-white' : 'text-navy'}`}>
        QBench Learning
      </span>
    </Link>
  )
}
