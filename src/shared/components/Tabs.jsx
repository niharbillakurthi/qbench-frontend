import { useId, useRef } from 'react'

/**
 * Accessible tabs (arrow keys move between tabs).
 * @param {{ tabs: {id: string, label: string}[], value: string, onChange: (id: string) => void, children: import('react').ReactNode }} props
 *   children is the panel for the selected tab.
 */
export function Tabs({ tabs, value, onChange, children, label = 'Choose an option' }) {
  const uid = useId()
  const refs = useRef([])

  const onKeyDown = (e, i) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const next = (i + step + tabs.length) % tabs.length
    onChange(tabs[next].id)
    refs.current[next]?.focus()
  }

  return (
    <div>
      <div role="tablist" aria-label={label} className="flex flex-wrap gap-1 border-b border-line">
        {tabs.map((t, i) => {
          const selected = t.id === value
          return (
            <button
              key={t.id}
              ref={(el) => {
                refs.current[i] = el
              }}
              role="tab"
              type="button"
              id={`${uid}-tab-${t.id}`}
              aria-selected={selected}
              aria-controls={`${uid}-panel`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(t.id)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={`-mb-px min-h-11 border-b-2 px-4 text-[15px] font-semibold transition-colors ${selected ? 'border-navy text-navy' : 'border-transparent text-mute hover:text-navy'}`}
            >
              {t.label}
            </button>
          )
        })}
      </div>
      <div role="tabpanel" id={`${uid}-panel`} aria-labelledby={`${uid}-tab-${value}`} className="pt-5">
        {children}
      </div>
    </div>
  )
}
