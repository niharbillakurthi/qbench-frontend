import { useEffect, useRef, useState } from 'react'

function useReducedMotion() {
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setReduced(mq.matches)
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])
  return reduced
}

function useNarrow() {
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 767px)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)')
    const sync = () => setNarrow(mq.matches)
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])
  return narrow
}

export function BenchHeroPreview({ posterUrl, title }) {
  const containerRef = useRef(null)
  const canvasRef = useRef(null)
  const reduced = useReducedMotion()
  const narrow = useNarrow()
  const [webgl, setWebgl] = useState(false)
  const posterOnly = reduced || narrow

  useEffect(() => {
    if (posterOnly) return undefined
    const container = containerRef.current
    const canvas = canvasRef.current
    if (!container || !canvas) return undefined

    let dispose
    let cancelled = false
    let booted = false
    let io

    const boot = () => {
      if (booted || cancelled) return
      booted = true
      import('../../../shared/components/bench/benchScene').then(({ mountBenchPreview }) => {
        if (cancelled) return
        dispose = mountBenchPreview({ canvas, container, reducedMotion: reduced })
        setWebgl(true)
      })
    }

    io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) boot()
      },
      { rootMargin: '80px', threshold: 0.05 },
    )
    io.observe(container)
    return () => {
      cancelled = true
      io?.disconnect()
      dispose?.()
    }
  }, [posterOnly, reduced])

  return (
    <div
      ref={containerRef}
      className="relative aspect-[4/3] w-full overflow-hidden rounded-card border border-line bg-gradient-to-br from-soft via-white to-soft shadow-card"
    >
      {posterUrl && (
        <img
          src={posterUrl}
          alt=""
          className={`absolute inset-0 h-full w-full object-cover ${webgl && !posterOnly ? 'opacity-0' : 'opacity-100'}`}
        />
      )}
      {!posterUrl && (
        <div className="absolute inset-0 grid place-items-center px-6 text-center font-display text-lg font-bold text-navy/30">
          {title}
        </div>
      )}
      {!posterOnly && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="absolute inset-0 h-full w-full touch-none"
        />
      )}
    </div>
  )
}