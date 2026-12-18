import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api, ApiError } from '../../api/client'
import { useAuth } from '../../shared/auth/AuthContext'
import { PasswordField } from '../../shared/components/PasswordField'
import { useToast } from '../../shared/components/Toast'
import { AdminPageHeader } from '../admin/components/AdminUi'
import { btnPrimary, btnSecondary, fieldClass, labelClass, panelClass, sectionLabel } from '../admin/components/admin.css'

export function CollegeSettingsPage() {
  const { user, changePassword, setupTwoFactor, enableTwoFactor } = useAuth()
  const toast = useToast()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [code, setCode] = useState('')
  const [setup, setSetup] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const profile = useQuery({
    queryKey: ['auth-me'],
    queryFn: () => api('/auth/me'),
    initialData: user ?? undefined,
  })

  const me = profile.data ?? user

  const onPassword = async (event) => {
    event.preventDefault()
    if (newPassword !== confirmPassword) {
      toast('New passwords do not match', 'err')
      return
    }
    setBusy(true)
    setError('')
    try {
      await changePassword(currentPassword, newPassword)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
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
      profile.refetch()
    } catch (exception) {
      setError(exception instanceof ApiError ? exception.message : 'Could not enable 2FA')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="max-w-xl">
      <AdminPageHeader title="Settings" description="Your college admin profile and security." />
      {error && (
        <p role="alert" className="mt-4 text-sm text-danger">
          {error}
        </p>
      )}

      <div className={`mt-6 grid gap-3 p-4 ${panelClass}`}>
        <p className={sectionLabel}>Profile</p>
        <p className="font-display text-xl font-bold text-navy">{me?.name}</p>
        <p className="text-sm text-mute">{me?.email}</p>
        {(me?.collegeName || me?.college?.name) && (
          <p className="text-sm text-ink">{me.collegeName ?? me.college?.name}</p>
        )}
        <p className="text-sm text-mute">
          2FA: {me?.totpEnabled ? 'On' : me?.twoFactorRequired ? 'Required' : 'Off'}
        </p>
        {!me?.totpEnabled && me?.twoFactorRequired && (
          <p className="text-sm text-danger">Complete two-factor setup to stay signed in.</p>
        )}
      </div>

      <form onSubmit={onPassword} className={`mt-4 grid gap-3 p-4 ${panelClass}`}>
        <p className={sectionLabel}>Change password</p>
        <PasswordField label="Current password" value={currentPassword} onChange={setCurrentPassword} />
        <PasswordField label="New password" value={newPassword} onChange={setNewPassword} />
        <PasswordField label="Confirm new password" value={confirmPassword} onChange={setConfirmPassword} />
        <button type="submit" disabled={busy} className={btnPrimary}>
          Update password
        </button>
      </form>

      <div className={`mt-4 grid gap-3 p-4 ${panelClass}`}>
        <p className={sectionLabel}>Two-factor authentication</p>
        {me?.totpEnabled ? (
          <p className="text-sm text-mute">2FA is on for your account.</p>
        ) : setup ? (
          <form onSubmit={confirm2fa} className="grid gap-3">
            {setup.qrDataUrl && (
              <img src={setup.qrDataUrl} alt="2FA QR code" className="h-40 w-40 rounded-lg border border-line" />
            )}
            <label className={labelClass}>
              6-digit code
              <input
                className={fieldClass}
                placeholder="000000"
                value={code}
                onChange={(event) => setCode(event.target.value)}
              />
            </label>
            <button type="submit" disabled={busy} className={btnPrimary}>
              Confirm 2FA
            </button>
          </form>
        ) : (
          <button type="button" disabled={busy} onClick={start2fa} className={btnSecondary}>
            Turn on 2FA
          </button>
        )}
      </div>
    </div>
  )
}