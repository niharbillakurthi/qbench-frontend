import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from '../../api/client'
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
import { btnDanger, btnPrimary, btnSecondary, fieldClass, labelClass, panelClass, sectionLabel } from './components/admin.css'

function licenceTone(licence) {
  if (!licence) return 'neutral'
  if (licence.status === 'SUSPENDED') return 'bad'
  if (licence.expired) return 'warn'
  if (licence.status === 'ACTIVE') return 'ok'
  return 'neutral'
}

function seatBar(used, total) {
  const pct = Math.min(100, (100 * (used ?? 0)) / Math.max(1, total ?? 1))
  return (
    <div className="mt-1 h-1.5 w-full max-w-[8rem] overflow-hidden rounded-full bg-soft">
      <div className="h-full rounded-full bg-navy" style={{ width: `${pct}%` }} />
    </div>
  )
}

function pickLicence(row) {
  return row.licence ?? row.activeLicence ?? row
}

export function CollegesPage() {
  const toast = useToast()
  const confirm = useConfirm()
  const client = useQueryClient()
  const [searchParams] = useSearchParams()
  const [selectedId, setSelectedId] = useState(
    searchParams.get('collegeId') ? Number(searchParams.get('collegeId')) : null,
  )
  const [seatsForm, setSeatsForm] = useState({ seatsTotal: '', reason: '' })
  const [expiryForm, setExpiryForm] = useState({ expiresAt: '' })
  const [adminForm, setAdminForm] = useState({ name: '', email: '' })
  const [shareCredentials, setShareCredentials] = useState(null)

  const list = useQuery({
    queryKey: ['admin-colleges'],
    queryFn: () => api('/admin/colleges'),
  })

  const deleted = useQuery({
    queryKey: ['admin-colleges-deleted'],
    queryFn: () => api('/admin/colleges/deleted'),
  })

  const detail = useQuery({
    queryKey: ['admin-college', selectedId],
    queryFn: () => api(`/admin/colleges/${selectedId}`),
    enabled: Boolean(selectedId),
  })

  const rows = list.data ?? []
  const deletedRows = deleted.data ?? []
  const college = detail.data

  const refresh = () => {
    client.invalidateQueries({ queryKey: ['admin-colleges'] })
    client.invalidateQueries({ queryKey: ['admin-colleges-deleted'] })
    if (selectedId) client.invalidateQueries({ queryKey: ['admin-college', selectedId] })
  }

  const act = useMutation({
    mutationFn: ({ path, method = 'POST', body }) =>
      api(path, { method, body: body !== undefined ? JSON.stringify(body) : undefined }),
    onSuccess: (result, variables) => {
      toast(variables.ok || 'Done')
      if (variables.clearSelection) {
        setSelectedId(null)
        setShareCredentials(null)
        client.invalidateQueries({ queryKey: ['admin-colleges'] })
        return
      }
      if (result?.shareCredentials) setShareCredentials(result.shareCredentials)
      refresh()
    },
    onError: (error) => toast(error instanceof ApiError ? error.message : 'Action failed', 'err'),
  })

  useEffect(() => {
    const licence = college?.licence ?? college?.licences?.[0]
    if (!licence) return
    setSeatsForm({
      seatsTotal: String(licence.seatsTotal ?? ''),
      reason: '',
    })
    setExpiryForm({
      expiresAt: licence.expiresAt ? String(licence.expiresAt).slice(0, 10) : '',
    })
  }, [college?.id, college?.licence?.id, college?.licences])

  const clearSelection = () => {
    setSelectedId(null)
    setShareCredentials(null)
  }

  const licence = college?.licence ?? college?.licences?.[0]
  const licenceId = licence?.id

  return (
    <div>
      <AdminPageHeader
        title="Colleges"
        description="College licences, seat limits, and seat increase requests."
      />

      <AdminMasterDetail
        selected={selectedId}
        list={
          <div className={`${panelClass} mt-6`}>
            {list.isLoading && <AdminListSkeleton />}
            {!list.isLoading && !rows.length && <AdminEmpty>No college licences yet.</AdminEmpty>}
            {rows.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[40rem] text-left text-sm">
                  <thead className="border-b border-line bg-soft/50 text-xs uppercase tracking-wide text-mute">
                    <tr>
                      <th className="px-3 py-2.5">College</th>
                      <th className="px-3 py-2.5">Course</th>
                      <th className="px-3 py-2.5">Seats</th>
                      <th className="px-3 py-2.5">Expires</th>
                      <th className="px-3 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => {
                      const lic = pickLicence(row)
                      const id = row.id ?? row.collegeId
                      return (
                        <tr
                          key={id}
                          className={`cursor-pointer border-b border-line last:border-0 ${selectedId === id ? 'bg-soft/70' : 'hover:bg-soft/40'}`}
                          onClick={() => {
                            setSelectedId(id)
                            setShareCredentials(null)
                          }}
                        >
                          <td className="px-3 py-2.5">
                            <button
                              type="button"
                              className="text-left font-medium text-navy underline-offset-2 hover:underline"
                              onClick={(event) => {
                                event.stopPropagation()
                                setSelectedId(id)
                                setShareCredentials(null)
                              }}
                            >
                              {row.name ?? row.collegeName}
                            </button>
                            {(row.city || row.state) && (
                              <p className="text-xs text-mute">
                                {[row.city, row.state].filter(Boolean).join(', ')}
                              </p>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-mute">{lic?.courseTitle ?? row.courseTitle ?? '—'}</td>
                          <td className="px-3 py-2.5">
                            <span className="text-mute">
                              {lic?.seatsUsed ?? row.seatsUsed ?? 0} / {lic?.seatsTotal ?? row.seatsTotal ?? '—'}
                            </span>
                            {seatBar(lic?.seatsUsed ?? row.seatsUsed, lic?.seatsTotal ?? row.seatsTotal)}
                          </td>
                          <td className="px-3 py-2.5 text-mute">
                            {(lic?.expiresAt ?? row.expiresAt)
                              ? String(lic?.expiresAt ?? row.expiresAt).slice(0, 10)
                              : '—'}
                          </td>
                          <td className="px-3 py-2.5">
                            <AdminStatusPill tone={licenceTone(lic)}>
                              {lic?.expired ? 'Expired' : lic?.status ?? row.status ?? '—'}
                            </AdminStatusPill>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        }
        detail={
          <aside className={`${panelClass} mt-6 p-4`}>
            {!selectedId && <p className="text-sm text-mute">Select a college.</p>}
            {selectedId && detail.isLoading && <AdminDetailSkeleton />}
            {college && (
              <div className="grid gap-4 text-sm">
                <AdminBackButton onClick={clearSelection} />
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-xl font-bold text-navy">{college.name ?? college.collegeName}</h2>
                    <p className="text-mute">
                      {[college.city, college.state].filter(Boolean).join(', ') || '—'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {college.status !== 'SUSPENDED' ? (
                      <button
                        type="button"
                        className={btnSecondary}
                        disabled={act.isPending}
                        onClick={() =>
                          act.mutate({
                            path: `/admin/colleges/${selectedId}/status`,
                            method: 'PUT',
                            body: { status: 'SUSPENDED' },
                            ok: 'College suspended',
                          })
                        }
                      >
                        Suspend college
                      </button>
                    ) : (
                      <button
                        type="button"
                        className={btnSecondary}
                        disabled={act.isPending}
                        onClick={() =>
                          act.mutate({
                            path: `/admin/colleges/${selectedId}/status`,
                            method: 'PUT',
                            body: { status: 'ACTIVE' },
                            ok: 'College reactivated',
                          })
                        }
                      >
                        Reactivate college
                      </button>
                    )}
                    <button
                      type="button"
                      className={btnDanger}
                      disabled={college.status !== 'SUSPENDED' || act.isPending}
                      title={college.status !== 'SUSPENDED' ? 'Suspend the college first' : undefined}
                      onClick={async () => {
                        if (college.status !== 'SUSPENDED') return
                        const name = college.name ?? college.collegeName
                        const ok = await confirm({
                          title: `Delete “${name}”?`,
                          message:
                            (college.deleteImpact ||
                              'This removes access for students and college admins.') +
                            ' Data is kept for 30 days under Recently deleted.',
                          action: 'Delete college',
                          danger: true,
                          confirmPhrase: name,
                        })
                        if (!ok) return
                        act.mutate({
                          path: `/admin/colleges/${selectedId}`,
                          method: 'DELETE',
                          body: { confirmName: name },
                          ok: 'College soft-deleted',
                          clearSelection: true,
                        })
                      }}
                    >
                      Delete college
                    </button>
                  </div>
                </div>
                {college.status !== 'SUSPENDED' ? (
                  <p className="text-xs text-mute">Suspend the college first before deleting.</p>
                ) : null}

                {licence && (
                  <dl className="grid gap-2 rounded-lg bg-soft/50 p-3">
                    <dt className="text-xs font-bold uppercase text-mute">Course</dt>
                    <dd className="font-semibold text-navy">{licence.courseTitle}</dd>
                    <dt className="text-xs font-bold uppercase text-mute">Seats</dt>
                    <dd>
                      {licence.seatsUsed} used · {licence.seatsLeft ?? licence.seatsTotal - licence.seatsUsed}{' '}
                      left · {licence.seatsTotal} total
                    </dd>
                    <dt className="text-xs font-bold uppercase text-mute">Expiry</dt>
                    <dd>{licence.expiresAt ? String(licence.expiresAt).slice(0, 10) : '—'}</dd>
                    <dt className="text-xs font-bold uppercase text-mute">Status</dt>
                    <dd>
                      <AdminStatusPill tone={licenceTone(licence)}>
                        {licence.expired ? 'Expired' : licence.status}
                      </AdminStatusPill>
                    </dd>
                  </dl>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  <p className="text-mute">
                    Students:{' '}
                    <span className="font-semibold text-navy">
                      {college.studentsCount ?? college.studentCount ?? '—'}
                    </span>
                  </p>
                  <Link
                    to={`/admin/users?collegeId=${selectedId}&kind=college`}
                    className={`${btnSecondary} no-underline`}
                  >
                    View students list
                  </Link>
                </div>

                {(college.admins ?? []).length > 0 && (
                  <div>
                    <p className={sectionLabel}>College admins</p>
                    <ul className="mt-2 grid gap-2">
                      {college.admins.map((admin) => (
                        <li
                          key={admin.id ?? admin.email}
                          className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-line px-3 py-2"
                        >
                          <div>
                            <p className="font-medium text-navy">{admin.name}</p>
                            <p className="text-xs text-mute">{admin.email}</p>
                          </div>
                          {admin.id && (
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                className={btnSecondary}
                                disabled={act.isPending}
                                onClick={async () => {
                                  const ok = await confirm({
                                    title: 'Reset password?',
                                    message:
                                      'This signs the user out everywhere and gives them a new temporary password.',
                                    action: 'Reset password',
                                  })
                                  if (!ok) return
                                  act.mutate({
                                    path: `/admin/colleges/${selectedId}/admins/${admin.id}/reset-temporary-password`,
                                    ok: 'Password reset',
                                  })
                                }}
                              >
                                Reset password
                              </button>
                              <button
                                type="button"
                                className={btnDanger}
                                onClick={async () => {
                                  const ok = await confirm({
                                    title: `Delete college admin “${admin.name}”?`,
                                    message:
                                      'Removes their login and sessions. They will not be able to sign in. You can add them again later.',
                                    action: 'Delete admin',
                                    danger: true,
                                  })
                                  if (!ok) return
                                  act.mutate({
                                    path: `/admin/colleges/${selectedId}/admins/${admin.id}`,
                                    method: 'DELETE',
                                    ok: 'College admin deleted',
                                  })
                                }}
                              >
                                Delete
                              </button>
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {licenceId && (
                  <>
                    <form
                      className="grid gap-2 border-t border-line pt-3"
                      onSubmit={(event) => {
                        event.preventDefault()
                        const seatsTotal = Number(seatsForm.seatsTotal)
                        act.mutate({
                          path: `/admin/licences/${licenceId}/seats`,
                          method: 'PUT',
                          body: {
                            seatsTotal,
                            reason: seatsForm.reason.trim() || null,
                          },
                          ok: 'Seats updated',
                        })
                      }}
                    >
                      <p className={sectionLabel}>Change seat limit</p>
                      <label className={labelClass}>
                        Total seats
                        <input
                          className={fieldClass}
                          type="number"
                          min={1}
                          max={100000}
                          required
                          value={seatsForm.seatsTotal}
                          onChange={(event) => setSeatsForm({ ...seatsForm, seatsTotal: event.target.value })}
                        />
                      </label>
                      <label className={labelClass}>
                        Reason
                        <input
                          className={fieldClass}
                          required
                          value={seatsForm.reason}
                          onChange={(event) => setSeatsForm({ ...seatsForm, reason: event.target.value })}
                        />
                      </label>
                      <button type="submit" className={btnPrimary} disabled={act.isPending}>
                        Save seats
                      </button>
                    </form>

                    <form
                      className="grid gap-2"
                      onSubmit={(event) => {
                        event.preventDefault()
                        act.mutate({
                          path: `/admin/licences/${licenceId}/expiry`,
                          method: 'PUT',
                          body: { expiresAt: expiryForm.expiresAt },
                          ok: 'Expiry updated',
                        })
                      }}
                    >
                      <p className={sectionLabel}>Extend expiry</p>
                      <label className={labelClass}>
                        Expires on
                        <input
                          className={fieldClass}
                          type="date"
                          required
                          value={expiryForm.expiresAt}
                          onChange={(event) => setExpiryForm({ expiresAt: event.target.value })}
                        />
                      </label>
                      <button type="submit" className={btnSecondary} disabled={act.isPending}>
                        Update expiry
                      </button>
                    </form>

                    <div className="flex flex-wrap gap-2">
                      {licence.status === 'ACTIVE' ? (
                        <button
                          type="button"
                          className={btnDanger}
                          onClick={async () => {
                            const ok = await confirm({
                              title: 'Suspend this licence?',
                              message: 'College students lose access until reactivated.',
                              action: 'Suspend',
                              danger: true,
                            })
                            if (ok) {
                              act.mutate({
                                path: `/admin/licences/${licenceId}/status`,
                                method: 'PUT',
                                body: { status: 'SUSPENDED' },
                                ok: 'Licence suspended',
                              })
                            }
                          }}
                        >
                          Suspend licence
                        </button>
                      ) : (
                        <button
                          type="button"
                          className={btnPrimary}
                          onClick={() =>
                            act.mutate({
                              path: `/admin/licences/${licenceId}/status`,
                              method: 'PUT',
                              body: { status: 'ACTIVE' },
                              ok: 'Licence reactivated',
                            })
                          }
                        >
                          Reactivate licence
                        </button>
                      )}
                    </div>
                  </>
                )}

                <form
                  className="grid gap-2 border-t border-line pt-3"
                  onSubmit={(event) => {
                    event.preventDefault()
                    act.mutate({
                      path: `/admin/colleges/${selectedId}/admins`,
                      body: {
                        name: adminForm.name.trim(),
                        email: adminForm.email.trim(),
                      },
                      ok: 'College admin added',
                    })
                    setAdminForm({ name: '', email: '' })
                  }}
                >
                  <p className={sectionLabel}>Add college admin</p>
                  <label className={labelClass}>
                    Name
                    <input
                      className={fieldClass}
                      required
                      value={adminForm.name}
                      onChange={(event) => setAdminForm({ ...adminForm, name: event.target.value })}
                    />
                  </label>
                  <label className={labelClass}>
                    Email
                    <input
                      className={fieldClass}
                      type="email"
                      required
                      value={adminForm.email}
                      onChange={(event) => setAdminForm({ ...adminForm, email: event.target.value })}
                    />
                  </label>
                  <button type="submit" className={btnPrimary} disabled={act.isPending}>
                    Add admin
                  </button>
                </form>
                {shareCredentials && (
                  <ShareCredentialsPanel
                    title="Share with college admin"
                    credentials={shareCredentials}
                    onClose={() => setShareCredentials(null)}
                  />
                )}

                {(college.seatHistory ?? college.seatChanges ?? []).length > 0 && (
                  <div>
                    <p className={sectionLabel}>Seat history</p>
                    <ul className="mt-2 grid max-h-40 gap-2 overflow-y-auto">
                      {(college.seatHistory ?? college.seatChanges).map((row) => (
                        <li key={row.id ?? `${row.createdAt}-${row.seatsTotal}`} className="rounded-lg border border-line px-3 py-2 text-xs">
                          <p>
                            {row.seatsBefore != null ? `${row.seatsBefore} → ` : ''}
                            {row.seatsTotal ?? row.seatsAfter} seats
                          </p>
                          <p className="text-mute">{row.reason}</p>
                          <p className="text-mute">{row.createdAt ? String(row.createdAt).slice(0, 16).replace('T', ' ') : ''}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {(college.seatRequests ?? []).length > 0 && (
                  <div>
                    <p className={sectionLabel}>Seat requests</p>
                    <ul className="mt-2 grid gap-2">
                      {college.seatRequests.map((request) => (
                        <li key={request.id} className="rounded-xl border border-line p-3">
                          <p className="font-medium text-navy">
                            +{request.extraSeats ?? request.requestedSeats} seats · {request.status}
                          </p>
                          {request.message && <p className="mt-1 text-mute">{request.message}</p>}
                          <p className="mt-1 text-xs text-mute">
                            {request.createdAt ? String(request.createdAt).slice(0, 16).replace('T', ' ') : ''}
                          </p>
                          {request.status === 'PENDING' && (
                            <div className="mt-2 flex flex-wrap gap-2">
                              <button
                                type="button"
                                className={btnPrimary}
                                onClick={() =>
                                  act.mutate({
                                    path: `/admin/seat-requests/${request.id}/approve`,
                                    body: {},
                                    ok: 'Request approved',
                                  })
                                }
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                className={btnDanger}
                                onClick={() =>
                                  act.mutate({
                                    path: `/admin/seat-requests/${request.id}/reject`,
                                    body: {},
                                    ok: 'Request rejected',
                                  })
                                }
                              >
                                Reject
                              </button>
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </aside>
        }
      />

      <section className={`mt-8 p-4 ${panelClass}`}>
        <h2 className="font-display text-lg font-bold text-navy">Recently deleted</h2>
        <p className="mt-1 text-sm text-mute">Restore within 30 days. Permanent delete after 30 days.</p>
        {deletedRows.length === 0 ? (
          <p className="mt-3 text-sm text-mute">No soft-deleted colleges.</p>
        ) : (
          <ul className="mt-3 grid gap-2">
            {deletedRows.map((row) => (
              <li
                key={row.collegeId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-3 py-2 text-sm"
              >
                <div>
                  <p className="font-semibold text-navy">{row.collegeName}</p>
                  <p className="text-xs text-mute">
                    Deleted {row.deletedAt ? String(row.deletedAt).slice(0, 10) : '—'} ·{' '}
                    {row.studentCount ?? 0} students · {row.adminCount ?? 0} admins
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {row.restorable ? (
                    <button
                      type="button"
                      className={btnSecondary}
                      disabled={act.isPending}
                      onClick={() =>
                        act.mutate({
                          path: `/admin/colleges/${row.collegeId}/restore`,
                          method: 'POST',
                          ok: 'College restored (licences suspended; re-enable admins)',
                        })
                      }
                    >
                      Restore
                    </button>
                  ) : null}
                  {row.permanentAllowed ? (
                    <button
                      type="button"
                      className={btnDanger}
                      disabled={act.isPending}
                      onClick={async () => {
                        const ok = await confirm({
                          title: `Permanently delete “${row.collegeName}”?`,
                          message:
                            'Students are anonymised. This cannot be undone.',
                          action: 'Delete permanently',
                          danger: true,
                          confirmPhrase: row.collegeName,
                        })
                        if (!ok) return
                        act.mutate({
                          path: `/admin/colleges/${row.collegeId}/permanent`,
                          method: 'DELETE',
                          body: { confirmName: row.collegeName },
                          ok: 'College permanently deleted',
                        })
                      }}
                    >
                      Delete permanently
                    </button>
                  ) : (
                    <span className="text-xs text-mute">Permanent delete after 30 days</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}