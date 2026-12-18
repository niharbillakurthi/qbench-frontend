/**
 * Scroll tour script. Each stage is one "stop" of the camera.
 * cam = camera position, target = point the camera looks at (scene units ≈ 10 cm).
 * anchor = which part the callout points at (see ANCHORS in benchScene.ts).
 * mobileZoom pulls the camera back on narrow screens for wide shots.
 *
 * Edit the copy here; when the real GLB model arrives, only cam/target/anchor need retuning.
 */
/**
 * @typedef {[number, number, number]} Vec3
 * @typedef {'enclosure'|'laser'|'bed'|'fixture'|'sma'|'panel'} AnchorId
 * @typedef {{ kicker: string, name: string, spec: string, body: string, anchor: AnchorId }} TourPart
 * @typedef {{ cam: Vec3, target: Vec3, mobileZoom?: number, part?: TourPart }} TourStage
 * @typedef {{ i: number, e: number, active: number, hold: boolean }} TourProgress
 *   i = segment index (stage i → i+1), e = eased 0..1 camera move, active = stage whose text shows,
 *   hold = camera is resting on a stage (callout may show)
 */

/** @type {TourStage[]} */
export const TOUR_STAGES = [
  { cam: [8.4, 5.1, 10.6], target: [0, 1.6, 0] },
  {
    cam: [-8, 4.4, 7.4],
    target: [0, 1.8, 0],
    mobileZoom: 1.3,
    part: {
      kicker: 'The workstation',
      name: 'Enclosed workstation',
      spec: 'Glass enclosure, one bench',
      anchor: 'enclosure',
      body: 'Simulation, fabrication and measurement happen on one bench. The glass enclosure keeps the fiber laser sealed in while students watch every cut.',
    },
  },
  {
    cam: [2.5, 2.55, 1.5],
    target: [-1.6, 2.15, -0.3],
    part: {
      kicker: 'Fabricate',
      name: 'Fiber-laser cutter',
      spec: '1064 nm, enclosed',
      anchor: 'laser',
      body: 'Turns the resonator you designed in Sonnet Lite or openEMS into a real part, right inside the enclosure.',
    },
  },
  {
    cam: [-0.55, 2.3, 1.5],
    target: [-1.5, 0.86, 0],
    part: {
      kicker: 'Fabricate',
      name: 'Cutting bed',
      spec: 'Rogers RO4003C boards',
      anchor: 'bed',
      body: 'Carrier boards and laser-cut aluminium or copper parts sit in alignment stencils and fixtures, so each cut lands where you designed it.',
    },
  },
  {
    cam: [2.25, 2.3, 1.5],
    target: [1.35, 0.86, 0],
    part: {
      kicker: 'Measure',
      name: 'Measurement fixture',
      spec: '50 Ω feedline',
      anchor: 'fixture',
      body: 'Your finished resonator couples to a 50 Ω feedline in the fixture. In Tier 2, many meander resonators share one line.',
    },
  },
  {
    cam: [1.35, 1.7, 1.45],
    target: [2.55, 0.9, 0],
    part: {
      kicker: 'Measure',
      name: 'SMA test ports',
      spec: '18 GHz, to your VNA',
      anchor: 'sma',
      body: 'Connect a vector network analyser, read S21, then fit the resonance frequency f₀ and quality factor Q with the included scikit-rf scripts.',
    },
  },
  {
    cam: [0.4, 1.35, 6.8],
    target: [0.3, 0.55, 1.75],
    mobileZoom: 1.7,
    part: {
      kicker: 'Control',
      name: 'Front panel',
      spec: 'Controls and status',
      anchor: 'panel',
      body: 'Run the bench from its front panel, alongside the Q Bench software on your computer.',
    },
  },
  // Final pull-back. The model stays centred; the "Start reading" bar sits below it.
  { cam: [0, 6.2, 13.6], target: [0, 1.25, 0], mobileZoom: 1.15 },
]

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const smooth = (t) => t * t * (3 - 2 * t)

/** Maps the tour section's scroll position to stage progress. Each segment holds for 30% before moving. */
/** @returns {TourProgress} */
export function readProgress(section, count = TOUR_STAGES.length) {
  const r = section.getBoundingClientRect()
  const p = clamp(-r.top / Math.max(1, r.height - window.innerHeight), 0, 1)
  const s = p * (count - 1)
  const i = Math.min(Math.floor(s), count - 2)
  const e = smooth(clamp((s - i - 0.3) / 0.7, 0, 1))
  return { i, e, active: e > 0.5 ? i + 1 : i, hold: e < 0.06 || e > 0.94 }
}
