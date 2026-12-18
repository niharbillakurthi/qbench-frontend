import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError, getAccessToken } from '../../api/client'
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

const API_BASE = import.meta.env.VITE_API_URL ?? '/api'

const STATUSES = [
  { value: '', label: 'All statuses' },
  { value: 'NEW', label: 'New' },
  { value: 'CONTACTED', label: 'Contacted' },
  { value: 'IN_DISCUSSION', label: 'In discussion' },
  { value: 'ACCESS_GRANTED', label: 'Access granted' },
  { value: 'NOT_PROCEEDING', label: 'Not proceeding' },
  { value: 'ARCHIVED', label: 'Archived' },
]

function linkedAccountsMessage(accounts) {
  if (!accounts) return null
  const parts = []
  if (accounts.student) parts.push('1 student account')
  if (accounts.college) parts.push('1 college')
  if (!parts.length) return null
  return `This enquiry is linked to ${parts.join(' / ')}. Deleting the enquiry keeps those accounts and their access.`
}

const filterField = `${fieldClass} sm:w-auto sm:min-w-[10.5rem]`

function statusLabel(value) {
  return STATUSES.find((item) => item.value === value)?.label ?? value
}

export function EnquiriesPage() {
  const toast = useToast()
  const confirm = useConfirm()
  const client = useQueryClient()
  const [status, setStatus] = useState('')
  const [type, setType] = useState('')
  const [q, setQ] = useState('')
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [note, setNote] = useState('')
  const [grant, setGrant] = useState({ courseId: '', days: '365', note: '' })
  const [collegeLicence, setCollegeLicence] = useState({
    collegeName: '',
    city: '',
    state: '',
    allowedEmailDomains: '',
    courseId: '',
    seatsTotal: '',
    startsAt: '',
    expiresAt: '',
    adminName: '',
    adminEmail: '',
  })
  const [shareCredentials, setShareCredentials] = useState(null)
  const [live, setLive] = useState(false)

  const list = useQuery({
    queryKey: ['admin-enquiries', status, type, search],
    queryFn: () => {
      const params = new URLSearchParams()
      if (status) params.set('status', status)
      if (type) params.set('type', type)
      if (search) params.set('email', search)
      const qs = params.toString()
      return api(`/admin/enquiries${qs ? `?${qs}` : ''}`)
    },
  })

  const detail = useQuery({
    queryKey: ['admin-enquiry', selectedId],
    queryFn: () => api(`/admin/enquiries/${selectedId}`),
    enabled: Boolean(selectedId),
  })

  const courses = useQuery({ queryKey: ['admin-courses-active'], queryFn: () => api('/admin/courses') })

  const refresh = () => {
    client.invalidateQueries({ queryKey: ['admin-enquiries'] })
    if (selectedId) client.invalidateQueries({ queryKey: ['admin-enquiry', selectedId] })
  }

  useEffect(() => {
    const token = getAccessToken()
    if (!token) return undefined
    const controller = new AbortController()
    let buffer = ''
    let closed = false

    const connect = async () => {
      try {
        const response = await fetch(`${API_BASE}/admin/enquiries/stream`, {
          headers: {
            Accept: 'text/event-stream',
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
        })
        if (!response.ok || !response.body) {
          setLive(false)
          return
        }
        setLive(true)
        const reader = response.body.getReader()
        const decoder = new TextDecoder()
        while (!closed) {
          const { done, value } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
          const chunks = buffer.split('\n\n')
          buffer = chunks.pop() ?? ''
          for (const chunk of chunks) {
            if (chunk.includes('event:enquiry') || chunk.includes('event: enquiry')) {
              client.invalidateQueries({ queryKey: ['admin-enquiries'] })
              client.invalidateQueries({ queryKey: ['admin-enquiry'] })
            }
          }
        }
      } catch {
        if (!controller.signal.aborted) setLive(false)
      }
    }

    connect()
    return () => {
      closed = true
      setLive(false)
      controller.abort()
    }
  }, [client])

  const patch = useMutation({
    mutationFn: ({ id, body }) =>
      api(`/admin/enquiries/${id}/status`, { method: 'PUT', body: JSON.stringify(body) }),
    onSuccess: () => {
      toast('Updated')
      refresh()
    },
    onError: (error) => toast(error instanceof ApiError ? error.message : 'Update failed', 'err'),
  })

  const addNote = useMutation({
    mutationFn: ({ id, body }) =>
      api(`/admin/enquiries/${id}/notes`, { method: 'POST', body: JSON.stringify({ body }) }),
    onSuccess: () => {
      setNote('')
      toast('Note added')
      refresh()
    },
    onError: (error) => toast(error.message || 'Could not add note', 'err'),
  })

  const grantAccess = useMutation({
    mutationFn: ({ id, body }) =>
      api(`/admin/enquiries/${id}/grant-access`, { method: 'POST', body: JSON.stringify(body) }),
    onSuccess: (result) => {
      toast('Access granted')
      setShareCredentials({ ...(result?.shareCredentials ?? {}), kind: 'student' })
      refresh()
    },

    onError: (error) => toast(error instanceof ApiError ? error.message : 'Grant failed', 'err'),
  })

  const createCollegeLicence = useMutation({
    mutationFn: ({ id, body }) =>
      api(`/admin/enquiries/${id}/create-college-licence`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    onSuccess: (result) => {
      toast('College licence created')
      setShareCredentials({
        ...(result?.shareCredentials ?? {}),
        kind: 'college-admin',
        collegeId: result?.collegeId,
      })
      refresh()
    },
    onError: (error) =>
      toast(error instanceof ApiError ? error.message : 'Could not create college licence', 'err'),
  })

  const declineAccess = useMutation({
    mutationFn: ({ id, note: declineNote }) =>
      api(`/admin/enquiries/${id}/decline-access`, {
        method: 'POST',
        body: JSON.stringify({ note: declineNote || null }),
      }),
    onSuccess: () => {
      toast('Access declined')
      setShareCredentials(null)
      refresh()
    },
    onError: (error) => toast(error instanceof ApiError ? error.message : 'Decline failed', 'err'),
  })

  const remove = useMutation({
    mutationFn: (id) => api(`/admin/enquiries/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast('Enquiry archived')
      setShareCredentials(null)
      setSelectedId(null)
      setNote('')
      client.invalidateQueries({ queryKey: ['admin-enquiries'] })
    },
    onError: (error) => toast(error instanceof ApiError ? error.message : 'Archive failed', 'err'),
  })

  const restore = useMutation({
    mutationFn: (id) => api(`/admin/enquiries/${id}/restore`, { method: 'POST' }),
    onSuccess: () => {
      toast('Enquiry restored')
      client.invalidateQueries({ queryKey: ['admin-enquiries'] })
      if (selectedId) client.invalidateQueries({ queryKey: ['admin-enquiry', selectedId] })
    },
    onError: (error) => toast(error instanceof ApiError ? error.message : 'Restore failed', 'err'),
  })

  const permanentRemove = useMutation({
    mutationFn: (id) => api(`/admin/enquiries/${id}/permanent`, { method: 'DELETE' }),
    onSuccess: () => {
      toast('Enquiry permanently deleted')
      setShareCredentials(null)
      setSelectedId(null)
      setNote('')
      client.invalidateQueries({ queryKey: ['admin-enquiries'] })
    },
    onError: (error) => toast(error instanceof ApiError ? error.message : 'Delete failed', 'err'),
  })

  const rows = list.data ?? []
  const enquiry = detail.data
  const courseOptions = useMemo(() => courses.data ?? [], [courses.data])

  useEffect(() => {
    if (!enquiry) return
    setGrant((current) => ({
      ...current,
      courseId: enquiry.courseId ? String(enquiry.courseId) : current.courseId || '',
    }))
    if (enquiry.type === 'COLLEGE') {
      const start = new Date()
      const end = new Date()
      end.setDate(end.getDate() + 365)
      const isoDay = (date) => date.toISOString().slice(0, 10)
      setCollegeLicence({
        collegeName: enquiry.organisation || '',
        city: enquiry.city || '',
        state: enquiry.state || '',
        allowedEmailDomains: '',
        courseId: enquiry.courseId ? String(enquiry.courseId) : '',
        seatsTotal: String(enquiry.studentsRequested ?? enquiry.learners ?? ''),
        startsAt: isoDay(start),
        expiresAt: isoDay(end),
        adminName: enquiry.fullName || '',
        adminEmail: enquiry.email || '',
      })
    }
  }, [enquiry?.id, enquiry?.courseId, enquiry?.type])

  const selectRow = (id) => {
    setSelectedId(id)
    setShareCredentials(null)
    setNote('')
  }

  const clearSelection = () => {
    setSelectedId(null)
    setShareCredentials(null)
    setNote('')
  }

  return (
    <div>
      <AdminPageHeader
        title="Enquiries"
        description={live ? 'Live updates on.' : 'Live updates offline — use Refresh.'}
        actions={
          <button type="button" className={btnSecondary} disabled={list.isFetching} onClick={() => refresh()}>
            {list.isFetching ? 'Refreshing…' : 'Refresh'}
          </button>
        }
      />

      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <select className={filterField} value={status} onChange={(event) => setStatus(event.target.value)}>
          {STATUSES.map((item) => (
            <option key={item.label} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
        <select className={filterField} value={type} onChange={(event) => setType(event.target.value)}>
          <option value="">All types</option>
          <option value="INDIVIDUAL">Individual</option>
          <option value="COLLEGE">College</option>
        </select>
        <form
          className="flex w-full gap-2 sm:ml-auto sm:w-auto"
          onSubmit={(event) => {
            event.preventDefault()
            setSearch(q.trim())
          }}
        >
          <input
            className={`${fieldClass} min-w-0 flex-1 sm:w-56`}
            placeholder="Search email…"
            value={q}
            onChange={(event) => setQ(event.target.value)}
          />
          <button type="submit" className={`${btnPrimary} shrink-0`}>
            Search
          </button>
        </form>
      </div>

      <AdminMasterDetail
        selected={selectedId}
        list={
          <div className={panelClass}>
            {list.isLoading && <AdminListSkeleton />}
            {!list.isLoading && !rows.length && <AdminEmpty>No enquiries.</AdminEmpty>}

            {rows.length > 0 && (
              <>
                <ul className="divide-y divide-line lg:hidden">
                  {rows.map((row) => (
                    <li key={row.id}>
                      <button
                        type="button"
                        className="grid w-full gap-1.5 px-4 py-3.5 text-left hover:bg-soft/50"
                        onClick={() => selectRow(row.id)}
                      >
                        <span className="font-semibold text-navy">{row.fullName}</span>
                        <span className="truncate text-sm text-mute">{row.email}</span>
                        {row.phone && <span className="text-sm text-ink">{row.phone}</span>}
                        <span className="flex flex-wrap items-center gap-2 text-xs text-mute">
                          <AdminStatusPill>{statusLabel(row.status)}</AdminStatusPill>
                          <span>
                            {row.type} · {String(row.createdAt).slice(0, 10)}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>

                <div className="hidden overflow-x-auto lg:block">
                  <table className="w-full min-w-[36rem] text-left text-sm">
                    <thead className="border-b border-line bg-soft/50 text-xs uppercase tracking-wide text-mute">
                      <tr>
                        <th className="px-3 py-2.5">Name</th>
                        <th className="px-3 py-2.5">Phone</th>
                        <th className="px-3 py-2.5">Type</th>
                        <th className="px-3 py-2.5">Status</th>
                        <th className="px-3 py-2.5">Created</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr
                          key={row.id}
                          className={`cursor-pointer border-b border-line last:border-0 ${
                            selectedId === row.id ? 'bg-soft/70' : 'hover:bg-soft/40'
                          }`}
                          onClick={() => selectRow(row.id)}
                        >
                          <td className="px-3 py-2.5">
                            <p className="font-medium text-navy">{row.fullName}</p>
                            <p className="text-xs text-mute">{row.email}</p>
                          </td>
                          <td className="px-3 py-2.5 text-mute">{row.phone || '—'}</td>
                          <td className="px-3 py-2.5 text-mute">{row.type}</td>
                          <td className="px-3 py-2.5">
                            <AdminStatusPill>{statusLabel(row.status)}</AdminStatusPill>
                          </td>
                          <td className="px-3 py-2.5 text-mute">{String(row.createdAt).slice(0, 10)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        }
        detail={
          <aside className={`${panelClass} p-4`}>
            {!selectedId && <p className="text-sm text-mute">Select an enquiry.</p>}
            {selectedId && detail.isLoading && <AdminDetailSkeleton />}
            {enquiry && (
              <div className="grid gap-3 text-sm">
                <AdminBackButton onClick={clearSelection} />
                <h2 className="font-display text-xl font-bold text-navy">{enquiry.fullName}</h2>
              <dl className="grid gap-2 rounded-lg bg-soft/50 p-3">
                <div>
                  <dt className="text-xs font-bold uppercase tracking-wide text-mute">Email</dt>
                  <dd>
                    <a className="font-medium text-navy no-underline hover:underline" href={`mailto:${enquiry.email}`}>
                      {enquiry.email}
                    </a>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-bold uppercase tracking-wide text-mute">Phone</dt>
                  <dd>
                    {enquiry.phone ? (
                      <a className="font-medium text-navy no-underline hover:underline" href={`tel:${enquiry.phone}`}>
                        {enquiry.phone}
                      </a>
                    ) : (
                      <span className="text-mute">Not provided</span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-bold uppercase tracking-wide text-mute">About</dt>
                  <dd className="text-mute">
                    {enquiry.type}
                    {enquiry.type === 'COLLEGE' ? (
                      <>
                        {enquiry.designation
                          ? ` · ${enquiry.designation}${
                              enquiry.designation === 'OTHER' && enquiry.designationOther
                                ? ` (${enquiry.designationOther})`
                                : ''
                            }`
                          : ''}
                        {enquiry.organisation ? ` · ${enquiry.organisation}` : ''}
                        {enquiry.city || enquiry.state
                          ? ` · ${[enquiry.city, enquiry.state].filter(Boolean).join(', ')}`
                          : ''}
                        {enquiry.studentsRequested != null
                          ? ` · ${enquiry.studentsRequested} students`
                          : ''}
                      </>
                    ) : (
                      <>
                        {' · '}
                        {enquiry.roleLabel}
                        {enquiry.organisation ? ` · ${enquiry.organisation}` : ''}
                        {enquiry.learners != null ? ` · ${enquiry.learners} learners` : ''}
                      </>
                    )}
                  </dd>
                </div>
              </dl>
              {enquiry.message && <p className="rounded-lg bg-soft/60 p-3">{enquiry.message}</p>}
              <label className={labelClass}>
                Status
                <select
                  className={fieldClass}
                  value={enquiry.status}
                  onChange={(event) => patch.mutate({ id: enquiry.id, body: { status: event.target.value } })}
                >
                  {STATUSES.filter((item) => item.value).map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>
              <div>
                <p className={sectionLabel}>Notes</p>
                <ul className="mt-2 grid gap-2">
                  {(enquiry.notes ?? []).map((item) => (
                    <li key={item.id} className="rounded-xl border border-line p-3">
                      <p>{item.body}</p>
                      <p className="mt-1 text-xs text-mute">
                        {item.authorName} · {String(item.createdAt).slice(0, 16).replace('T', ' ')}
                      </p>
                    </li>
                  ))}
                </ul>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                  <input
                    className={fieldClass}
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    placeholder="Internal note"
                  />
                  <button
                    type="button"
                    className={`${btnSecondary} sm:shrink-0`}
                    onClick={() => note.trim() && addNote.mutate({ id: enquiry.id, body: note.trim() })}
                  >
                    Add
                  </button>
                </div>
              </div>
              {enquiry.type === 'COLLEGE' && (
                <div className="grid gap-2 border-t border-line pt-3">
                  <p className={sectionLabel}>Create college licence</p>
                  <label className={labelClass}>
                    College name
                    <input
                      className={fieldClass}
                      required
                      value={collegeLicence.collegeName}
                      onChange={(event) =>
                        setCollegeLicence({ ...collegeLicence, collegeName: event.target.value })
                      }
                    />
                  </label>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className={labelClass}>
                      City
                      <input
                        className={fieldClass}
                        value={collegeLicence.city}
                        onChange={(event) =>
                          setCollegeLicence({ ...collegeLicence, city: event.target.value })
                        }
                      />
                    </label>
                    <label className={labelClass}>
                      State
                      <input
                        className={fieldClass}
                        value={collegeLicence.state}
                        onChange={(event) =>
                          setCollegeLicence({ ...collegeLicence, state: event.target.value })
                        }
                      />
                    </label>
                  </div>
                  <label className={labelClass}>
                    Allowed email domains{' '}
                    <span className="font-normal text-mute">(optional, comma-separated)</span>
                    <input
                      className={fieldClass}
                      value={collegeLicence.allowedEmailDomains}
                      onChange={(event) =>
                        setCollegeLicence({
                          ...collegeLicence,
                          allowedEmailDomains: event.target.value,
                        })
                      }
                      placeholder="college.edu"
                    />
                  </label>
                  <label className={labelClass}>
                    Course
                    <select
                      className={fieldClass}
                      value={collegeLicence.courseId}
                      onChange={(event) =>
                        setCollegeLicence({ ...collegeLicence, courseId: event.target.value })
                      }
                    >
                      <option value="">Select course…</option>
                      {courseOptions.map((course) => (
                        <option key={course.id} value={String(course.id)}>
                          {course.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className={labelClass}>
                    Seats (1–10,000)
                    <input
                      className={fieldClass}
                      type="number"
                      min={1}
                      max={10000}
                      required
                      value={collegeLicence.seatsTotal}
                      onChange={(event) =>
                        setCollegeLicence({ ...collegeLicence, seatsTotal: event.target.value })
                      }
                    />
                  </label>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className={labelClass}>
                      Licence starts
                      <input
                        className={fieldClass}
                        type="date"
                        required
                        value={collegeLicence.startsAt}
                        onChange={(event) =>
                          setCollegeLicence({ ...collegeLicence, startsAt: event.target.value })
                        }
                      />
                    </label>
                    <label className={labelClass}>
                      Expires
                      <input
                        className={fieldClass}
                        type="date"
                        required
                        value={collegeLicence.expiresAt}
                        onChange={(event) =>
                          setCollegeLicence({ ...collegeLicence, expiresAt: event.target.value })
                        }
                      />
                    </label>
                  </div>
                  <label className={labelClass}>
                    College admin name
                    <input
                      className={fieldClass}
                      required
                      value={collegeLicence.adminName}
                      onChange={(event) =>
                        setCollegeLicence({ ...collegeLicence, adminName: event.target.value })
                      }
                    />
                  </label>
                  <label className={labelClass}>
                    College admin email
                    <input
                      className={fieldClass}
                      type="email"
                      required
                      value={collegeLicence.adminEmail}
                      onChange={(event) =>
                        setCollegeLicence({ ...collegeLicence, adminEmail: event.target.value })
                      }
                    />
                  </label>
                  <button
                    type="button"
                    className={btnPrimary}
                    disabled={
                      !collegeLicence.courseId ||
                      !collegeLicence.collegeName.trim() ||
                      createCollegeLicence.isPending ||
                      enquiry.status === 'NOT_PROCEEDING'
                    }
                    onClick={() => {
                      const seatsTotal = Number(collegeLicence.seatsTotal)
                      const domains = collegeLicence.allowedEmailDomains
                        .split(',')
                        .map((part) => part.trim())
                        .filter(Boolean)
                      createCollegeLicence.mutate({
                        id: enquiry.id,
                        body: {
                          collegeName: collegeLicence.collegeName.trim(),
                          city: collegeLicence.city.trim() || null,
                          state: collegeLicence.state.trim() || null,
                          allowedEmailDomains: domains.length ? domains : null,
                          courseId: Number(collegeLicence.courseId),
                          seatsTotal:
                            Number.isFinite(seatsTotal) && seatsTotal >= 1 && seatsTotal <= 10000
                              ? seatsTotal
                              : null,
                          startsAt: collegeLicence.startsAt || null,
                          expiresAt: collegeLicence.expiresAt || null,
                          adminName: collegeLicence.adminName.trim(),
                          adminEmail: collegeLicence.adminEmail.trim(),
                        },
                      })
                    }}
                  >
                    Create college licence
                  </button>
                </div>
              )}
              <div className="grid gap-2 border-t border-line pt-3">
                <p className={sectionLabel}>Grant access</p>
                <label className={labelClass}>
                  Course
                  <select
                    className={fieldClass}
                    value={grant.courseId}
                    onChange={(event) => setGrant({ ...grant, courseId: event.target.value })}
                  >
                    <option value="">Select course…</option>
                    {courseOptions.map((course) => (
                      <option key={course.id} value={String(course.id)}>
                        {course.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={labelClass}>
                  Access length (days)
                  <input
                    className={fieldClass}
                    type="number"
                    min="1"
                    max="3650"
                    value={grant.days}
                    onChange={(event) => setGrant({ ...grant, days: event.target.value })}
                  />
                </label>
                <label className={labelClass}>
                  Note <span className="font-normal text-mute">(optional)</span>
                  <input
                    className={fieldClass}
                    value={grant.note}
                    maxLength={500}
                    onChange={(event) => setGrant({ ...grant, note: event.target.value })}
                  />
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    className={`${btnPrimary} sm:flex-1`}
                    disabled={!grant.courseId || grantAccess.isPending || enquiry.status === 'NOT_PROCEEDING'}
                    onClick={() => {
                      const days = Number(grant.days)
                      grantAccess.mutate({
                        id: enquiry.id,
                        body: {
                          courseId: Number(grant.courseId),
                          days: Number.isFinite(days) && days > 0 ? days : null,
                          note: grant.note.trim() || null,
                        },
                      })
                    }}
                  >
                    Grant access
                  </button>
                  <button
                    type="button"
                    className={`${btnDanger} sm:flex-1`}
                    disabled={declineAccess.isPending || enquiry.status === 'NOT_PROCEEDING'}
                    onClick={async () => {
                      const ok = await confirm({
                        title: `Decline access for “${enquiry.fullName}”?`,
                        message:
                          'Sets status to Not proceeding and revokes any active course grant for this enquiry. You can still grant access later if needed.',
                        action: 'Decline access',
                        danger: true,
                      })
                      if (ok) {
                        declineAccess.mutate({
                          id: enquiry.id,
                          note: grant.note.trim() || note.trim() || null,
                        })
                      }
                    }}
                  >
                    Decline access
                  </button>
                </div>
                {shareCredentials && (
                  <ShareCredentialsPanel
                    title={shareCredentials.kind === 'college-admin' ? 'Share with college admin' : 'Share with student'}
                    credentials={shareCredentials}
                    onClose={() => setShareCredentials(null)}
                    onResetPassword={
                      shareCredentials.canResetPassword && shareCredentials.userId
                        ? async () => {
                            const ok = await confirm({
                              title: 'Reset password?',
                              message:
                                'This signs the user out everywhere and gives them a new temporary password.',
                              action: 'Reset password',
                            })
                            if (!ok) return
                            try {
                              const path =
                                shareCredentials.kind === 'college-admin' && shareCredentials.collegeId
                                  ? `/admin/colleges/${shareCredentials.collegeId}/admins/${shareCredentials.userId}/reset-temporary-password`
                                  : `/admin/students/${shareCredentials.userId}/reset-temporary-password`
                              const result = await api(path, { method: 'POST', body: '{}' })
                              toast('Password reset')
                              setShareCredentials({
                                ...(result?.shareCredentials ?? {}),
                                kind: shareCredentials.kind,
                                collegeId: shareCredentials.collegeId,
                              })
                            } catch (error) {
                              toast(error instanceof ApiError ? error.message : 'Reset failed', 'err')
                            }
                          }
                        : undefined
                    }
                  />
                )}
              </div>
              {enquiry.archived ? (
                <div className="mt-2 grid gap-2">
                  <button
                    type="button"
                    className={btnSecondary}
                    disabled={restore.isPending}
                    onClick={() => restore.mutate(enquiry.id)}
                  >
                    Restore enquiry
                  </button>
                  <button
                    type="button"
                    className={btnDanger}
                    disabled={permanentRemove.isPending}
                    onClick={async () => {
                      const linked = linkedAccountsMessage(enquiry.linkedAccounts)
                      const ok = await confirm({
                        title: `Permanently delete enquiry from “${enquiry.fullName}”?`,
                        message: linked
                          ? `${linked} Notes are removed. This cannot be undone.`
                          : 'Notes on this enquiry are removed. Accounts are never touched. This cannot be undone.',
                        action: 'Delete permanently',
                        danger: true,
                      })
                      if (ok) permanentRemove.mutate(enquiry.id)
                    }}
                  >
                    Delete permanently
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className={`${btnDanger} mt-2`}
                  disabled={remove.isPending}
                  onClick={async () => {
                    const linked = linkedAccountsMessage(enquiry.linkedAccounts)
                    const ok = await confirm({
                      title: `Delete enquiry from “${enquiry.fullName}”?`,
                      message: linked || 'Archive this enquiry. Accounts and access are never changed.',
                      action: 'Delete enquiry',
                      danger: true,
                    })
                    if (ok) remove.mutate(enquiry.id)
                  }}
                >
                  Delete enquiry
                </button>
              )}
            </div>
          )}
          </aside>
        }
      />
    </div>
  )
}

