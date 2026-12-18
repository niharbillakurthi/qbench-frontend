import { useMutation, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api, ApiError, setAccessToken } from '../../api/client'
import { useAuth } from '../../shared/auth/AuthContext'
import { Button } from '../../shared/components/Button'
import { PasswordField } from '../../shared/components/PasswordField'
import { QMark } from '../../shared/layout/Logo'

const field =
  'h-12 rounded-xl border border-ink/40 bg-soft/20 px-4 outline-none focus:border-navy focus:bg-white focus:ring-4 focus:ring-navy/15'

export function SuperAdminRecoveryRequestPage() {
  const [accountEmail, setAccountEmail] = useState('')
  const [message, setMessage] = useState('')
  const available = useQuery({
    queryKey: ['superadmin-recovery-available'],
    queryFn: () => api('/auth/superadmin-recovery/available', {}, { redirectOnAuthFailure: false }),
  })

  const send = useMutation({
    mutationFn: () =>
      api(
        '/auth/superadmin-recovery',
        {
          method: 'POST',
          body: JSON.stringify({
            accountEmail: accountEmail.trim() || null,
            turnstileToken: 'dev-bypass',
          }),
        },
        { redirectOnAuthFailure: false },
      ),
    onSuccess: (body) =>
      setMessage(body.message || 'If recovery is set up, a link has been sent to the recovery email.'),
    onError: (error) => setMessage(error instanceof ApiError ? error.message : 'Request failed'),
  })

  if (available.isLoading) {
    return <Shell title="Super admin recovery">Loading…</Shell>
  }
  if (!available.data?.available) {
    return (
      <Shell title="Super admin recovery">
        <p className="mt-4 text-mute">Recovery is not configured on this server.</p>
        <p className="mt-6 text-sm">
          <Link to="/login" className="font-semibold text-navy no-underline hover:underline">
            Back to sign in
          </Link>
        </p>
      </Shell>
    )
  }

  return (
    <Shell title="Super admin recovery">
      <p className="mt-3 text-sm text-mute">
        The recovery link is sent only to the configured recovery email — never to the address typed
        below.
      </p>
      <form
        className="mt-6 grid gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          send.mutate()
        }}
      >
        <label className="grid gap-1 text-sm font-medium">
          Super admin account (optional)
          <input
            className={field}
            type="email"
            value={accountEmail}
            onChange={(event) => setAccountEmail(event.target.value)}
            placeholder="admin@example.com"
          />
        </label>
        <Button type="submit" disabled={send.isPending} className="w-full">
          {send.isPending ? 'Sending…' : 'Send recovery link'}
        </Button>
      </form>
      {message ? <p className="mt-4 text-sm text-mute">{message}</p> : null}
      <p className="mt-6 text-sm">
        <Link to="/login" className="font-semibold text-navy no-underline hover:underline">
          Back to sign in
        </Link>
      </p>
    </Shell>
  )
}

export default function SuperAdminRecoveryPage() {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  if (!token) {
    return <SuperAdminRecoveryRequestPage />
  }
  return <SuperAdminRecoveryCompletePage token={token} />
}

function SuperAdminRecoveryCompletePage({ token }) {
  const navigate = useNavigate()
  const auth = useAuth()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [setup, setSetup] = useState(null)
  const [code, setCode] = useState('')
  const [recoveryCodes, setRecoveryCodes] = useState(null)

  const status = useQuery({
    queryKey: ['superadmin-recovery-status', token],
    queryFn: () =>
      api(
        `/auth/superadmin-recovery/status?token=${encodeURIComponent(token)}`,
        {},
        { redirectOnAuthFailure: false },
      ),
  })

  const complete = useMutation({
    mutationFn: () =>
      api(
        '/auth/superadmin-recovery/complete',
        { method: 'POST', body: JSON.stringify({ token, password }) },
        { redirectOnAuthFailure: false },
      ),
    onSuccess: async (body) => {
      if (body.accessToken) setAccessToken(body.accessToken)
      const qr = await auth.setupTwoFactor()
      setSetup(qr)
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not set password'),
  })

  const enable = useMutation({
    mutationFn: () => auth.enableTwoFactor(code),
    onSuccess: (body) => {
      setRecoveryCodes(body.recoveryCodes || [])
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Invalid code'),
  })

  useEffect(() => {
    setError('')
  }, [password, confirm, code])

  if (status.isLoading) {
    return <Shell title="Super admin recovery">Checking link…</Shell>
  }
  if (!status.data?.valid) {
    return (
      <Shell title="Link expired">
        <p className="mt-4 text-mute">This recovery link is invalid or has already been used.</p>
        <p className="mt-6 text-sm">
          <Link
            to="/superadmin-recovery"
            className="font-semibold text-navy no-underline hover:underline"
          >
            Request a new link
          </Link>
        </p>
      </Shell>
    )
  }

  if (recoveryCodes) {
    return (
      <Shell title="Recovery codes">
        <p className="mt-3 text-sm text-mute">Save these codes. They are shown once.</p>
        <ul className="mt-4 grid gap-1 font-mono text-sm">
          {recoveryCodes.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <Button className="mt-6 w-full" onClick={() => navigate('/admin')}>
          Continue to admin
        </Button>
      </Shell>
    )
  }

  if (setup) {
    return (
      <Shell title="Set up two-factor authentication">
        <p className="mt-3 text-sm text-mute">Scan the QR code, then enter a 6-digit code.</p>
        {setup.qrDataUrl ? (
          <img src={setup.qrDataUrl} alt="Authenticator QR code" className="mt-4 h-40 w-40" />
        ) : null}
        <form
          className="mt-4 grid gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            enable.mutate()
          }}
        >
          <label className="grid gap-1 text-sm font-medium">
            Authenticator code
            <input
              className={field}
              value={code}
              onChange={(event) => setCode(event.target.value)}
              required
            />
          </label>
          <Button type="submit" disabled={enable.isPending} className="w-full">
            {enable.isPending ? 'Saving…' : 'Enable 2FA'}
          </Button>
        </form>
        {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
      </Shell>
    )
  }

  return (
    <Shell title="Set a new password">
      <p className="mt-3 text-sm text-mute">Account: {status.data.email}. Old 2FA will be cleared.</p>
      <form
        className="mt-6 grid gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          if (password !== confirm) {
            setError('Passwords do not match')
            return
          }
          complete.mutate()
        }}
      >
        <PasswordField label="New password" value={password} onChange={setPassword} required minLength={10} />
        <PasswordField label="Confirm password" value={confirm} onChange={setConfirm} required minLength={10} />
        <Button type="submit" disabled={complete.isPending} className="w-full">
          {complete.isPending ? 'Saving…' : 'Save password and continue'}
        </Button>
      </form>
      {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
    </Shell>
  )
}

function Shell({ title, children }) {
  return (
    <div className="page-under-header page-gutter grid min-h-[calc(100svh-var(--site-header-offset))] place-items-center py-10 sm:py-14">
      <div className="w-full max-w-md rounded-card border border-line bg-card p-8 shadow-panel">
        <QMark className="h-10 w-10" />
        <h1 className="mt-5 font-display text-3xl font-bold text-navy">{title}</h1>
        {children}
      </div>
    </div>
  )
}
