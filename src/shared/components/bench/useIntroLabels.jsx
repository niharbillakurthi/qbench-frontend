import { useRef } from 'react'

const INTRO_LABELS = [
  { id: 'laser', text: 'Fiber laser · 1064 nm' },
  { id: 'bed', text: 'Metallic foil' },
  { id: 'sma', text: 'SMA ports · 18 GHz' },
]

/**
 * Part-name pills for the intro shot of the 3D tour.
 * `place(labels, size)` runs every frame from the render loop; `render(visible)` returns the overlay.
 * @param {{ current: HTMLElement|null }} stickRef  sticky element the canvas fills
 * @param {{ top: number, avoidRef?: { current: HTMLElement|null } }} opts
 *   top = px kept free at the top (fixed header); avoidRef = element the pills must stay to the right of
 */
export function useIntroLabels(stickRef, { top, avoidRef }) {
  const pillRefs = useRef({})
  const lineRefs = useRef({})
  const dotRefs = useRef({})

  const place = (labels, size) => {
    const avoid = avoidRef?.current?.getBoundingClientRect()
    const minimumX = avoid ? avoid.right - stickRef.current.getBoundingClientRect().left + 20 : 16
    const placed = []
    const positionLabel = (entry) => {
      entry.pill.style.transform = `translate(${entry.x}px, ${entry.y}px)`
      entry.line.setAttribute('x1', String(entry.label.x))
      entry.line.setAttribute('y1', String(entry.label.y))
      entry.line.setAttribute('x2', String(entry.x > entry.label.x ? entry.x : entry.x + entry.width))
      entry.line.setAttribute('y2', String(entry.y + entry.height / 2))
    }
    for (const { id } of INTRO_LABELS) {
      const label = labels?.find((item) => item.id === id)
      const pill = pillRefs.current[id]
      const line = lineRefs.current[id]
      const dot = dotRefs.current[id]
      if (!pill || !line || !dot) continue
      if (!label?.visible || window.innerWidth < 1024) {
        pill.style.visibility = 'hidden'
        line.setAttribute('visibility', 'hidden')
        dot.setAttribute('visibility', 'hidden')
        continue
      }

      const width = pill.offsetWidth
      const height = pill.offsetHeight
      const side = label.x < size.w * 0.62 ? 1 : -1
      const tx = Math.max(minimumX, Math.min(size.w - width - 16, label.x + side * 76 - (side < 0 ? width : 0)))
      const ty = Math.max(top + 12, Math.min(size.h - height - 24, label.y - height - 70))
      const entry = { label, pill, line, x: tx, y: ty, width, height }
      for (const previous of placed) {
        const overlapX = Math.min(entry.x + width, previous.x + previous.width) - Math.max(entry.x, previous.x)
        const overlapY = Math.min(entry.y + height, previous.y + previous.height) - Math.max(entry.y, previous.y)
        const currentOffset = previous.label.y - (previous.y + previous.height)
        if (overlapX > 0 && overlapY > 0 && currentOffset < 90) {
          previous.y -= Math.min(overlapY + 6, 90 - currentOffset)
          positionLabel(previous)
        }
      }
      positionLabel(entry)
      pill.style.visibility = 'visible'
      line.setAttribute('visibility', 'visible')
      dot.setAttribute('cx', String(label.x))
      dot.setAttribute('cy', String(label.y))
      dot.setAttribute('visibility', 'visible')
      placed.push(entry)
    }
  }

  /** Positioned by `place` in the render loop, without per-frame React updates. */
  const render = (visible) => (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-[2] hidden transition-opacity duration-500 lg:block ${visible ? 'opacity-100' : 'opacity-0'}`}
    >
      <svg className="absolute inset-0 h-full w-full overflow-visible">
        {INTRO_LABELS.map(({ id }) => (
          <g key={id}>
            <line
              ref={(node) => {
                lineRefs.current[id] = node
              }}
              stroke="rgb(15 26 140 / 0.4)"
              strokeWidth="1"
              visibility="hidden"
            />
            <circle
              ref={(node) => {
                dotRefs.current[id] = node
              }}
              r="3"
              fill="#e3160b"
              visibility="hidden"
            />
          </g>
        ))}
      </svg>
      {INTRO_LABELS.map(({ id, text }) => (
        <span
          key={id}
          ref={(node) => {
            pillRefs.current[id] = node
          }}
          className="absolute left-0 top-0 inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-line bg-card/85 px-3 py-1.5 text-[13px] font-semibold text-navy shadow-sm backdrop-blur"
          style={{ visibility: 'hidden' }}
        >
          {text}
        </span>
      ))}
    </div>
  )

  return { place, render }
}
