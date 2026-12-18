import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api, ApiError } from '../../api/client'
import { useAuth } from '../../shared/auth/AuthContext'
import { PasswordField } from '../../shared/components/PasswordField'
import { homeFor } from '../../shared/auth/AuthContext'

function strength(password) {
  let score = 0
  if (password.length >= 10) score += 1
  if (password.length >= 14) score += 1
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1
  if (/\d/.test(password)) score += 1
  if (/[^A-Za-z0-9]/.test(password)) score += 1
  return score
}

export default function SetPasswordPage({ mode = 'invite' }) {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const navigate = useNavigate()
  const auth = useAuth()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [expired, setExpired] = useState(false)
  const [email, setEmail] = useState('')

  const status = useQuery({
    queryKey: ['auth-token', mode, token],
    enabled: Boolean(token),
    queryFn: async () => {
      try {
        return await api(
          `/auth/invite/status?token=${encodeURIComponent(token)}`,
          {},
          { redirectOnAuthFailure: false },
        )
      } catch (exception) {
        if (exception instanceof ApiError && (exception.status === 400 || exception.status === 404)) {
          setExpired(true)
          return null
        }
        throw exception
      }
    },
    retry: false,
  })

  const score = useMemo(() => strength(password), [password])

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }
    if (password.length < 10) {
      setError('Password must be at least 10 characters.')
      return
    }
    setBusy(true)
    try {
      const path = mode === 'reset' ? '/auth/reset-password' : '/auth/set-password'
      const data = await api(
        path,
        { method: 'POST', body: JSON.stringify({ token, password }) },
        { redirectOnAuthFailure: false },
      )
      if (data?.accessToken) {
        // session issued — refresh auth context via reload home
        window.location.assign(homeFor(data.user) || '/my-courses')
        return
      }
      navigate('/login', { replace: true })
    } catch (exception) {
      if (exception instanceof ApiError && (exception.status === 400 || exception.status === 404)) {
        setExpired(true)
      }
      setError(exception instanceof ApiError ? exception.message : 'Could not set password')
    } finally {
      setBusy(false)
    }
  }

  const requestInvite = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api(
        '/auth/invite/request-new',
        { method: 'POST', body: JSON.stringify({ email: email.trim().toLowerCase() }) },
        { redirectOnAuthFailure: false },
      )
      setError('')
      alert('If an account needs an invite, we have sent a new link.')
    } catch (exception) {
      setError(exception instanceof ApiError ? exception.message : 'Request failed')
    } finally {
      setBusy(false)
    }
  }

  if (!token || expired || status.isError) {
    return (
      <div className="page-under-header container-page max-w-md py-10 sm:py-14">
        <h1 className="font-display text-3xl font-bold text-navy">Link expired</h1>
        <p className="mt-3 text-mute">This link is invalid or has already been used.</p>
        <form onSubmit={requestInvite} className="mt-8 grid gap-3">
          <label className="grid gap-1 text-sm font-medium">
            Email
            <input
              className="h-12 rounded-xl border border-line px-4"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <button type="submit" disabled={busy} className="rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white">
            Request a new invite
          </button>
        </form>
        <p className="mt-6 text-sm">
          <Link to="/login" className="font-semibold text-navy no-underline hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    )
  }

  return (
    <div className="page-under-header container-page max-w-md py-10 sm:py-14">
      <h1 className="font-display text-3xl font-bold text-navy">
        {mode === 'reset' ? 'Reset your password' : 'Set your password'}
      </h1>
      <p className="mt-2 text-mute">Choose a password with at least 10 characters.</p>
      <form onSubmit={submit} className="mt-8 grid gap-4">
        <PasswordField label="Password" value={password} onChange={setPassword} />
        <div>
          <div className="mb-1 flex gap-1">
            {[0, 1, 2, 3, 4].map((index) => (
              <span
                key={index}
                className={`h-1.5 flex-1 rounded-full ${index < score ? 'bg-navy' : 'bg-soft'}`}
              />
            ))}
          </div>
          <p className="text-xs text-mute">Strength meter</p>
        </div>
        <PasswordField label="Confirm password" value={confirm} onChange={setConfirm} />
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy || status.isLoading} className="rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white">
          {busy ? 'Saving…' : 'Save password'}
        </button>
      </form>
    </div>
  )
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    try {
      await api(
        '/auth/forgot-password',
        { method: 'POST', body: JSON.stringify({ email: email.trim().toLowerCase() }) },
        { redirectOnAuthFailure: false },
      )
      setDone(true)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="page-under-header container-page max-w-md py-10 sm:py-14">
      <h1 className="font-display text-3xl font-bold text-navy">Forgot password</h1>
      {done ? (
        <p className="mt-4 text-mute">If an account exists, we have sent a link.</p>
      ) : (
        <form onSubmit={submit} className="mt-8 grid gap-3">
          <label className="grid gap-1 text-sm font-medium">
            Email
            <input
              className="h-12 rounded-xl border border-ink/40 bg-soft/20 px-4 outline-none focus:border-navy focus:bg-white focus:ring-4 focus:ring-navy/15"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <button type="submit" disabled={busy} className="rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white">
            Send reset link
          </button>
        </form>
      )}
      <p className="mt-6 text-sm">
        <Link to="/login" className="font-semibold text-navy no-underline hover:underline">
          Back to sign in
        </Link>
      </p>
    </div>
  )
}
