import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ApiError } from '../../api/client'
import { homeFor, needsSetup, useAuth } from '../../shared/auth/AuthContext'
import { safeNextPath } from '../../shared/auth/safeNextPath'
import { Button } from '../../shared/components/Button'
import { PasswordField } from '../../shared/components/PasswordField'
import { QMark } from '../../shared/layout/Logo'

const field =
  'h-12 w-full rounded-xl border border-line bg-white px-4 text-base text-ink outline-none transition focus:border-navy focus:ring-4 focus:ring-navy/10'

export default function LoginPage() {
  const auth = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [challengeId, setChallengeId] = useState('')
  const [code, setCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [setup, setSetup] = useState(null)
  const [recoveryCodes, setRecoveryCodes] = useState(null)
  const [savedCodes, setSavedCodes] = useState(false)
  const [error, setError] = useState(
    params.get('replaced') === '1'
      ? 'Signed out because you logged in on another device.'
      : params.get('revoked') === '1'
        ? 'Your session was ended by an administrator.'
        : '',
  )
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!auth.loading && auth.user && !needsSetup(auth.user) && !recoveryCodes)
      navigate(homeFor(auth.user), { replace: true })
  }, [auth.loading, auth.user, navigate, recoveryCodes])

  const fail = (exception) =>
    setError(exception instanceof ApiError ? exception.message : 'Something went wrong. Try again.')

  const onLogin = async (event) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const result = await auth.login(email, password)
      if (result.twoFactorRequired) setChallengeId(result.challengeId)
    } catch (exception) {
      fail(exception)
    } finally {
      setBusy(false)
    }
  }

  const onCode = async (event) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      await auth.loginTwoFactor(challengeId, code.trim())
    } catch (exception) {
      fail(exception)
    } finally {
      setBusy(false)
    }
  }

  const onPassword = async (event) => {
    event.preventDefault()
    setError('')
    if (newPassword.length < 10) {
      setError('Password must be at least 10 characters.')
      return
    }
    setBusy(true)
    try {
      // Forced change after invite: session already proves identity.
      await auth.changePassword('', newPassword)
      setNewPassword('')
      setPassword('')
    } catch (exception) {
      fail(exception)
    } finally {
      setBusy(false)
    }
  }

  const loadSetup = async () => {
    setError('')
    setBusy(true)
    try {
      setSetup(await auth.setupTwoFactor())
    } catch (exception) {
      fail(exception)
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (
      auth.user &&
      !auth.user.mustChangePassword &&
      auth.user.twoFactorRequired &&
      !auth.user.totpEnabled &&
      !setup &&
      !recoveryCodes
    ) {
      loadSetup()
    }
    // load once when the setup step becomes active
  }, [auth.user?.mustChangePassword, auth.user?.totpEnabled])

  const onEnable = async (event) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const result = await auth.enableTwoFactor(code.trim())
      setRecoveryCodes(result.recoveryCodes ?? [])
      setSetup(null)
      setCode('')
    } catch (exception) {
      fail(exception)
    } finally {
      setBusy(false)
    }
  }

  let body
  if (challengeId && !auth.user) {
    body = (
      <form onSubmit={onCode} className="mt-7 grid gap-4" noValidate>
        <p className="text-sm text-mute">Enter the 6-digit code from your authenticator app, or a recovery code.</p>
        <label className="grid gap-1.5 text-sm font-medium" htmlFor="code">
          Authentication code
          <input
            id="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            value={code}
            onChange={(event) => setCode(event.target.value)}
            className={field}
          />
        </label>
        <Button type="submit" disabled={busy} className="mt-2 w-full">
          {busy ? 'Checking…' : 'Continue'}
        </Button>
      </form>
    )
  } else if (auth.user?.mustChangePassword) {
    body = (
      <form onSubmit={onPassword} className="mt-7 grid gap-4" noValidate>
        <h2 className="text-lg font-semibold text-navy">Create your new password</h2>
        <p className="text-sm text-mute">
          Choose a new password of at least 10 characters. It must differ from the temporary password.
        </p>
        <PasswordField
          id="next"
          label="New password"
          autoComplete="new-password"
          required
          minLength={10}
          value={newPassword}
          onChange={setNewPassword}
        />
        {newPassword.length > 0 && (
          <p className="text-xs text-mute">
            Strength:{' '}
            {newPassword.length >= 14 && /[A-Z]/.test(newPassword) && /[0-9]/.test(newPassword)
              ? 'Strong'
              : newPassword.length >= 10
                ? 'Okay'
                : 'Too short'}
          </p>
        )}
        <Button type="submit" disabled={busy} className="mt-2 w-full">
          {busy ? 'Saving…' : 'Create password'}
        </Button>
      </form>
    )
  } else if (recoveryCodes) {
    body = (
      <div className="mt-7 grid gap-4">
        <p className="text-sm text-mute">Save these recovery codes somewhere private. Each code works once.</p>
        <ul className="grid gap-2 rounded-xl bg-soft p-4 font-mono text-sm">
          {recoveryCodes.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <button
          type="button"
          className="text-left text-sm font-semibold text-navy"
          onClick={() => navigator.clipboard?.writeText(recoveryCodes.join('\n'))}
        >
          Copy codes
        </button>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={savedCodes} onChange={(event) => setSavedCodes(event.target.checked)} />I
          saved them
        </label>
        <Button
          type="button"
          disabled={!savedCodes}
          className="w-full"
          onClick={() => navigate(homeFor(auth.user), { replace: true })}
        >
          Continue
        </Button>
      </div>
    )
  } else if (auth.user && auth.user.twoFactorRequired && !auth.user.totpEnabled) {
    body = (
      <form onSubmit={onEnable} className="mt-7 grid gap-4" noValidate>
        <p className="text-sm text-mute">Scan this QR code with your authenticator app, then enter the 6-digit code.</p>
        {setup?.qrDataUrl && (
          <img src={setup.qrDataUrl} alt="Two-factor QR code" className="mx-auto h-44 w-44 rounded-xl bg-white p-2" />
        )}
        <label className="grid gap-1.5 text-sm font-medium" htmlFor="setup-code">
          6-digit code
          <input
            id="setup-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            pattern="\d{6}"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            className={field}
          />
        </label>
        <Button type="submit" disabled={busy || !setup} className="mt-2 w-full">
          {busy ? 'Checking…' : 'Enable two-factor'}
        </Button>
      </form>
    )
  } else {
    body = (
      <form onSubmit={onLogin} className="mt-7 grid gap-4" noValidate>
        <label className="grid gap-1.5 text-sm font-medium" htmlFor="email">
          Email
          <input
            id="email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={field}
          />
        </label>
        <PasswordField
          id="password"
          label="Password"
          autoComplete="current-password"
          required
          value={password}
          onChange={setPassword}
        />
        <Button type="submit" disabled={busy} className="mt-2 w-full">
          {busy ? 'Signing in…' : 'Sign in'}
        </Button>
        <p className="mt-3 text-center text-sm">
          <Link to="/forgot-password" className="font-semibold text-navy no-underline hover:underline">
            Forgot password?
          </Link>
        </p>
      </form>
    )
  }

  return (
    <div className="page-under-header page-gutter grid min-h-[calc(100svh-var(--site-header-offset))] place-items-center py-10 sm:py-14">
      <div className="w-full max-w-[420px] rounded-card border border-line bg-card p-8 shadow-panel">
        <QMark className="h-10 w-10" />
        <h1 className="mt-5 text-[28px] font-extrabold leading-tight">Sign in to Q Bench</h1>
        <p className="mt-1.5 text-mute">Continue your course from where you left off.</p>
        {body}
        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-soft px-4 py-3 text-sm text-danger">
            {error}
          </p>
        )}
      </div>
    </div>
  )
}
