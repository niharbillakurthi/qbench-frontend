import { createContext, useContext, useRef, useState } from 'react'

const ConfirmContext = createContext(() => Promise.resolve(false))

/** Replaces window.confirm: `if (await confirm({ title, message, action: 'Delete', danger: true, confirmPhrase })) ...` */
export function ConfirmProvider({ children }) {
  const [ask, setAsk] = useState(null)
  const [typed, setTyped] = useState('')
  const answer = useRef(null)

  const confirm = (options) =>
    new Promise((resolve) => {
      answer.current = resolve
      setTyped('')
      setAsk(options)
    })
  const close = (value) => {
    answer.current?.(value)
    setAsk(null)
    setTyped('')
  }
  const phraseOk = !ask?.confirmPhrase || typed === ask.confirmPhrase

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {ask && (
        <div
          className="fixed inset-0 z-[60] grid place-items-center bg-ink/50 p-4"
          onMouseDown={(event) => event.target === event.currentTarget && close(false)}
          onKeyDown={(event) => event.key === 'Escape' && close(false)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby="confirm-message"
            className="w-full max-w-md rounded-2xl border border-line bg-card p-6 shadow-panel"
          >
            <h2 id="confirm-title" className="font-display text-xl font-bold text-navy">
              {ask.title}
            </h2>
            <p id="confirm-message" className="mt-2 text-sm text-mute">
              {ask.message}
            </p>
            {ask.confirmPhrase ? (
              <label className="mt-4 grid gap-1 text-sm font-medium text-navy">
                Type <span className="font-mono">{ask.confirmPhrase}</span> to confirm
                <input
                  className="h-11 rounded-xl border border-line px-3"
                  value={typed}
                  onChange={(event) => setTyped(event.target.value)}
                  autoComplete="off"
                />
              </label>
            ) : null}
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                autoFocus={ask.danger && !ask.confirmPhrase}
                className="rounded-full border border-line px-4 py-2 text-sm font-semibold text-navy"
                onClick={() => close(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!phraseOk}
                autoFocus={!ask.danger && !ask.confirmPhrase}
                className={`rounded-full px-4 py-2 text-sm font-semibold text-white disabled:opacity-40 ${ask.danger ? 'bg-danger' : 'bg-navy'}`}
                onClick={() => phraseOk && close(true)}
              >
                {ask.action ?? 'OK'}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  )
}

export function useConfirm() {
  return useContext(ConfirmContext)
}
