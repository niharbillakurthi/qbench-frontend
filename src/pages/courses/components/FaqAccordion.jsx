import { useId, useState } from 'react'

export function FaqAccordion({ items, className = '' }) {
  const baseId = useId()
  const [open, setOpen] = useState(null)
  if (!items?.length) return null
  return (
    <div className={`grid gap-2 ${className}`}>
      {items.map((item, index) => {
        const id = `${baseId}-${index}`
        const expanded = open === index
        return (
          <div key={id} className="overflow-hidden rounded-card border border-line bg-card">
            <h3>
              <button
                type="button"
                id={`${id}-btn`}
                aria-expanded={expanded}
                aria-controls={`${id}-panel`}
                className="flex w-full items-center justify-between gap-3 px-4 py-4 text-left text-base font-semibold text-navy sm:px-5"
                onClick={() => setOpen(expanded ? null : index)}
              >
                {item.question}
                <span aria-hidden="true" className="text-xl text-mute">
                  {expanded ? '−' : '+'}
                </span>
              </button>
            </h3>
            <div
              id={`${id}-panel`}
              role="region"
              aria-labelledby={`${id}-btn`}
              hidden={!expanded}
              className="border-t border-line px-4 pb-4 pt-1 text-sm leading-relaxed text-mute sm:px-5"
            >
              {item.answer}
            </div>
          </div>
        )
      })}
    </div>
  )
}