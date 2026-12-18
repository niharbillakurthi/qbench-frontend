import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChipLayout } from '../../shared/components/bench/ChipLayout'
import { readProgress, TOUR_STAGES } from '../../data/tourStages'
import { useIntroLabels } from '../../shared/components/bench/useIntroLabels'

/**
 * Standalone tour: the home tour reworded as Simulate → Fabricate → Measure.
 * The overview stop becomes "Simulate"; the monitor appears once, after the measurement fixture.
 */
const [INTRO, OVERVIEW] = TOUR_STAGES
const SIMULATE = {
  ...OVERVIEW,
  part: {
    kicker: 'Simulate',
    name: 'Design first',
    spec: 'Sonnet Lite · openEMS',
    anchor: 'enclosure',
    body: 'Every resonator starts on your computer: draw the meander layout and simulate its S21 in Sonnet Lite or openEMS. Then this bench cuts it and measures it.',
  },
}
/** Back at the monitor after the fixture and SMA ports: the measured curve next to the simulation. */
const RESULT = {
  // Camera and target are both shifted left of the monitor, so it sits in the right half of the view.
  cam: [-7.43, 2.0, 4.64],
  target: [-5.53, 1.45, 0.24],
  mobileZoom: 1.5,
  part: {
    kicker: 'Measure',
    name: 'Read the result',
    spec: 'VNA S21 · f₀ and Q',
    anchor: 'screen',
    body: 'The measured dip lands close to the simulated one. Fit it to read the resonance frequency f₀ and the quality factor Q of your resonator.',
  },
}
const SMA_AT = TOUR_STAGES.findIndex((s) => s.part?.anchor === 'sma') + 1
const STAGES = [
  INTRO,
  SIMULATE,
  ...TOUR_STAGES.slice(2, SMA_AT),
  RESULT,
  ...TOUR_STAGES.slice(SMA_AT),
].map((stage) =>
  // The scene carries the cut board from the bed to the fixture on the way to this stop.
  stage.part?.anchor === 'fixture'
    ? {
        ...stage,
        part: {
          ...stage.part,
          body: 'The cut foil board lifts off the bed and drops into the fixture. Two meander resonators sit beside a 50 Ω feedline, each separated from it by a small gap that sets how strongly it couples.',
        },
      }
    : stage
)
const PHASES = ['Simulate', 'Fabricate', 'Measure']
const LAST = STAGES.length - 1
const PART_STAGES = STAGES.filter((s) => s.part).length
/** Top margin kept clear of callouts and part labels, so they never cover the logo. */
const TOP = 72
/** Visitor zoom limits: camera distance multiplier (smaller = closer). */
const ZOOM_MIN = 0.45
const ZOOM_MAX = 1.5
const CONTROL =
  'grid h-11 w-11 place-items-center rounded-full border border-navy/[0.08] bg-card/90 text-[20px] font-semibold leading-none text-navy shadow-panel backdrop-blur hover:bg-card disabled:pointer-events-none disabled:opacity-40'

export default function BenchTourPage() {
  const navigate = useNavigate()
  const sectionRef = useRef(null)
  const stickRef = useRef(null)
  const canvasRef = useRef(null)
  const panelRef = useRef(null)
  const calloutRef = useRef(null)
  const tagRef = useRef(null)
  const lineRef = useRef(null)
  const ringRef = useRef(null)
  const dotRef = useRef(null)
  const labels = useIntroLabels(stickRef, { top: TOP })
  const [active, setActive] = useState(0)
  const [heroOn, setHeroOn] = useState(true)
  const [labelsReady, setLabelsReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const activeRef = useRef(0)
  const heroRef = useRef(true)
  const [zoom, setZoom] = useState(1)
  const zoomRef = useRef(1)
  const [fullscreen, setFullscreen] = useState(false)

  const changeZoom = (next) => {
    zoomRef.current = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, next))
    setZoom(zoomRef.current)
  }
  const toggleFullscreen = () =>
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()

  useEffect(() => {
    const sync = () => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])

  useEffect(() => {
    document.title = 'Q Bench tour'
    const section = sectionRef.current,
      stick = stickRef.current
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let labelTimer
    const syncText = (p) => {
      const hero = p.active === 0 && p.e < 0.3
      if (p.active !== activeRef.current) {
        activeRef.current = p.active
        setActive(p.active)
      }
      if (hero !== heroRef.current) {
        heroRef.current = hero
        setHeroOn(hero)
      }
    }

    const placeCallout = (c, size) => {
      const wrap = calloutRef.current,
        tag = tagRef.current
      if (!wrap || !tag) return
      if (!c || !c.visible) {
        wrap.style.opacity = '0'
        return
      }
      const { w, h } = size
      const tw = tag.offsetWidth,
        th = tag.offsetHeight
      let tx = c.x < w * 0.6 ? c.x + 56 : c.x - 56 - tw
      tx = Math.max(12, Math.min(w - tw - 12, tx))
      let ty = Math.max(TOP + 16, Math.min(h - th - 16, c.y - th - 46))
      // Keep the tag clear of the text panel.
      const panel = panelRef.current?.getBoundingClientRect()
      const top = stick.getBoundingClientRect().top
      if (panel && tx < panel.right && ty + th > panel.top - top - 12)
        ty = Math.max(TOP + 16, panel.top - top - th - 20)
      tag.style.transform = `translate(${tx}px, ${ty}px)`
      const ex = tx + tw / 2 < c.x ? tx + tw : tx
      lineRef.current?.setAttribute('x1', String(c.x))
      lineRef.current?.setAttribute('y1', String(c.y))
      lineRef.current?.setAttribute('x2', String(ex))
      lineRef.current?.setAttribute('y2', String(ty + th / 2))
      for (const el of [ringRef.current, dotRef.current]) {
        el?.setAttribute('cx', String(c.x))
        el?.setAttribute('cy', String(c.y))
      }
      wrap.style.opacity = '1'
    }

    let dispose
    let cancelled = false
    const onScroll = () => syncText(readProgress(section, STAGES.length))

    // three.js loads only after the page is visible.
    import('../../shared/components/bench/benchScene')
      .then(({ mountBenchTour }) => {
        if (cancelled) return
        dispose = mountBenchTour({
          canvas: canvasRef.current,
          container: stick,
          section,
          stages: STAGES,
          reducedMotion,
          standalone: true,
          getZoom: () => zoomRef.current,
          onFrame: (p, c, size, introLabels) => {
            syncText(p)
            placeCallout(c, size)
            labels.place(introLabels, size)
          },
          onReady: () => {
            if (reducedMotion) setLabelsReady(true)
            else labelTimer = window.setTimeout(() => setLabelsReady(true), 600)
          },
        })
      })
      .catch(() => {
        // No WebGL or the chunk failed: hide the canvas and still drive the text from scroll.
        setFailed(true)
        window.addEventListener('scroll', onScroll, { passive: true })
        onScroll()
      })

    return () => {
      cancelled = true
      window.clearTimeout(labelTimer)
      dispose?.()
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  const part = STAGES[active].part
  const partIndex = STAGES.slice(0, active + 1).filter((s) => s.part).length

  const back = () => {
    if (window.history.length > 1) navigate(-1)
    else navigate('/courses/q-bench')
  }

  return (
    <section
      ref={sectionRef}
      aria-label="Q Bench workstation tour"
      style={{ height: `${STAGES.length * 105}vh` }}
      className="relative"
    >
      <div className="fixed inset-x-0 top-0 z-[2] flex items-center justify-between border-b border-line/80 bg-card/90 px-4 py-2.5 backdrop-blur sm:px-6">
        <span className="font-display text-sm font-bold text-navy">QBench</span>
        <button
          type="button"
          onClick={back}
          className="text-sm font-semibold text-navy hover:underline"
        >
          Back to course
        </button>
      </div>
      <div
        ref={stickRef}
        className="sticky top-0 h-svh overflow-hidden pt-12"
        style={{ background: 'radial-gradient(120% 90% at 70% 55%, #fff 0%, #eef1f7 55%, #e3e8f1 100%)' }}
      >
        {/* Intro backdrop: blueprint grid and a faint chip layout, centred behind the bench */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${heroOn ? 'opacity-100' : 'opacity-0'}`}
        >
          <div
            className="absolute inset-0"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgb(15 26 140 / 0.05) 1px, transparent 1px), linear-gradient(to bottom, rgb(15 26 140 / 0.05) 1px, transparent 1px)',
              backgroundSize: '32px 32px',
              maskImage: 'radial-gradient(ellipse at 50% 50%, black 30%, transparent 75%)',
              WebkitMaskImage: 'radial-gradient(ellipse at 50% 50%, black 30%, transparent 75%)',
            }}
          />
          <div className="absolute left-1/2 top-1/2 hidden w-[60%] -translate-x-1/2 -translate-y-1/2 opacity-[0.06] lg:block">
            <ChipLayout drawn color="#0f1a8c" stroke={2} label="" />
          </div>
        </div>
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className={`absolute inset-0 block h-full w-full ${failed ? 'hidden' : ''}`}
        />
        {labels.render(heroOn && labelsReady)}

        <img
          src="/assets/brand/logo.png"
          alt="Qbit Force"
          className="pointer-events-none absolute right-4 top-6 z-[1] h-10 w-auto object-contain sm:top-8 sm:h-12 md:right-[max(3vw,16px)]"
        />

        {/* Title + Simulate → Fabricate → Measure steps */}
        <div className="absolute left-[max(5vw,16px)] right-4 top-6 z-[1] grid max-w-[520px] gap-3 sm:top-8">
          <h1 className="text-[clamp(28px,6vw,48px)] font-extrabold leading-[1.04] tracking-[-0.02em]">
            Q Bench workstation
          </h1>
          <p
            className={`max-w-[440px] text-[15px] text-mute transition-all duration-500 sm:text-base ${heroOn ? 'opacity-100' : 'pointer-events-none -translate-y-2 opacity-0'}`}
          >
            Scroll to follow one resonator from design to measurement.
          </p>
          <ol className="flex flex-wrap items-center gap-2 text-[13px] font-bold" aria-label="Workflow">
            {PHASES.map((phase, i) => (
              <li key={phase} className="flex items-center gap-2">
                {i > 0 && (
                  <span aria-hidden="true" className="text-signal">
                    →
                  </span>
                )}
                <span
                  aria-current={part?.kicker === phase ? 'step' : undefined}
                  className={`rounded-full border px-3 py-1 transition-colors ${part?.kicker === phase ? 'border-navy bg-navy text-white' : 'border-line bg-card text-navy'}`}
                >
                  {phase}
                </span>
              </li>
            ))}
          </ol>
        </div>

        {/* Part callout (positioned every frame by the 3D loop) */}
        <div
          ref={calloutRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300"
        >
          <svg className="absolute inset-0 h-full w-full overflow-visible">
            <line ref={lineRef} className="stroke-navy" strokeWidth={1.5} />
            <circle
              ref={ringRef}
              r={9}
              className="animate-ping-ring fill-none stroke-signal [transform-box:fill-box] [transform-origin:center]"
              strokeWidth={2}
            />
            <circle ref={dotRef} r={5} className="fill-signal" />
          </svg>
          <div
            ref={tagRef}
            className="absolute left-0 top-0 whitespace-nowrap rounded-[14px] bg-navy px-3 py-2.5 text-white shadow-tag md:px-4 md:py-3"
          >
            <b className="block font-display text-sm font-bold leading-tight md:text-base">{part?.name}</b>
            <small className="mt-0.5 block text-xs opacity-80 md:text-[13px]">{part?.spec}</small>
          </div>
        </div>

        {/* Text panel for the current part */}
        <div
          ref={panelRef}
          aria-live="polite"
          className={`glass absolute bottom-4 left-4 grid w-[min(420px,calc(100vw-32px))] gap-2.5 rounded-[20px] border border-navy/[0.08] p-5 shadow-panel transition-all duration-500 md:bottom-[clamp(24px,6vh,64px)] md:left-[max(5vw,16px)] md:px-[26px] md:py-6 ${part ? 'opacity-100' : 'translate-y-4 opacity-0'}`}
        >
          <span className="label-signal">{part?.kicker}</span>
          <h2 className="text-[21px] font-bold leading-tight">{part?.name}</h2>
          <p className="text-[14.5px] text-mute md:text-[15.5px]">{part?.body}</p>
          <div className="mt-1.5 flex gap-1.5" role="group" aria-label={`Part ${partIndex} of ${PART_STAGES}`}>
            {Array.from({ length: PART_STAGES }, (_, j) => (
              <span
                key={j}
                className={`h-1 flex-1 rounded-sm transition-colors ${j < partIndex ? 'bg-navy' : 'bg-line'}`}
              />
            ))}
          </div>
        </div>

        {/* View controls: zoom, reset to the scripted framing, full screen */}
        <div
          role="group"
          aria-label="View controls"
          className="absolute bottom-4 right-4 z-10 grid gap-2 md:bottom-[clamp(24px,6vh,64px)] md:right-[max(3vw,16px)]"
        >
          <button
            type="button"
            className={CONTROL}
            aria-label="Zoom in"
            disabled={zoom <= ZOOM_MIN}
            onClick={() => changeZoom(zoomRef.current * 0.8)}
          >
            +
          </button>
          <button
            type="button"
            className={CONTROL}
            aria-label="Zoom out"
            disabled={zoom >= ZOOM_MAX}
            onClick={() => changeZoom(zoomRef.current * 1.25)}
          >
            −
          </button>
          <button
            type="button"
            className={`${CONTROL} !text-[12px] uppercase tracking-wide`}
            aria-label="Fit to screen: reset zoom"
            disabled={zoom === 1}
            onClick={() => changeZoom(1)}
          >
            Fit
          </button>
          {document.fullscreenEnabled && (
            <button
              type="button"
              className={CONTROL}
              aria-label={fullscreen ? 'Exit full screen' : 'Full screen'}
              aria-pressed={fullscreen}
              onClick={toggleFullscreen}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-5 w-5 fill-none stroke-current"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {fullscreen ? (
                  <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
                ) : (
                  <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
                )}
              </svg>
            </button>
          )}
        </div>

        {/* End of the tour */}
        <div
          className={`absolute inset-x-0 bottom-[clamp(20px,5vh,48px)] flex justify-center px-4 transition-all duration-500 ${active === LAST ? 'opacity-100' : 'pointer-events-none translate-y-4 opacity-0'}`}
        >
          <div className="glass flex flex-wrap items-center justify-center gap-x-5 gap-y-3 rounded-[20px] border border-navy/[0.08] px-6 py-4 text-center shadow-panel">
            <p className="font-display text-lg font-bold text-navy">That’s the bench.</p>
            <button
              type="button"
              className="rounded-full border-[1.5px] border-navy px-[18px] py-2.5 text-[15px] font-semibold text-navy hover:bg-navy/5"
              onClick={() => window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' })}
            >
              Replay the tour ↑
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
