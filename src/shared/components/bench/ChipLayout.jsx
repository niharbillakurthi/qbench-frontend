import { useId } from 'react'
import { CHIP_H, CHIP_W, FEEDLINE, PADS, RESONATORS, toPath } from './chipGeometry'

/**
 * The resonator chip drawn as SVG, straight from chipGeometry.js.
 * @param {{ drawn?: boolean, color?: string, stroke?: number, className?: string, label?: string }} props
 *   drawn: draw the traces in (one after another) when true; stroke: trace width in layout units
 */
export function ChipLayout({
  drawn = true,
  color = '#0f1a8c',
  stroke = 3,
  className = '',
  label = 'Resonator chip layout: five meander resonators coupled to one feedline, with launch pads at both ends',
}) {
  const hatch = useId().replace(/:/g, '')
  const traces = [FEEDLINE, ...RESONATORS]

  return (
    <svg
      viewBox={`0 0 ${CHIP_W} ${CHIP_H}`}
      role="img"
      aria-label={label}
      className={`block h-auto w-full ${className}`}
    >
      <defs>
        <pattern id={hatch} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="9" stroke={color} strokeWidth="1.4" opacity=".55" />
        </pattern>
      </defs>
      {PADS.map((p, i) => (
        <path
          key={i}
          d={toPath(p, true)}
          fill={`url(#${hatch})`}
          stroke={color}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      ))}
      {traces.map((pts, i) => (
        <path
          key={i}
          d={toPath(pts)}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={1}
          strokeDasharray={1}
          style={{
            strokeDashoffset: drawn ? 0 : 1,
            transition: `stroke-dashoffset 1.4s cubic-bezier(.6,0,.2,1) ${i * 0.35}s`,
          }}
        />
      ))}
    </svg>
  )
}
