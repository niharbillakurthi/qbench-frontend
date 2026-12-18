import { useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../shared/auth/AuthContext'
import { SITE } from '../../data/site'
import { CollegeDashboardPage } from './CollegeDashboardPage'
import { CollegeReportsPage } from './CollegeReportsPage'
import { CollegeSettingsPage } from './CollegeSettingsPage'
import { CollegeStudentsPage } from './CollegeStudentsPage'

const ITEMS = [
  { to: '/college', label: 'Dashboard', end: true },
  { to: '/college/students', label: 'Students' },
  { to: '/college/reports', label: 'Reports' },
  { to: '/college/settings', label: 'Settings' },
]

export default function CollegeApp() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [navOpen, setNavOpen] = useState(false)

  useEffect(() => {
    setNavOpen(false)
  }, [location.pathname])

  return (
    <div className="min-h-svh bg-surface text-ink">
      {navOpen && (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-ink/45 md:hidden"
          aria-label="Close menu"
          onClick={() => setNavOpen(false)}
        />
      )}
      <aside
        id="college-nav"
        className={`${navOpen ? 'translate-x-0' : '-translate-x-full'} fixed inset-y-0 left-0 z-40 flex w-[min(18rem,88vw)] flex-col bg-shell text-shell-text transition-transform duration-200 ease-out md:w-64 md:translate-x-0`}
      >
        <div className="flex items-start justify-between gap-3 px-5 py-5">
          <div>
            <p className="text-xs font-bold tracking-[0.16em] text-shell-mute uppercase">College</p>
            <p className="mt-1 font-display text-lg font-bold text-white">{SITE.product}</p>
          </div>
          <button
            type="button"
            className="rounded-lg px-2 py-1 text-sm font-semibold text-shell-mute hover:bg-white/10 hover:text-white md:hidden"
            aria-label="Close menu"
            onClick={() => setNavOpen(false)}
          >
            Close
          </button>
        </div>
        <nav aria-label="College admin" className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 pb-6">
          {ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `rounded-xl px-3 py-2.5 text-sm no-underline focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none ${isActive ? 'bg-white/10 font-semibold text-white' : 'text-shell-mute hover:bg-white/5 hover:text-white'}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="md:pl-64">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-line bg-card/95 px-3 backdrop-blur sm:px-4">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              className="rounded-lg border border-line px-2.5 py-1.5 text-sm font-semibold text-navy md:hidden"
              aria-expanded={navOpen}
              aria-controls="college-nav"
              onClick={() => setNavOpen((open) => !open)}
            >
              Menu
            </button>
            <p className="truncate font-display text-base font-bold text-navy sm:text-lg">
              {SITE.product}
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="hidden rounded-full bg-navy/10 px-2.5 py-1 font-semibold text-navy sm:inline">
              College admin
            </span>
            <span className="hidden max-w-[12rem] truncate text-mute sm:inline">{user?.name}</span>
            <button
              type="button"
              className="rounded-lg px-2 py-1 font-semibold text-navy hover:bg-soft"
              onClick={async () => {
                await signOut()
                navigate('/login')
              }}
            >
              Sign out
            </button>
          </div>
        </header>
        <main className="px-3 py-5 sm:px-6 sm:py-6">
          <Routes>
            <Route index element={<CollegeDashboardPage />} />
            <Route path="students" element={<CollegeStudentsPage />} />
            <Route path="reports" element={<CollegeReportsPage />} />
            <Route path="settings" element={<CollegeSettingsPage />} />
            <Route
              path="*"
              element={
                <p className="text-sm text-mute">
                  Page not found. <Link to="/college">Back to dashboard</Link>
                </p>
              }
            />
          </Routes>
        </main>
      </div>
    </div>
  )
}
