import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { api, logoutRequest, refreshAccessToken, setAccessToken } from '../../api/client'
import { ShellSkeleton } from '../components/Skeleton'

const AuthContext = createContext(null)

export function needsSetup(user) {
  return Boolean(user && (user.mustChangePassword || (user.twoFactorRequired && !user.totpEnabled)))
}

export function isAdmin(user) {
  return Boolean(user?.roles?.includes('SUPER_ADMIN') || user?.roles?.includes('ADMIN'))
}

export function isSuperAdmin(user) {
  return Boolean(user?.roles?.includes('SUPER_ADMIN'))
}

export function isCollegeAdmin(user) {
  return Boolean(user?.roles?.includes('COLLEGE_ADMIN'))
}

export function isStudent(user) {
  return Boolean(user?.roles?.includes('STUDENT')) && !isAdmin(user) && !isCollegeAdmin(user)
}

export function homeFor(user) {
  if (needsSetup(user)) return '/login'
  if (isAdmin(user)) return '/admin'
  if (isCollegeAdmin(user)) return '/college'
  if (isStudent(user)) return '/my-courses'
  return '/'
}

export function AuthProvider({ children }) {
  const client = useQueryClient()
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const identityRef = useRef(undefined)

  const resetViewerCache = useCallback(() => {
    client.clear()
  }, [client])

  const applySession = useCallback(
    (data) => {
      if (data?.accessToken) setAccessToken(data.accessToken)
      if (data?.user) setUser(data.user)
      return data
    },
    [],
  )

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const refreshed = await refreshAccessToken()
        if (refreshed?.replaced) {
          if (!cancelled) {
            setAccessToken(null)
            setUser(null)
            resetViewerCache()
            if (!window.location.pathname.startsWith('/login')) {
              window.location.assign('/login?replaced=1')
            }
          }
          return
        }
        if (!refreshed?.accessToken) {
          if (!cancelled) setUser(null)
          return
        }
        const me = await api('/auth/me', {}, { redirectOnAuthFailure: false })
        if (!cancelled) setUser(me)
      } catch {
        if (!cancelled) {
          setAccessToken(null)
          setUser(null)
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [resetViewerCache])

  // Drop cached viewer-specific data whenever the auth identity changes.
  useEffect(() => {
    if (loading) return
    const next = user?.id ?? null
    if (identityRef.current === undefined) {
      identityRef.current = next
      return
    }
    if (identityRef.current === next) return
    identityRef.current = next
    resetViewerCache()
  }, [loading, user?.id, resetViewerCache])

  const login = async (email, password) => {
    const data = await api(
      '/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      },
      { redirectOnAuthFailure: false },
    )
    if (data.accessToken) {
      resetViewerCache()
      applySession(data)
    }
    return data
  }

  const loginTwoFactor = async (challengeId, code) => {
    resetViewerCache()
    return applySession(
      await api(
        '/auth/login/2fa',
        {
          method: 'POST',
          body: JSON.stringify({ challengeId, code }),
        },
        { redirectOnAuthFailure: false },
      ),
    )
  }

  const changePassword = async (currentPassword, newPassword) => {
    resetViewerCache()
    return applySession(
      await api(
        '/auth/change-password',
        {
          method: 'POST',
          body: JSON.stringify({
            currentPassword: currentPassword || '',
            newPassword,
          }),
        },
        { redirectOnAuthFailure: false },
      ),
    )
  }

  const setupTwoFactor = () => api('/auth/2fa/setup', {}, { redirectOnAuthFailure: false })

  const enableTwoFactor = async (code) => {
    const data = await api(
      '/auth/2fa/enable',
      {
        method: 'POST',
        body: JSON.stringify({ code }),
      },
      { redirectOnAuthFailure: false },
    )
    resetViewerCache()
    applySession(data)
    return data
  }

  const signOut = async () => {
    try {
      await logoutRequest()
    } finally {
      setAccessToken(null)
      setUser(null)
      resetViewerCache()
    }
  }

  return (
    <AuthContext.Provider
      value={{ user, loading, login, loginTwoFactor, changePassword, setupTwoFactor, enableTwoFactor, signOut }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}

function Gate({ children }) {
  const { loading } = useAuth()
  if (loading) return <ShellSkeleton />
  return children
}

export function ProtectedRoute({ children }) {
  const { user } = useAuth()
  return <Gate>{user ? children : <Navigate to="/login" replace />}</Gate>
}

export function AdminRoute({ children }) {
  const { user } = useAuth()
  return (
    <Gate>
      {!user && <Navigate to="/login" replace />}
      {user && needsSetup(user) && <Navigate to="/login" replace />}
      {user && !needsSetup(user) && isCollegeAdmin(user) && <Navigate to="/college" replace />}
      {user && !needsSetup(user) && !isAdmin(user) && !isCollegeAdmin(user) && (
        <Navigate to="/" replace />
      )}
      {user && !needsSetup(user) && isAdmin(user) && children}
    </Gate>
  )
}

export function CollegeRoute({ children }) {
  const { user } = useAuth()
  return (
    <Gate>
      {!user && <Navigate to="/login" replace />}
      {user && needsSetup(user) && <Navigate to="/login" replace />}
      {user && !needsSetup(user) && !isCollegeAdmin(user) && (
        <Navigate to={homeFor(user)} replace />
      )}
      {user && !needsSetup(user) && isCollegeAdmin(user) && children}
    </Gate>
  )
}

export function StudentRoute({ children }) {
  const { user } = useAuth()
  return (
    <Gate>
      {!user && <Navigate to="/login" replace />}
      {user && needsSetup(user) && <Navigate to="/login" replace />}
      {user && !needsSetup(user) && isAdmin(user) && <Navigate to="/admin" replace />}
      {user && !needsSetup(user) && isCollegeAdmin(user) && <Navigate to="/college" replace />}
      {user && !needsSetup(user) && !isAdmin(user) && !isCollegeAdmin(user) && children}
    </Gate>
  )
}
