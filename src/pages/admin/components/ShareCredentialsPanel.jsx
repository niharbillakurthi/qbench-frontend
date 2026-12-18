import { useToast } from '../../../shared/components/Toast'

export function ShareCredentialsPanel({
  credentials,
  onClose,
  title = 'Share with student',
  onResetPassword,
}) {
  const toast = useToast()
  const alreadyActivated = Boolean(credentials.alreadyActivated)
  const text = [
    title,
    '',
    `Login email (username): ${credentials.username || credentials.email || ''}`,
    credentials.temporaryPassword
      ? `Temporary password: ${credentials.temporaryPassword}`
      : alreadyActivated
        ? 'Temporary password: (account already activated — use existing password)'
        : '',
    `Sign-in URL: ${credentials.loginUrl || ''}`,
    credentials.inviteLink ? `Set-password link (48h): ${credentials.inviteLink}` : '',
    '',
    credentials.message ||
      (credentials.temporaryPassword
        ? 'Valid for 7 days. They must change it at first login.'
        : 'Share the login email only.'),
  ]
    .filter((line) => line !== undefined && line !== '')
    .join('\n')

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      toast('Copied credentials')
    } catch {
      toast('Could not copy', 'err')
    }
  }

  const copyPassword = async () => {
    if (!credentials.temporaryPassword) return
    try {
      await navigator.clipboard.writeText(credentials.temporaryPassword)
      toast('Copied temporary password')
    } catch {
      toast('Could not copy', 'err')
    }
  }

  const download = () => {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `qbitforce-access-${(credentials.email || 'student').replace(/[^a-z0-9._-]/gi, '_')}.txt`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="mt-3 grid gap-2 rounded-lg border border-navy/20 bg-soft/50 p-3">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-wide text-navy">{title}</p>
        <button type="button" className="text-xs font-semibold text-mute" onClick={onClose}>
          Dismiss
        </button>
      </div>
      <p className="text-xs text-mute">
        {credentials.temporaryPassword
          ? 'Valid for 7 days. They must change it at first login. Shown once — only the password hash is stored.'
          : credentials.message ||
            'Account already activated. Access was granted; share the login email only.'}
      </p>
      <dl className="grid gap-1 text-sm">
        <div>
          <dt className="text-mute">Login email</dt>
          <dd className="font-mono font-semibold text-navy">{credentials.username || credentials.email}</dd>
        </div>
        {credentials.temporaryPassword && (
          <div>
            <dt className="text-mute">Temporary password</dt>
            <dd className="flex flex-wrap items-center gap-2">
              <span className="font-mono font-semibold text-navy">{credentials.temporaryPassword}</span>
              <button
                type="button"
                className="rounded border border-line px-2 py-0.5 text-xs font-semibold text-navy"
                onClick={copyPassword}
              >
                Copy
              </button>
            </dd>
          </div>
        )}
        {credentials.loginUrl && (
          <div>
            <dt className="text-mute">Sign-in URL</dt>
            <dd className="break-all text-xs text-navy">{credentials.loginUrl}</dd>
          </div>
        )}
        {credentials.inviteLink && (
          <div>
            <dt className="text-mute">Invite link</dt>
            <dd className="break-all text-xs text-navy">{credentials.inviteLink}</dd>
          </div>
        )}
      </dl>
      {alreadyActivated && credentials.canResetPassword && onResetPassword && (
        <p className="text-xs text-mute">
          Forgotten password?{' '}
          <button
            type="button"
            className="font-semibold text-navy underline"
            onClick={onResetPassword}
          >
            Reset password instead
          </button>
        </p>
      )}
      <div className="mt-1 flex flex-wrap gap-2">
        <button type="button" className="rounded-lg bg-navy px-3 py-1.5 text-xs font-semibold text-white" onClick={copy}>
          Copy all
        </button>
        <button
          type="button"
          className="rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-navy"
          onClick={download}
        >
          Download .txt
        </button>
      </div>
    </div>
  )
}
