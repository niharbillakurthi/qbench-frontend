import { useState } from 'react'

/**
 * Code block with a file/terminal label and a Copy button.
 * @param {{ code: string, label?: string, kind?: 'code'|'terminal'|'output' }} props
 *   kind="output" renders the lighter "Expected output" style and hides Copy.
 */
export function CodeBlock({ code, label, kind = 'code' }) {
  const [copied, setCopied] = useState(false)
  const isOutput = kind === 'output'

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  return (
    <figure
      className={`max-w-full overflow-hidden rounded-xl border ${isOutput ? 'border-line bg-soft' : 'border-shell-line bg-shell'}`}
    >
      <figcaption
        className={`flex items-center justify-between gap-3 border-b px-4 py-2 text-xs font-semibold ${isOutput ? 'border-line text-mute' : 'border-shell-line text-shell-mute'}`}
      >
        <span className="flex items-center gap-2">
          {kind === 'terminal' && (
            <span aria-hidden="true" className="font-mono text-signal">
              $
            </span>
          )}
          {label ?? (isOutput ? 'Expected output' : kind === 'terminal' ? 'Terminal' : 'Python')}
        </span>
        {!isOutput && (
          <button
            type="button"
            onClick={copy}
            className="min-h-8 rounded-md px-2.5 text-shell-text hover:bg-white/10"
            aria-label={copied ? 'Copied' : `Copy ${label ?? 'code'}`}
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
        )}
      </figcaption>
      <pre
        tabIndex={0}
        className={`overflow-x-auto px-4 py-3.5 text-[13.5px] leading-relaxed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal ${isOutput ? 'text-ink' : 'text-shell-text'}`}
      >
        <code>{code}</code>
      </pre>
    </figure>
  )
}
