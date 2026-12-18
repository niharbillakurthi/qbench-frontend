import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from '../../api/client'
import { useAuth } from '../../shared/auth/AuthContext'
import { useConfirm } from '../../shared/components/Confirm'
import { AdminDetailSkeleton, AdminListSkeleton } from '../../shared/components/Skeleton'
import { useToast } from '../../shared/components/Toast'
import {
  AdminBackButton,
  AdminEmpty,
  AdminMasterDetail,
  AdminPageHeader,
  AdminStatusPill,
} from './components/AdminUi'
import { ShareCredentialsPanel } from './components/ShareCredentialsPanel'
import { btnPrimary, btnSecondary, fieldClass, labelClass, panelClass } from './components/admin.css'

function statusTone(status) {
  if (status === 'Active') return 'ok'
  if (status === 'Invited') return 'warn'
  if (status === 'Disabled') return 'bad'
  return 'neutral'
}

function roleLabel(role) {
  return role === 'SUPER_ADMIN' ? 'Super admin' : 'Admin'
}

export function AdminsPage() {
  const { user } = useAuth()
  const toast = useToast()
  const confirm = useConfirm()
  const client = useQueryClient()
  const [selectedId, setSelectedId] = useState(null)
  const [createForm, setCreateForm] = useState({ email: '', name: '' })
  const [shareCredentials, setShareCredentials] = useState(null)

  const list = useQuery({
    queryKey: ['admin-admins'],
    queryFn: () => api('/admin/admins'),
  })

  const rows = Array.isArray(list.data) ? list.data : (list.data?.admins ?? [])
  const warnSingleSuperAdmin = !Array.isArray(list.data) && list.data?.warnSingleSuperAdmin
  const selected = rows.find((row) => row.id === selectedId) ?? null

  const refresh = () => client.invalidateQueries({ queryKey: ['admin-admins'] })

  const act = useMutation({
    mutationFn: ({ path, method = 'POST', body }) =>
      api(path, { method, body: body !== undefined ? JSON.stringify(body) : undefined }),
    onSuccess: (result, variables) => {
      toast(variables.ok || 'Done')
      if (result?.shareCredentials) setShareCredentials(result.shareCredentials)
      refresh()
    },
    onError: (error) => toast(error instanceof ApiError ? error.message : 'Action failed', 'err'),
  })

  const clearSelection = () => {
    setSelectedId(null)
    setShareCredentials(null)
  }

  return (
    <div>
      <AdminPageHeader
        title="Admins"
        description="Invite content admins. Temporary passwords are shown once."
      />
      {warnSingleSuperAdmin ? (
        <p className="mt-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-navy" role="status">
          Add a second super admin so the team is never locked out.
        </p>
      ) : null}
      <form
        className={`mt-6 grid gap-2 p-4 sm:grid-cols-[1fr_1fr_auto] ${panelClass}`}
        onSubmit={(event) => {
          event.preventDefault()
          act.mutate({
            path: '/admin/admins',
            body: {
              email: createForm.email.trim(),
              name: createForm.name.trim(),
            },
            ok: 'Admin invited',
          })
          setCreateForm({ email: '', name: '' })
        }}
      >
        <label className={labelClass}>
          Name
          <input
            className={fieldClass}
            required
            maxLength={120}
            value={createForm.name}
            onChange={(event) => setCreateForm({ ...createForm, name: event.target.value })}
          />
        </label>
        <label className={labelClass}>
          Email
          <input
            className={fieldClass}
            type="email"
            required
            maxLength={255}
            value={createForm.email}
            onChange={(event) => setCreateForm({ ...createForm, email: event.target.value })}
          />
        </label>
        <button type="submit" disabled={act.isPending} className={`${btnPrimary} self-end`}>
          Add admin
        </button>
      </form>

      {shareCredentials && (
        <div className="mt-4">
          <ShareCredentialsPanel
            title="Share with admin"
            credentials={{
              ...shareCredentials,
              message:
                'Share this securely. The admin must change the password and set up Microsoft Authenticator before opening the admin panel.',
            }}
            onClose={() => setShareCredentials(null)}
          />
        </div>
      )}

      <AdminMasterDetail
        selected={Boolean(selected)}
        list={
          <div className={panelClass}>
            {list.isLoading && <AdminListSkeleton />}
            {list.error && (
              <p role="alert" className="p-4 text-sm text-danger">
                {list.error.message}
              </p>
            )}
            {!list.isLoading && !rows.length && <AdminEmpty>No admin accounts yet.</AdminEmpty>}
            <ul className="divide-y divide-line">
              {rows.map((row) => (
                <li key={row.id}>
                  <button
                    type="button"
                    className={`flex w-full flex-col gap-1 px-4 py-3 text-left hover:bg-soft ${selectedId === row.id ? 'bg-soft' : ''}`}
                    onClick={() => {
                      setSelectedId(row.id)
                      setShareCredentials(null)
                    }}
                  >
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-navy">{row.name}</span>
                      <AdminStatusPill tone={statusTone(row.status)}>{row.status}</AdminStatusPill>
                    </span>
                    <span className="text-sm text-mute">{row.email}</span>
                    <span className="text-xs text-mute">
                      {roleLabel(row.role)} · 2FA {row.twoFactor}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        }
        detail={
          <div className={`p-4 sm:p-5 ${panelClass}`}>
            {!selected && <AdminEmpty>Select an admin to manage their account.</AdminEmpty>}
            {selected && (
              <>
                <AdminBackButton onClick={clearSelection} />
                <h2 className="font-display text-xl font-bold text-navy">{selected.name}</h2>
                <p className="text-sm text-mute">{selected.email}</p>
                <dl className="mt-4 grid gap-2 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-mute">Role</dt>
                    <dd className="font-semibold text-navy">{roleLabel(selected.role)}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-mute">Status</dt>
                    <dd>
                      <AdminStatusPill tone={statusTone(selected.status)}>{selected.status}</AdminStatusPill>
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-mute">2FA</dt>
                    <dd className="font-semibold text-navy">{selected.twoFactor}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-mute">Last login</dt>
                    <dd className="text-navy">
                      {selected.lastLoginAt ? String(selected.lastLoginAt).slice(0, 16).replace('T', ' ') : '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-mute">Created</dt>
                    <dd className="text-navy">
                      {selected.createdAt ? String(selected.createdAt).slice(0, 10) : '—'}
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 flex flex-wrap gap-2">
                  {selected.id !== user?.id && selected.role !== 'SUPER_ADMIN' && (
                    <button
                      type="button"
                      className={btnSecondary}
                      disabled={act.isPending}
                      onClick={() =>
                        act.mutate({
                          path: `/admin/admins/${selected.id}/disabled`,
                          method: 'PUT',
                          body: { disabled: !selected.disabled },
                          ok: selected.disabled ? 'Admin enabled' : 'Admin disabled',
                        })
                      }
                    >
                      {selected.disabled ? 'Enable' : 'Disable'}
                    </button>
                  )}
                  <button
                    type="button"
                    className={btnSecondary}
                    disabled={act.isPending}
                    onClick={async () => {
                      if (
                        !(await confirm({
                          title: 'Reset password?',
                          message:
                            'This signs the user out everywhere and gives them a new temporary password.',
                          action: 'Reset password',
                        }))
                      ) {
                        return
                      }
                      act.mutate({
                        path: `/admin/admins/${selected.id}/reset-temporary-password`,
                        ok: 'Password reset',
                      })
                    }}
                  >
                    Reset password
                  </button>
                  <button
                    type="button"
                    className={btnSecondary}
                    disabled={act.isPending}
                    onClick={async () => {
                      if (
                        !(await confirm({
                          title: 'Reset 2FA?',
                          body: 'They must set up Microsoft Authenticator again before using the admin panel.',
                        }))
                      ) {
                        return
                      }
                      act.mutate({
                        path: `/admin/admins/${selected.id}/reset-2fa`,
                        ok: '2FA reset',
                      })
                    }}
                  >
                    Reset 2FA
                  </button>
                  <button
                    type="button"
                    className={btnSecondary}
                    disabled={act.isPending}
                    onClick={() =>
                      act.mutate({
                        path: `/admin/admins/${selected.id}/revoke-sessions`,
                        ok: 'Sessions signed out',
                      })
                    }
                  >
                    Sign out all sessions
                  </button>
                </div>
              </>
            )}
            {selectedId && !selected && list.isLoading && <AdminDetailSkeleton />}
          </div>
        }
      />
    </div>
  )
}
