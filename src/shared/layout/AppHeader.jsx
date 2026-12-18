import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { isAdmin, useAuth } from '../auth/AuthContext'
import { LAUNCH_MESSAGE, useComingSoon } from '../components/Toast'
import { MAIN_NAV } from '../../data/site'
import { ShellLogo } from './Logo'

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal focus-visible:ring-offset-2'

function navTarget(item) {
  const hashAt = item.to.indexOf('#')
  if (hashAt === -1) return item.to
  return { pathname: item.to.slice(0, hashAt) || '/', hash: item.to.slice(hashAt) }
}

function isActive(item, pathname, hash) {
  if (item.to.includes('#')) {
    const [path, frag] = item.to.split('#')
    return pathname === (path || '/') && hash === `#${frag}`
  }
  return pathname === item.to || pathname.startsWith(`${item.to}/`)
}

function ArrowIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 17 17 7" />
      <path d="M9 7h8v8" />
    </svg>
  )
}

function RequestCourseButton({ light, onNavigate, className = '' }) {
  const tone = light ? 'bg-white text-navy' : 'bg-navy text-white'
  return (
    <Link
      to="/enquiry"
      onClick={onNavigate}
      className={`group inline-flex items-center gap-2 no-underline ${focusRing} ${className}`}
    >
      <span className={`inline-flex h-11 items-center justify-center rounded-full px-4 text-sm font-semibold sm:h-12 sm:px-5 sm:text-base ${tone}`}>
        Request a course
      </span>
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${tone}`}>
        <ArrowIcon className="h-4 w-4 motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:rotate-45" />
      </span>
    </Link>
  )
}

function UserMenu({ light, onNavigate }) {
  const { user, loading, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const launchSoon = useComingSoon(LAUNCH_MESSAGE)
  if (loading) return <span className={`px-3 text-sm ${light ? 'text-white/85' : 'text-mute'}`}>…</span>
  if (!user) {
    return (
      <Link
        to="/login"
        onClick={(event) => {
          launchSoon(event)
          onNavigate?.()
        }}
        className={`hidden text-sm font-medium no-underline transition-colors duration-200 lg:inline-flex ${focusRing} ${light ? 'text-white hover:text-white' : 'text-ink hover:text-navy'}`}
      >
        Sign in
      </Link>
    )
  }
  return (
    <div className="relative hidden lg:block">
      <button
        type="button"
        className={`inline-flex min-h-11 items-center gap-2 px-2 text-sm font-medium ${focusRing} ${light ? 'text-white' : 'text-ink hover:text-navy'}`}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="max-w-36 truncate">{user.name}</span>
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-12 z-50 w-56 rounded-xl border border-line bg-card p-1 text-ink shadow-panel">
          {isAdmin(user) ? (
            <Link role="menuitem" to="/admin" onClick={() => { setOpen(false); onNavigate?.() }} className="block rounded-lg px-3 py-2 text-sm font-semibold text-navy no-underline hover:bg-soft">
              Admin dashboard
            </Link>
          ) : (
            <>
              <Link role="menuitem" to="/my-courses" onClick={() => { setOpen(false); onNavigate?.() }} className="block rounded-lg px-3 py-2 text-sm font-semibold text-navy no-underline hover:bg-soft">
                My courses
              </Link>
              <Link role="menuitem" to="/profile" onClick={() => { setOpen(false); onNavigate?.() }} className="block rounded-lg px-3 py-2 text-sm no-underline hover:bg-soft">
                Profile
              </Link>
            </>
          )}
          <button
            role="menuitem"
            type="button"
            className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-soft"
            onClick={async () => {
              setOpen(false)
              await signOut()
              navigate('/')
            }}
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}

export function AppHeader() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { user, signOut } = useAuth()
  const launchSoon = useComingSoon(LAUNCH_MESSAGE)
  const navigate = useNavigate()
  const { pathname, hash } = useLocation()
  const menuButtonRef = useRef(null)
  const menuRef = useRef(null)
  const light = menuOpen

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    setMenuOpen(false)
  }, [pathname, hash])

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [menuOpen])

  useEffect(() => {
    if (!menuOpen) return
    const panel = menuRef.current
    const button = menuButtonRef.current
    const focusables = () => [button, ...panel.querySelectorAll('a[href], button:not([disabled])')].filter(Boolean)
    panel.querySelector('a[href]')?.focus()
    const onKey = (e) => {
      if (e.key !== 'Tab') return
      const list = focusables()
      if (!list.length) return
      const first = list[0]
      const last = list[list.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      button?.focus()
    }
  }, [menuOpen])

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-50 pt-[env(safe-area-inset-top,0px)] transition-colors duration-200 ${
          menuOpen ? 'bg-navy-deep' : 'border-b border-line bg-soft shadow-sm'
        }`}
      >
        <div className="mx-auto flex h-20 w-full items-center justify-between gap-3 px-[var(--nav-gutter)] md:gap-6">
          <ShellLogo inverted={light} />

          <nav aria-label="Primary" className="hidden items-center gap-7 lg:flex">
            {MAIN_NAV.map((item) => {
              const active = isActive(item, pathname, hash)
              return (
                <Link
                  key={item.id}
                  to={navTarget(item)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative text-sm font-medium no-underline transition-colors duration-200 ${focusRing} ${
                    light ? 'text-white/85 hover:text-white' : 'text-ink hover:text-navy'
                  }`}
                >
                  {item.label}
                  {active && <span className="absolute -bottom-2 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-signal" aria-hidden="true" />}
                </Link>
              )
            })}
          </nav>

          <div className="ml-auto hidden shrink-0 items-center gap-5 lg:flex">
            <UserMenu light={light} />
            <RequestCourseButton light={light} />
          </div>

          <button
            ref={menuButtonRef}
            type="button"
            className={`grid h-11 w-11 flex-none place-items-center rounded-lg lg:hidden ${focusRing} ${light ? 'text-white hover:bg-white/10' : 'text-navy hover:bg-soft'}`}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            aria-controls="site-menu"
            onClick={() => setMenuOpen((o) => !o)}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </header>

      {menuOpen && (
        <div
          ref={menuRef}
          id="site-menu"
          className="fixed inset-0 z-40 overflow-y-auto bg-navy-deep pt-[calc(5rem+env(safe-area-inset-top,0px))] lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
        >
          <nav className="mx-auto flex min-h-full w-full flex-col gap-1 px-[var(--nav-gutter)] py-6">
            {MAIN_NAV.map((item) => (
              <Link
                key={item.id}
                to={navTarget(item)}
                onClick={() => setMenuOpen(false)}
                className={`rounded-xl px-2 py-4 text-2xl font-semibold text-white no-underline ${focusRing}`}
              >
                {item.label}
              </Link>
            ))}
            {!user && (
              <Link
                to="/login"
                onClick={(event) => {
                  launchSoon(event)
                  setMenuOpen(false)
                }}
                className={`mt-4 rounded-xl px-2 py-4 text-2xl font-semibold text-white no-underline ${focusRing}`}>
                Sign in
              </Link>
            )}
            <Link
              to="/enquiry"
              onClick={() => setMenuOpen(false)}
              className={`mt-4 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-white px-4 text-lg font-semibold text-navy no-underline ${focusRing}`}
            >
              Request a course
            </Link>
            {user && (
              <div className="mt-6 grid gap-1 border-t border-white/20 pt-4">
                {isAdmin(user) ? (
                  <Link to="/admin" onClick={() => setMenuOpen(false)} className={`rounded-xl px-2 py-3 text-white no-underline ${focusRing}`}>
                    Admin dashboard
                  </Link>
                ) : (
                  <>
                    <Link to="/my-courses" onClick={() => setMenuOpen(false)} className={`rounded-xl px-2 py-3 text-white no-underline ${focusRing}`}>
                      My courses
                    </Link>
                    <Link to="/profile" onClick={() => setMenuOpen(false)} className={`rounded-xl px-2 py-3 text-white no-underline ${focusRing}`}>
                      Profile
                    </Link>
                  </>
                )}
                <button
                  type="button"
                  className={`rounded-xl px-2 py-3 text-left text-white ${focusRing}`}
                  onClick={async () => {
                    setMenuOpen(false)
                    await signOut()
                    navigate('/')
                  }}
                >
                  Sign out
                </button>
              </div>
            )}
          </nav>
        </div>
      )}

    </>
  )
}
