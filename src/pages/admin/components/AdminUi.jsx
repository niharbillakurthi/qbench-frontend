/** Shared chrome for admin pages: headers, master/detail, empty states. */

export function AdminPageHeader({ title, description, actions }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="font-display text-2xl font-bold tracking-tight text-navy sm:text-3xl">{title}</h1>
        {description ? <p className="mt-1 text-sm text-mute">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}

/**
 * List + detail layout. On small screens, selecting a row swaps to the detail pane
 * with a back control (pass `onBack` from the detail header).
 */
export function AdminMasterDetail({ selected, list, detail, className = '' }) {
  return (
    <div className={`mt-6 grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(300px,1fr)] ${className}`}>
      <div className={selected ? 'hidden lg:block' : 'block'}>{list}</div>
      <div className={selected ? 'block' : 'hidden lg:block'}>{detail}</div>
    </div>
  )
}

export function AdminEmpty({ children }) {
  return <p className="p-5 text-sm text-mute">{children}</p>
}

export function AdminBackButton({ onClick, label = 'Back to list' }) {
  return (
    <button
      type="button"
      className="mb-1 inline-flex items-center gap-1 text-sm font-semibold text-navy lg:hidden"
      onClick={onClick}
    >
      <span aria-hidden="true">←</span> {label}
    </button>
  )
}

export function AdminStatusPill({ tone = 'neutral', children }) {
  const tones = {
    ok: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
    warn: 'bg-amber-50 text-amber-900 ring-amber-200',
    bad: 'bg-red-50 text-red-800 ring-red-200',
    neutral: 'bg-soft text-ink ring-line',
  }
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${tones[tone] || tones.neutral}`}
    >
      {children}
    </span>
  )
}
