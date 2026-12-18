/**
 * Q Bench resonator chip layout (Tier 2 style: five meander resonators on one feedline),
 * traced from the design image provided by the team.
 *
 * Coordinates are in layout units on a 900 × 720 canvas (y grows downwards, like SVG).
 * Every consumer (SVG on the page, textures in the 3D scene, the laser cut path) reads from here,
 * so updating the design means editing only this file.
 */
/** @typedef {[number, number]} Pt  x, y in layout units */

export const CHIP_W = 900
export const CHIP_H = 720
/** Centre line of the feedline. */
export const FEED_Y = 358
export const FEED_X0 = 158
export const FEED_X1 = 733
/** Vertical pitch between meander runs (= 2 × bend radius). */
const PITCH = 82

/**
 * start = beginning of the coupling section next to the feedline,
 * dir = -1 grows upwards from the feedline, +1 downwards,
 * runs = x positions where each horizontal run ends, in order.
 * @type {{ start: Pt, dir: -1|1, runs: number[] }[]}
 */
const MEANDERS = [
  { start: [295, 355], dir: -1, runs: [320, 285, 365, 228, 380] },
  { start: [543, 355], dir: -1, runs: [565, 530, 660, 528, 550] },
  { start: [200, 362], dir: 1, runs: [222, 200, 280, 130, 328] },
  { start: [418, 362], dir: 1, runs: [440, 405, 515, 418, 546] },
  { start: [637, 362], dir: 1, runs: [660, 640, 735, 672, 792] },
]

/** Builds a meander as a polyline: horizontal runs joined by semicircular bends. */
function meanderPoints({ start, dir, runs }, segPerBend = 18) {
  const r = PITCH / 2
  const pts = [start]
  let [x, y] = start
  runs.forEach((target, i) => {
    pts.push([target, y])
    const movingRight = target > x
    x = target
    if (i === runs.length - 1) return
    // Semicircle bulging in the direction of travel, ending one pitch further from the feedline.
    const cy = y + dir * r
    for (let s = 1; s <= segPerBend; s++) {
      const a = (Math.PI * s) / segPerBend
      const px = x + (movingRight ? 1 : -1) * r * Math.sin(a)
      const py = cy - dir * r * Math.cos(a)
      pts.push([px, py])
    }
    y += dir * PITCH
  })
  return pts
}

/** @type {Pt[][]} */
export const RESONATORS = MEANDERS.map((m) => meanderPoints(m))

/** @type {Pt[]} */
export const FEEDLINE = [
  [FEED_X0, FEED_Y],
  [FEED_X1, FEED_Y],
]

/** Ground pads of the two launchers (hatched in the design). */
/** @type {Pt[][]} */
export const PADS = (() => {
  const upperLeft = [
    [30, 260],
    [112, 260],
    [FEED_X0, FEED_Y - 2],
    [112, 310],
    [30, 310],
  ]
  const mirrorY = (p) => p.map(([x, y]) => [x, 2 * FEED_Y - y])
  // Mirror about the middle of the feedline so the right launcher meets its end.
  const mirrorX = (p) => p.map(([x, y]) => [FEED_X0 + FEED_X1 - x, y])
  const lowerLeft = mirrorY(upperLeft)
  return [upperLeft, lowerLeft, mirrorX(upperLeft), mirrorX(lowerLeft)]
})()

/** SVG path data for a polyline. */
export const toPath = (pts, close = false) =>
  pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('') + (close ? 'Z' : '')

/** Order the laser cuts in: feedline first, then each resonator. */
export const CUT_ORDER = [FEEDLINE, ...RESONATORS]
