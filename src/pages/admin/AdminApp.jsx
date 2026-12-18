import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { isSuperAdmin, useAuth } from '../../shared/auth/AuthContext'
import { SITE } from '../../data/site'
import { AdminsPage } from './AdminsPage'
import { AuditPage } from './AuditPage'
import { CoursesPage } from './CoursesPage'
import { DashboardPage } from './DashboardPage'
import { EnquiriesPage } from './EnquiriesPage'
import { ForbiddenPage } from './ForbiddenPage'
import { LegacyModulesRedirect } from './LegacyModulesRedirect'
import { MediaLibraryPage } from './MediaLibraryPage'
import { ModulesWorkspace } from './components/ModulesWorkspace'
import { QuizEditorPage } from './QuizEditorPage'
import { QuizzesPage } from './QuizzesPage'
import { SettingsPage } from './SettingsPage'
import { ReportsPage } from './ReportsPage'
import { CollegesPage } from './CollegesPage'
import { StudentsPage } from './StudentsPage'
import { SitePagesAdminPage } from './SitePagesAdminPage'
import { SiteResourcesAdminPage } from './SiteResourcesAdminPage'

const ITEMS = [
  { to: '/admin', label: 'Dashboard', end: true },
  { to: '/admin/courses', label: 'Courses' },
  { to: '/admin/site/pages', label: 'Site', superOnly: true },
  { to: '/admin/quizzes', label: 'Quizzes' },
  { to: '/admin/media', label: 'Media' },
  { to: '/admin/enquiries', label: 'Enquiries', needs: 'canViewEnquiries' },
  { to: '/admin/users', label: 'Users', superOnly: true },
  { to: '/admin/colleges', label: 'Colleges', superOnly: true },
  { to: '/admin/reports', label: 'Reports' },
  { to: '/admin/admins', label: 'Admins', superOnly: true },
  { to: '/admin/settings', label: 'Settings', superOnly: true },
  { to: '/admin/audit', label: 'Audit log', superOnly: true },
]

function roleBadge(user) {
  if (isSuperAdmin(user)) return 'Super admin'
  return 'Admin'
}

function canSeeItem(item, user, superAdmin) {
  if (item.superOnly && !superAdmin) return false
  if (item.needs && !user?.capabilities?.[item.needs]) return false
  return true
}

function LegacyModuleIdRedirect() {
  const params = useParams()
  const id = params.moduleId || params.topicId
  return <Navigate to={`/admin/modules?module=${id}`} replace />
}

export default function AdminApp() {
  const { user } = useAuth()
  const superAdmin = isSuperAdmin(user)
  const location = useLocation()
  const [navOpen, setNavOpen] = useState(false)
  const visible = ITEMS.filter((item) => canSeeItem(item, user, superAdmin))

  useEffect(() => {
    setNavOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!navOpen) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') setNavOpen(false)
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [navOpen])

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
        id="admin-nav"
        className={`${navOpen ? 'translate-x-0' : '-translate-x-full'} fixed inset-y-0 left-0 z-40 flex w-[min(18rem,88vw)] flex-col bg-shell text-shell-text transition-transform duration-200 ease-out md:w-64 md:translate-x-0`}
      >
        <div className="flex items-start justify-between gap-3 px-5 py-5">
          <div>
            <p className="text-xs font-bold tracking-[0.16em] text-shell-mute uppercase">QbitForce</p>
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
        <nav aria-label="Admin" className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 pb-6">
          {visible.map((item) => (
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
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line text-navy md:hidden"
              aria-expanded={navOpen}
              aria-controls="admin-nav"
              aria-label="Open menu"
              onClick={() => setNavOpen(true)}
            >
              <span className="sr-only">Menu</span>
              <span aria-hidden="true" className="flex flex-col gap-1.5">
                <span className="block h-0.5 w-4 rounded bg-navy" />
                <span className="block h-0.5 w-4 rounded bg-navy" />
                <span className="block h-0.5 w-4 rounded bg-navy" />
              </span>
            </button>
            <p className="truncate font-display font-bold text-navy">{SITE.product}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2 text-sm sm:gap-3">
            <span className="hidden rounded-full border border-line bg-soft px-2.5 py-1 text-xs font-semibold text-navy sm:inline">
              {roleBadge(user)}
            </span>
            <Link
              to="/"
              className="hidden rounded-xl px-2 py-1.5 font-semibold text-navy no-underline hover:bg-soft sm:inline"
            >
              View site
            </Link>
            <UserMenu />
          </div>
        </header>
        <main className="p-3 sm:p-6">
          <p className="mb-3 rounded-xl border border-line bg-soft px-3 py-2 text-sm text-mute md:hidden">
            Best on a larger screen — lists and enquiries work here; the module editor is easier on tablet or desktop.
          </p>
          <Routes>
            <Route index element={<DashboardPage />} />
            <Route path="courses" element={<CoursesPage />} />
            <Route path="courses/:courseId/modules" element={<ModulesWorkspace />} />
            <Route
              path="site/pages"
              element={
                <SuperOnly>
                  <SitePagesAdminPage />
                </SuperOnly>
              }
            />
            <Route
              path="site/pages/:slug"
              element={
                <SuperOnly>
                  <SitePagesAdminPage />
                </SuperOnly>
              }
            />
            <Route
              path="site/resources"
              element={
                <SuperOnly>
                  <SiteResourcesAdminPage />
                </SuperOnly>
              }
            />
            <Route path="quizzes" element={<QuizzesPage />} />
            <Route path="quizzes/:quizId" element={<QuizEditorPage />} />
            <Route path="media" element={<MediaLibraryPage />} />
            <Route
              path="enquiries"
              element={
                <CapabilityOnly need="canViewEnquiries">
                  <EnquiriesPage />
                </CapabilityOnly>
              }
            />
            <Route
              path="users"
              element={
                <SuperOnly>
                  <StudentsPage />
                </SuperOnly>
              }
            />
            <Route path="students" element={<Navigate to="/admin/users" replace />} />
            <Route
              path="colleges"
              element={
                <SuperOnly>
                  <CollegesPage />
                </SuperOnly>
              }
            />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="outline" element={<LegacyModulesRedirect />} />
            <Route path="modules" element={<LegacyModulesRedirect />} />
            <Route path="modules/new" element={<LegacyModulesRedirect />} />
            <Route path="modules/:moduleId" element={<LegacyModuleIdRedirect />} />
            <Route path="topics/:topicId" element={<LegacyModuleIdRedirect />} />
            <Route
              path="admins"
              element={
                <SuperOnly>
                  <AdminsPage />
                </SuperOnly>
              }
            />
            <Route
              path="settings"
              element={
                <SuperOnly>
                  <SettingsPage />
                </SuperOnly>
              }
            />
            <Route
              path="audit"
              element={
                <SuperOnly>
                  <AuditPage />
                </SuperOnly>
              }
            />
          </Routes>
        </main>
      </div>
    </div>
  )
}

function SuperOnly({ children }) {
  const { user } = useAuth()
  if (!isSuperAdmin(user)) return <ForbiddenPage />
  return children
}

function CapabilityOnly({ need, children }) {
  const { user } = useAuth()
  if (isSuperAdmin(user) || user?.capabilities?.[need]) return children
  return <ForbiddenPage />
}

function UserMenu() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const panel = useRef(null)
  useEffect(() => {
    if (!open) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false)
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
      const items = [...panel.current.querySelectorAll('[role="menuitem"]')]
      if (!items.length) return
      event.preventDefault()
      const current = items.indexOf(document.activeElement)
      const next = event.key === 'ArrowDown' ? current + 1 : current - 1
      items[(next + items.length) % items.length].focus()
    }
    const onPointer = (event) => {
      if (!panel.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onPointer)
    }
  }, [open])
  return (
    <div className="relative" ref={panel}>
      <button
        type="button"
        className="max-w-[9rem] truncate rounded-xl px-2.5 py-1.5 font-semibold text-navy hover:bg-soft focus-visible:ring-2 focus-visible:ring-navy focus-visible:outline-none sm:max-w-[14rem]"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((value) => !value)}
      >
        {user?.name || 'Account'}
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-56 rounded-2xl border border-line bg-card p-1 text-ink shadow-panel"
        >
          <p className="truncate px-3 py-2 text-xs text-mute" role="none">
            {user?.email}
          </p>
          <Link
            to="/"
            role="menuitem"
            className="block rounded-xl px-3 py-2.5 text-sm no-underline hover:bg-soft sm:hidden"
            onClick={() => setOpen(false)}
          >
            View site
          </Link>
          <button
            type="button"
            role="menuitem"
            className="block w-full rounded-xl px-3 py-2.5 text-left text-sm hover:bg-soft"
            onClick={() => setOpen(false)}
          >
            Profile
          </button>
          <button
            type="button"
            role="menuitem"
            className="block w-full rounded-xl px-3 py-2.5 text-left text-sm hover:bg-soft"
            onClick={() => setOpen(false)}
          >
            {user?.totpEnabled ? '2FA on' : '2FA'}
          </button>
          <button
            type="button"
            role="menuitem"
            className="block w-full rounded-xl px-3 py-2.5 text-left text-sm text-danger hover:bg-soft"
            onClick={async () => {
              setOpen(false)
              await signOut()
              navigate('/login')
            }}
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}
