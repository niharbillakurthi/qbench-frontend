import { useId, useState } from 'react'

const field =
  'h-12 w-full rounded-xl border border-line bg-white px-4 pr-12 text-base text-ink outline-none transition focus:border-navy focus:ring-4 focus:ring-navy/10'

/**
 * Password input with a button that shows or hides the characters.
 */
export function PasswordField({ id, label, value, onChange, autoComplete, required, minLength }) {
  const [visible, setVisible] = useState(false)
  const generatedId = useId()
  const inputId = id || generatedId
  return (
    <label className="grid gap-1.5 text-sm font-medium" htmlFor={inputId}>
      {label}
      <span className="relative block">
        <input
          id={inputId}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          required={required}
          minLength={minLength}
          value={value}
          onChange={(event) => onChange?.(event.target.value)}
          className={field}
        />
        <button
          type="button"
          className="absolute inset-y-0 right-0 grid w-12 place-items-center text-mute hover:text-navy"
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? <EyeOffIcon /> : <EyeIcon />}
        </button>
      </span>
    </label>
  )
}

function EyeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z" />
      <circle cx="12" cy="12" r="2.5" />
    </svg>
  )
}

function EyeOffIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M3 3l18 18" />
      <path d="M10.6 10.6A2.5 2.5 0 0013.4 13.4" />
      <path d="M9.9 5.2A10.8 10.8 0 0112 5c6.5 0 10 7 10 7a18.4 18.4 0 01-3.2 4.1" />
      <path d="M6.1 6.1C3.8 7.8 2 12 2 12s3.5 6 10 6c1.6 0 3-.3 4.2-.9" />
    </svg>
  )
}
