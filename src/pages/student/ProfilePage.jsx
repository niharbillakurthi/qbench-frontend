import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, ApiError } from '../../api/client'
import { useAuth } from '../../shared/auth/AuthContext'
import { PasswordField } from '../../shared/components/PasswordField'
import { useToast } from '../../shared/components/Toast'

const field =
  'h-12 w-full rounded-xl border border-line bg-white px-4 text-base text-ink outline-none focus:border-navy focus:ring-4 focus:ring-navy/10'

export default function ProfilePage() {
  const { user, changePassword, setupTwoFactor, enableTwoFactor, signOut } = useAuth()
  const toast = useToast()
  const [name, setName] = useState(user?.name ?? '')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [code, setCode] = useState('')
  const [setup, setSetup] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const saveName = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api('/student/profile', { method: 'PATCH', body: JSON.stringify({ name }) })
      toast('Profile saved')
    } catch (exception) {
      setError(exception instanceof ApiError ? exception.message : 'Save failed')
    } finally {
      setBusy(false)
    }
  }

  const onPassword = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await changePassword(currentPassword, newPassword)
      setCurrentPassword('')
      setNewPassword('')
      toast('Password updated')
    } catch (exception) {
      setError(exception instanceof ApiError ? exception.message : 'Password change failed')
    } finally {
      setBusy(false)
    }
  }

  const start2fa = async () => {
    setBusy(true)
    setError('')
    try {
      setSetup(await setupTwoFactor())
    } catch (exception) {
      setError(exception instanceof ApiError ? exception.message : 'Could not start 2FA')
    } finally {
      setBusy(false)
    }
  }

  const confirm2fa = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await enableTwoFactor(code.trim())
      setSetup(null)
      setCode('')
      toast('Two-factor authentication enabled')
    } catch (exception) {
      setError(exception instanceof ApiError ? exception.message : 'Could not enable 2FA')
    } finally {
      setBusy(false)
    }
  }

  const revokeAll = async () => {
    setBusy(true)
    try {
      await api('/student/profile/revoke-all-sessions', { method: 'POST' })
      await signOut()
    } catch (exception) {
      setError(exception instanceof ApiError ? exception.message : 'Could not sign out devices')
      setBusy(false)
    }
  }

  return (
    <div className="page-under-header bg-card">
    <div className="container-page max-w-xl py-10 sm:py-14">
      <p className="text-sm">
        <Link to="/my-courses" className="font-semibold text-navy no-underline hover:underline">
          ← My courses
        </Link>
      </p>
      <h1 className="mt-4 font-display text-3xl font-bold text-navy">Profile</h1>
      {error && (
        <p role="alert" className="mt-4 text-sm text-danger">
          {error}
        </p>
      )}

      <form onSubmit={saveName} className="mt-8 grid gap-3">
        <label className="grid gap-1 text-sm font-medium">
          Name
          <input className={field} value={name} onChange={(event) => setName(event.target.value)} required />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Email
          <input className={`${field} bg-soft`} value={user?.email ?? ''} readOnly />
        </label>
        <button type="submit" disabled={busy} className="rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white">
          Save name
        </button>
      </form>

      <form onSubmit={onPassword} className="mt-10 grid gap-3 border-t border-line pt-8">
        <h2 className="font-display text-xl font-bold">Change password</h2>
        <PasswordField label="Current password" value={currentPassword} onChange={setCurrentPassword} />
        <PasswordField label="New password" value={newPassword} onChange={setNewPassword} />
        <button type="submit" disabled={busy} className="rounded-xl border border-line px-4 py-3 text-sm font-semibold text-navy">
          Update password
        </button>
      </form>

      <div className="mt-10 grid gap-3 border-t border-line pt-8">
        <h2 className="font-display text-xl font-bold">Two-factor authentication</h2>
        {user?.totpEnabled ? (
          <p className="text-sm text-mute">2FA is on for your account.</p>
        ) : setup ? (
          <form onSubmit={confirm2fa} className="grid gap-3">
            {setup.qrDataUrl && <img src={setup.qrDataUrl} alt="2FA QR code" className="h-40 w-40" />}
            <input
              className={field}
              placeholder="6-digit code"
              value={code}
              onChange={(event) => setCode(event.target.value)}
            />
            <button type="submit" disabled={busy} className="rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white">
              Confirm 2FA
            </button>
          </form>
        ) : (
          <button type="button" disabled={busy} onClick={start2fa} className="rounded-xl border border-line px-4 py-3 text-sm font-semibold text-navy">
            Turn on 2FA
          </button>
        )}
      </div>

      <div className="mt-10 border-t border-line pt-8">
        <button type="button" disabled={busy} onClick={revokeAll} className="text-sm font-semibold text-danger">
          Sign out of all devices
        </button>
      </div>
    </div>
    </div>
  )
}
