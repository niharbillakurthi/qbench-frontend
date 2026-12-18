import { useNavigate, Outlet, useLocation } from 'react-router-dom'
import { isStudent, useAuth } from '../auth/AuthContext'
import { useStudentEvents } from '../hooks/useStudentEvents'
import { AppHeader } from './AppHeader'
import { Footer } from './Footer'
import { ScrollAndFocus } from './ScrollAndFocus'
import { ReadingProgress, SmoothScroll } from './SmoothScroll'

function isPortalReadingPath(pathname) {
  return pathname.startsWith('/courses/') && pathname.includes('/modules')
}

function StudentLiveBridge() {
  const auth = useAuth()
  const navigate = useNavigate()
  const enabled = Boolean(auth.user && isStudent(auth.user))
  useStudentEvents({
    enabled,
    onSessionRevoked: async () => {
      await auth.signOut()
      navigate('/login?revoked=1', { replace: true })
    },
  })
  return null
}

export function SiteLayout() {
  const { pathname } = useLocation()
  const showReadingProgress = isPortalReadingPath(pathname)
  return (
    <>
      <SmoothScroll />
      <ScrollAndFocus />
      <StudentLiveBridge />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal focus-visible:ring-offset-2"
      >
        Skip to main content
      </a>
      <AppHeader />
      {showReadingProgress && <ReadingProgress />}
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
      <Footer />
    </>
  )
}
