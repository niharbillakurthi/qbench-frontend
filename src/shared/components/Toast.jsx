import { createContext, useContext, useRef, useState } from 'react'

const ToastContext = createContext(() => {})

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null)
  const timer = useRef(null)

  const show = (message, tone = 'ok') => {
    setToast({ message, tone })
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setToast(null), 3400)
  }

  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast && (
        <div
          role="status"
          className={`fixed right-4 top-[calc(var(--site-header-offset,5rem)+1rem)] z-[60] max-w-sm rounded-xl px-4 py-3 text-sm shadow-panel ${toast.tone === 'err' ? 'bg-danger text-white' : 'bg-navy text-white'}`}
        >
          {toast.message}
        </div>
      )}
    </ToastContext.Provider>
  )
}

export function useToast() {
  return useContext(ToastContext)
}

// shortcut: pre-launch, public course, sign-in and resource buttons only show a message; remove the comingSoon handlers at launch.
export const LAUNCH_MESSAGE = 'QBench courses launch on 15 January 2027. Stay tuned!'
export const RESOURCE_MESSAGE = 'Coming soon. Brochures, flyers and articles will be available here shortly.'

export function useComingSoon(message) {
  const toast = useToast()
  return (event) => {
    event.preventDefault()
    toast(message)
  }
}
