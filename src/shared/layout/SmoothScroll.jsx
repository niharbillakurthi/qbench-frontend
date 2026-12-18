import { useEffect, useState } from 'react'

/** Native smooth scrolling, skipped when the visitor prefers reduced motion. */
export function SmoothScroll() {
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const apply = () => {
      document.documentElement.style.scrollBehavior = mq.matches ? 'auto' : 'smooth'
    }
    apply()
    mq.addEventListener('change', apply)
    return () => {
      mq.removeEventListener('change', apply)
      document.documentElement.style.scrollBehavior = ''
    }
  }, [])
  return null
}

export function ReadingProgress() {
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight
      setProgress(max > 0 ? Math.min(1, window.scrollY / max) : 0)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-30 h-0.5"
      style={{ top: 'var(--site-header-offset)' }}
      aria-hidden="true"
    >
      <div className="h-full bg-signal" style={{ width: `${progress * 100}%` }} />
    </div>
  )
}
