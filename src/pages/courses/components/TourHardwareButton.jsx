export function TourHardwareButton({ url, className = '' }) {
  if (!url) return null
  return (
    <div className={className}>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Tour the hardware (opens in a new tab)"
        className="inline-flex items-center gap-2 rounded-full border border-line bg-card px-4 py-2.5 text-sm font-semibold text-navy no-underline shadow-card hover:border-navy/30"
      >
        Tour the hardware
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M14 3h7v7M10 14 21 3M5 5h5v5H5zM14 14h5v5h-5z" />
        </svg>
      </a>
      <p className="mt-2 text-xs text-mute">Interactive 3D tour of every part</p>
    </div>
  )
}