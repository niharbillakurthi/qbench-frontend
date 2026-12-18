import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from '../../api/client'
import { useConfirm } from '../../shared/components/Confirm'
import { AdminDetailSkeleton, AdminListSkeleton } from '../../shared/components/Skeleton'
import { useToast } from '../../shared/components/Toast'
import { reasonLabel } from '../../data/feedbackReasons'
import {
  AdminBackButton,
  AdminEmpty,
  AdminMasterDetail,
  AdminPageHeader,
  AdminStatusPill,
} from './components/AdminUi'
import { ShareCredentialsPanel } from './components/ShareCredentialsPanel'
import { btnDanger, btnPrimary, btnSecondary, fieldClass, labelClass, panelClass, sectionLabel } from './components/admin.css'

function studentStatus(row) {
  if (row.disabledAt || row.disabled) return { label: 'Disabled', tone: 'bad' }
  if (row.activatedAt) return { label: 'Active', tone: 'ok' }
  return { label: 'Invited', tone: 'warn' }
}

function uniqueColleges(rows) {
  const byId = new Map()
  for (const row of rows) {
    const id = row.collegeId ?? row.id
    if (!id) continue
    const existing = byId.get(id)
    if (!existing) {
      byId.set(id, {
        id,
        name: row.collegeName ?? row.name,
        city: row.city,
        state: row.state,
        studentCount: row.studentCount ?? row.seatsUsed ?? 0,
        status: row.collegeStatus ?? row.status,
      })
    }
  }
  return [...byId.values()].sort((a, b) => String(a.name).localeCompare(String(b.name)))
}

export function StudentsPage() {
  const toast = useToast()
  const confirm = useConfirm()
  const client = useQueryClient()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('')
  const [kind, setKind] = useState(params.get('kind') || 'all')
  const [selectedId, setSelectedId] = useState(null)
  const [selectedCollegeId, setSelectedCollegeId] = useState(
    params.get('collegeId') ? Number(params.get('collegeId')) : null,
  )
  const [courseId, setCourseId] = useState('')
  const [tab, setTab] = useState('details')
  const [progressCourseId, setProgressCourseId] = useState('')
  const [unlockModuleId, setUnlockModuleId] = useState('')
  const [unlockReason, setUnlockReason] = useState('')
  const [createForm, setCreateForm] = useState({ email: '', name: '', temporaryPassword: '' })
  const [shareCredentials, setShareCredentials] = useState(null)
  const [progressPrompt, setProgressPrompt] = useState(null)
  const [movePrompt, setMovePrompt] = useState(null)
  const [permanentEmail, setPermanentEmail] = useState('')

  useEffect(() => {
    const fromUrl = params.get('collegeId')
    if (fromUrl) {
      setSelectedCollegeId(Number(fromUrl))
      setSelectedId(null)
      setKind('college')
    }
  }, [params])

  const list = useQuery({
    queryKey: ['admin-students', search, filter],
    queryFn: () => {
      const query = new URLSearchParams()
      if (search) query.set('q', search)
      if (filter === 'disabled') query.set('disabled', 'true')
      const qs = query.toString()
      return api(`/admin/students${qs ? `?${qs}` : ''}`)
    },
  })

  const colleges = useQuery({
    queryKey: ['admin-colleges'],
    queryFn: () => api('/admin/colleges'),
  })

  const collegeDetail = useQuery({
    queryKey: ['admin-college', selectedCollegeId],
    queryFn: () => api(`/admin/colleges/${selectedCollegeId}`),
    enabled: Boolean(selectedCollegeId) && !selectedId,
  })

  const detail = useQuery({
    queryKey: ['admin-student', selectedId],
    queryFn: () => api(`/admin/students/${selectedId}`),
    enabled: Boolean(selectedId),
  })

  const quizHistory = useQuery({
    queryKey: ['admin-student-quiz', selectedId],
    queryFn: () => api(`/admin/students/${selectedId}/quiz-history`),
    enabled: Boolean(selectedId),
  })

  const courses = useQuery({ queryKey: ['admin-courses-active'], queryFn: () => api('/admin/courses') })

  const progressReport = useQuery({
    queryKey: ['admin-student-progress', selectedId, progressCourseId],
    queryFn: () => api(`/admin/reports/students/${selectedId}/courses/${progressCourseId}`),
    enabled: Boolean(selectedId && progressCourseId && tab === 'progress'),
  })

  const progressTree = useQuery({
    queryKey: ['admin-course-tree', progressCourseId, 'progress'],
    queryFn: () => api(`/admin/courses/${progressCourseId}/modules/tree`),
    enabled: Boolean(progressCourseId && tab === 'progress'),
  })

  const refresh = () => {
    client.invalidateQueries({ queryKey: ['admin-students'] })
    if (selectedId) client.invalidateQueries({ queryKey: ['admin-student', selectedId] })
  }

  const act = useMutation({
    mutationFn: ({ path, method = 'POST', body }) =>
      api(path, { method, body: body !== undefined ? JSON.stringify(body) : undefined }),
    onSuccess: (result, variables) => {
      if (result?.needsProgressChoice) {
        setProgressPrompt({
          form: variables.body,
          message: result.message || 'This person had an account before. Keep their previous progress?',
        })
        return
      }
      toast(variables.ok || 'Done')
      if (variables.clearSelection) {
        setSelectedId(null)
        setShareCredentials(null)
        client.invalidateQueries({ queryKey: ['admin-students'] })
        return
      }
      if (result?.shareCredentials) setShareCredentials(result.shareCredentials)
      refresh()
    },
    onError: (error) => {
      if (error instanceof ApiError && error.reason === 'EMAIL_IN_USE' && error.details?.canMove) {
        setMovePrompt({
          message: error.message,
          userId: error.details.userId,
          form: createForm,
        })
        return
      }
      toast(error instanceof ApiError ? error.message : 'Action failed', 'err')
    },
  })

  const studentRows = list.data ?? []
  const collegeRows = useMemo(() => {
    const fromApi = uniqueColleges(colleges.data ?? [])
    const counts = new Map()
    for (const student of studentRows) {
      if (!student.collegeId) continue
      counts.set(student.collegeId, (counts.get(student.collegeId) || 0) + 1)
    }
    return fromApi.map((row) => ({
      ...row,
      studentCount: counts.get(row.id) ?? Number(row.studentCount) ?? 0,
    }))
  }, [colleges.data, studentRows])

  const individualRows = useMemo(
    () => studentRows.filter((row) => !row.collegeId),
    [studentRows],
  )

  const collegeStudentRows = useMemo(
    () =>
      selectedCollegeId
        ? studentRows.filter((row) => Number(row.collegeId) === Number(selectedCollegeId))
        : [],
    [studentRows, selectedCollegeId],
  )

  const student = detail.data
  const college = collegeDetail.data

  const clearSelection = () => {
    setSelectedId(null)
    setSelectedCollegeId(null)
    setShareCredentials(null)
    if (params.get('collegeId')) {
      const next = new URLSearchParams(params)
      next.delete('collegeId')
      setParams(next, { replace: true })
    }
  }

  const selectCollege = (id) => {
    setSelectedCollegeId(id)
    setSelectedId(null)
    setShareCredentials(null)
    const next = new URLSearchParams(params)
    next.set('collegeId', String(id))
    next.set('kind', 'college')
    setParams(next, { replace: true })
  }

  const selectStudent = (id) => {
    setSelectedId(id)
    setShareCredentials(null)
  }

  return (
    <div>
      <AdminPageHeader
        title="Users"
        description="Individual learners and colleges. Open a college to see its student list."
      />
      <form
        className={`mt-6 grid gap-2 p-4 sm:grid-cols-[1fr_1fr_1fr_auto] ${panelClass}`}
        onSubmit={(event) => {
          event.preventDefault()
          act.mutate({
            path: '/admin/students',
            body: {
              email: createForm.email.trim(),
              name: createForm.name.trim(),
              temporaryPassword: createForm.temporaryPassword.trim() || null,
            },
            ok: 'User created',
          })
          setCreateForm({ email: '', name: '', temporaryPassword: '' })
        }}
      >
        <input
          className={fieldClass}
          required
          placeholder="Email"
          type="email"
          value={createForm.email}
          onChange={(event) => setCreateForm({ ...createForm, email: event.target.value })}
        />
        <input
          className={fieldClass}
          required
          placeholder="Full name"
          value={createForm.name}
          onChange={(event) => setCreateForm({ ...createForm, name: event.target.value })}
        />
        <input
          className={fieldClass}
          placeholder="Temp password (optional)"
          value={createForm.temporaryPassword}
          onChange={(event) => setCreateForm({ ...createForm, temporaryPassword: event.target.value })}
        />
        <button type="submit" className={btnPrimary}>
          Create individual user
        </button>
      </form>
      {progressPrompt && (
        <div className={`mt-4 grid gap-3 p-4 ${panelClass}`}>
          <p className="text-sm text-navy">{progressPrompt.message}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={btnPrimary}
              onClick={() => {
                const body = { ...progressPrompt.form, keepProgress: true }
                setProgressPrompt(null)
                act.mutate({ path: '/admin/students', body, ok: 'Student restored' })
              }}
            >
              Keep
            </button>
            <button
              type="button"
              className={btnSecondary}
              onClick={() => {
                const body = { ...progressPrompt.form, keepProgress: false }
                setProgressPrompt(null)
                act.mutate({ path: '/admin/students', body, ok: 'Student restored' })
              }}
            >
              Start fresh
            </button>
            <button type="button" className={btnSecondary} onClick={() => setProgressPrompt(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {movePrompt && (
        <div className={`mt-4 grid gap-3 p-4 ${panelClass}`}>
          <p className="text-sm text-navy">{movePrompt.message}</p>
          <p className="text-xs text-mute">Enter a licence ID to move this student to that college.</p>
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              const licenceId = Number(new FormData(event.currentTarget).get('licenceId'))
              if (!licenceId) return
              setMovePrompt(null)
              act.mutate({
                path: `/admin/students/${movePrompt.userId}/move-college`,
                body: { licenceId },
                ok: 'Student moved',
              })
            }}
          >
            <input className={fieldClass} name="licenceId" required placeholder="Licence ID" />
            <button type="submit" className={btnPrimary}>
              Move to this college
            </button>
            <button type="button" className={btnSecondary} onClick={() => setMovePrompt(null)}>
              Cancel
            </button>
          </form>
        </div>
      )}
      {shareCredentials && !selectedId && (
        <ShareCredentialsPanel credentials={shareCredentials} onClose={() => setShareCredentials(null)} />
      )}

      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <select
          className={`${fieldClass} sm:w-auto sm:min-w-[10rem]`}
          value={kind}
          onChange={(event) => {
            const value = event.target.value
            setKind(value)
            setSelectedId(null)
            if (value !== 'college') {
              setSelectedCollegeId(null)
              const next = new URLSearchParams(params)
              next.delete('collegeId')
              next.set('kind', value)
              setParams(next, { replace: true })
            }
          }}
        >
          <option value="all">All (users + colleges)</option>
          <option value="individual">Individual users</option>
          <option value="college">Colleges</option>
        </select>
        <select className={`${fieldClass} sm:w-auto sm:min-w-[10rem]`} value={filter} onChange={(event) => setFilter(event.target.value)}>
          <option value="">All statuses</option>
          <option value="disabled">Disabled users</option>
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
            placeholder="Search name or email…"
            value={q}
            onChange={(event) => setQ(event.target.value)}
          />
          <button type="submit" className={`${btnPrimary} shrink-0`}>
            Search
          </button>
        </form>
      </div>

      <AdminMasterDetail
        selected={selectedId || selectedCollegeId}
        list={
          <div className={panelClass}>
            {(list.isLoading || colleges.isLoading) && <AdminListSkeleton />}
            {!list.isLoading && !colleges.isLoading && kind !== 'college' && !individualRows.length && kind === 'individual' && (
              <AdminEmpty>No individual users.</AdminEmpty>
            )}
            {!list.isLoading && !colleges.isLoading && kind === 'college' && !collegeRows.length && (
              <AdminEmpty>No colleges.</AdminEmpty>
            )}
            {!list.isLoading && !colleges.isLoading && (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[36rem] text-left text-sm">
                  <thead className="border-b border-line bg-soft/50 text-xs uppercase tracking-wide text-mute">
                    <tr>
                      <th className="px-3 py-2.5">Name</th>
                      <th className="px-3 py-2.5">Type</th>
                      <th className="px-3 py-2.5">Detail</th>
                      <th className="px-3 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(kind === 'all' || kind === 'individual') &&
                      individualRows.map((row) => {
                        const status = studentStatus(row)
                        return (
                          <tr
                            key={`user-${row.id}`}
                            className={`cursor-pointer border-b border-line last:border-0 ${selectedId === row.id ? 'bg-soft/70' : 'hover:bg-soft/40'}`}
                            onClick={() => selectStudent(row.id)}
                          >
                            <td className="px-3 py-2.5 font-medium text-navy">{row.name}</td>
                            <td className="px-3 py-2.5">
                              <AdminStatusPill tone="neutral">Individual</AdminStatusPill>
                            </td>
                            <td className="px-3 py-2.5 text-mute">{row.email}</td>
                            <td className="px-3 py-2.5">
                              <AdminStatusPill tone={status.tone}>{status.label}</AdminStatusPill>
                            </td>
                          </tr>
                        )
                      })}
                    {(kind === 'all' || kind === 'college') &&
                      collegeRows.map((row) => (
                        <tr
                          key={`college-${row.id}`}
                          className={`cursor-pointer border-b border-line last:border-0 ${!selectedId && selectedCollegeId === row.id ? 'bg-soft/70' : 'hover:bg-soft/40'}`}
                          onClick={() => selectCollege(row.id)}
                        >
                          <td className="px-3 py-2.5 font-medium text-navy">{row.name}</td>
                          <td className="px-3 py-2.5">
                            <AdminStatusPill tone="ok">College</AdminStatusPill>
                          </td>
                          <td className="px-3 py-2.5 text-mute">
                            {row.studentCount} student{row.studentCount === 1 ? '' : 's'}
                          </td>
                          <td className="px-3 py-2.5">
                            <AdminStatusPill tone={row.status === 'SUSPENDED' ? 'bad' : 'ok'}>
                              {row.status || 'ACTIVE'}
                            </AdminStatusPill>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        }
        detail={
          <aside className={`${panelClass} p-4`}>
            {!selectedId && !selectedCollegeId && (
              <p className="text-sm text-mute">Select an individual user or a college.</p>
            )}
            {selectedCollegeId && !selectedId && collegeDetail.isLoading && <AdminDetailSkeleton />}
            {selectedCollegeId && !selectedId && college && (
              <div className="grid gap-3 text-sm">
                <AdminBackButton onClick={clearSelection} />
                <h2 className="font-display text-xl font-bold text-navy">
                  {college.name ?? college.collegeName}
                </h2>
                <p className="text-mute">
                  {[college.city, college.state].filter(Boolean).join(', ') || 'College'}
                </p>
                <p>
                  <AdminStatusPill tone="ok">College</AdminStatusPill>
                  <span className="ml-2 text-mute">
                    {college.studentCount ?? collegeStudentRows.length} student
                    {(college.studentCount ?? collegeStudentRows.length) === 1 ? '' : 's'}
                  </span>
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link
                    to={`/admin/colleges?collegeId=${selectedCollegeId}`}
                    className={`${btnSecondary} no-underline`}
                  >
                    Open college settings
                  </Link>
                </div>
                <p className={sectionLabel}>Students in this college</p>
                {!collegeStudentRows.length ? (
                  <p className="text-mute">No students yet.</p>
                ) : (
                  <ul className="grid gap-2">
                    {collegeStudentRows.map((row) => {
                      const status = studentStatus(row)
                      return (
                        <li key={row.id}>
                          <button
                            type="button"
                            className="flex w-full items-start justify-between gap-2 rounded-xl border border-line px-3 py-2 text-left hover:bg-soft/50"
                            onClick={() => selectStudent(row.id)}
                          >
                            <span>
                              <span className="block font-semibold text-navy">{row.name}</span>
                              <span className="block text-xs text-mute">{row.email}</span>
                            </span>
                            <AdminStatusPill tone={status.tone}>{status.label}</AdminStatusPill>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            )}
            {selectedId && detail.isLoading && <AdminDetailSkeleton />}
            {student && (
              <div className="grid gap-3 text-sm">
                <AdminBackButton
                  onClick={() => {
                    if (student.collegeId) {
                      setSelectedId(null)
                      setSelectedCollegeId(student.collegeId)
                    } else {
                      clearSelection()
                    }
                  }}
                />
                <h2 className="font-display text-xl font-bold text-navy">{student.name}</h2>
                <p className="break-all text-mute">{student.email}</p>
                <p className="flex flex-wrap items-center gap-2">
                  <AdminStatusPill tone={student.collegeId ? 'warn' : 'neutral'}>
                    {student.collegeId ? 'College student' : 'Individual'}
                  </AdminStatusPill>
                  {student.collegeName ? (
                    <button
                      type="button"
                      className="text-sm font-semibold text-navy underline"
                      onClick={() => selectCollege(student.collegeId)}
                    >
                      {student.collegeName}
                    </button>
                  ) : null}
                </p>
                <div className="flex gap-2 border-b border-line pb-2">
                  <button
                    type="button"
                    className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${tab === 'details' ? 'bg-navy text-white' : 'text-navy hover:bg-soft'}`}
                    onClick={() => setTab('details')}
                  >
                    Details
                  </button>
                  <button
                    type="button"
                    className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${tab === 'progress' ? 'bg-navy text-white' : 'text-navy hover:bg-soft'}`}
                    onClick={() => setTab('progress')}
                  >
                    Progress
                  </button>
                </div>
                {tab === 'progress' && (
                  <StudentProgressTab
                    courses={courses.data}
                    progressCourseId={progressCourseId}
                    setProgressCourseId={setProgressCourseId}
                    progressReport={progressReport}
                    progressTree={progressTree}
                    quizHistory={quizHistory.data}
                    unlockModuleId={unlockModuleId}
                    setUnlockModuleId={setUnlockModuleId}
                    unlockReason={unlockReason}
                    setUnlockReason={setUnlockReason}
                    onUnlock={() => {
                      if (!selectedId || !unlockModuleId || !unlockReason.trim()) return
                      act.mutate({
                        path: `/admin/reports/students/${selectedId}/modules/${unlockModuleId}/unlock`,
                        body: { reason: unlockReason.trim() },
                        ok: 'Module unlocked',
                      })
                      setUnlockReason('')
                    }}
                  />
                )}
                {tab === 'details' && (
                <>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={btnSecondary}
                    onClick={async () => {
                      const ok = await confirm({
                        title: 'Reset password?',
                        message:
                          'This signs the user out everywhere and gives them a new temporary password.',
                        action: 'Reset password',
                      })
                      if (!ok) return
                      act.mutate({
                        path: `/admin/students/${student.id}/reset-temporary-password`,
                        body: {},
                        ok: 'Password reset',
                      })
                    }}
                  >
                    Reset password
                  </button>
                  <button
                    type="button"
                    className={btnSecondary}
                    onClick={() =>
                      act.mutate({
                        path: `/admin/students/${student.id}/disabled`,
                        method: 'PUT',
                        body: { disabled: !(student.disabledAt || student.disabled) },
                        ok: student.disabledAt || student.disabled ? 'Enabled' : 'Disabled',
                      })
                    }
                  >
                    {student.disabledAt || student.disabled ? 'Enable' : 'Disable'}
                  </button>
                  <button
                    type="button"
                    className={btnSecondary}
                    onClick={() => act.mutate({ path: `/admin/students/${student.id}/reset-2fa`, ok: '2FA reset' })}
                  >
                    Reset 2FA
                  </button>
                  <button
                    type="button"
                    className={btnDanger}
                    onClick={() =>
                      act.mutate({ path: `/admin/students/${student.id}/revoke-sessions`, ok: 'Sessions revoked' })
                    }
                  >
                    Revoke sessions
                  </button>
                  <button
                    type="button"
                    className={btnDanger}
                    onClick={async () => {
                      const ok = await confirm({
                        title: `Delete login for “${student.name}”?`,
                        message:
                          'Soft-deletes this student. History is kept and the email can be restored later.',
                        action: 'Delete',
                        danger: true,
                      })
                      if (ok) {
                        act.mutate({
                          path: `/admin/students/${student.id}`,
                          method: 'DELETE',
                          ok: 'Student deleted',
                          clearSelection: true,
                        })
                      }
                    }}
                  >
                    Delete
                  </button>
                  <div className={`grid gap-2 rounded-xl border border-danger/30 p-3 ${panelClass}`}>
                    <p className="text-xs font-semibold text-danger">Permanently delete (privacy)</p>
                    <p className="text-xs text-mute">
                      Anonymises the account and frees the email. Type the email to confirm.
                    </p>
                    <input
                      className={fieldClass}
                      placeholder={student.email}
                      value={permanentEmail}
                      onChange={(event) => setPermanentEmail(event.target.value)}
                    />
                    <button
                      type="button"
                      className={btnDanger}
                      onClick={async () => {
                        if (permanentEmail.trim().toLowerCase() !== student.email.trim().toLowerCase()) {
                          toast('Type the account email to confirm', 'err')
                          return
                        }
                        const ok = await confirm({
                          title: 'Permanently delete this account?',
                          message: 'This anonymises the user and cannot be undone.',
                          action: 'Permanently delete',
                          danger: true,
                        })
                        if (!ok) return
                        act.mutate({
                          path: `/admin/students/${student.id}/permanent-delete`,
                          body: { confirmEmail: permanentEmail.trim() },
                          ok: 'Account permanently deleted',
                          clearSelection: true,
                        })
                        setPermanentEmail('')
                      }}
                    >
                      Permanently delete
                    </button>
                  </div>
                </div>
                {shareCredentials && (
                  <ShareCredentialsPanel credentials={shareCredentials} onClose={() => setShareCredentials(null)} />
                )}
                <div>
                  <p className={sectionLabel}>Quiz attempts</p>
                  {quizHistory.isLoading && <p className="mt-2 text-xs text-mute">Loading…</p>}
                  {(quizHistory.data ?? []).length === 0 && !quizHistory.isLoading && (
                    <p className="mt-2 text-xs text-mute">No quiz attempts yet.</p>
                  )}
                  <ul className="mt-2 grid max-h-48 gap-2 overflow-y-auto text-xs">
                    {(quizHistory.data ?? []).map((row) => (
                      <li key={row.attemptId} className="rounded-lg border border-line px-3 py-2">
                        <p className="font-medium text-navy">
                          {row.quizTitle || (row.moduleId != null ? `Module ${row.moduleId}` : `Quiz ${row.quizId}`)} ·{' '}
                          {row.status}
                          {row.percent != null ? ` · ${row.percent}%` : ''}
                          {row.passed ? ' · Passed' : ''}
                        </p>
                        <p className="text-mute">
                          {row.startedAt ? String(row.startedAt).replace('T', ' ').slice(0, 16) : '—'}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className={sectionLabel}>Grants</p>
                  <ul className="mt-2 grid gap-2">
                    {(student.grants ?? []).map((grant) => (
                      <li key={grant.id} className="rounded-xl border border-line p-3">
                        <p className="font-medium text-navy">{grant.courseTitle}</p>
                        <p className="mt-1 text-xs text-mute">
                          {grant.revokedAt
                            ? 'Revoked'
                            : grant.expiresAt
                              ? `Until ${String(grant.expiresAt).slice(0, 10)}`
                              : 'Open-ended'}
                        </p>
                        {!grant.revokedAt && (
                          <button
                            type="button"
                            className="mt-2 text-xs font-semibold text-danger"
                            onClick={() =>
                              act.mutate({
                                path: `/admin/students/grants/${grant.id}/revoke`,
                                method: 'PUT',
                                ok: 'Revoked',
                              })
                            }
                          >
                            Revoke
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                  <label className={`${labelClass} mt-3`}>
                    Add course
                    <div className="mt-1 flex flex-col gap-2 sm:flex-row">
                      <select className={fieldClass} value={courseId} onChange={(event) => setCourseId(event.target.value)}>
                        <option value="">Select…</option>
                        {(courses.data ?? []).map((course) => (
                          <option key={course.id} value={course.id}>
                            {course.title}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className={`${btnPrimary} sm:shrink-0`}
                        disabled={!courseId}
                        onClick={() =>
                          act.mutate({
                            path: `/admin/students/${student.id}/grants`,
                            body: { courseId: Number(courseId) },
                            ok: 'Course added',
                          })
                        }
                      >
                        Add
                      </button>
                    </div>
                  </label>
                </div>
                </>
                )}
              </div>
            )}
          </aside>
        }
      />
    </div>
  )
}

function StudentProgressTab({
  courses,
  progressCourseId,
  setProgressCourseId,
  progressReport,
  progressTree,
  quizHistory,
  unlockModuleId,
  setUnlockModuleId,
  unlockReason,
  setUnlockReason,
  onUnlock,
}) {
  const roots = progressTree.data?.nodes ?? []
  const courseProgress = progressReport.data?.course
  const lessons = progressReport.data?.lessons ?? []
  const feedback = [
    ...(progressReport.data?.feedback?.lessons ?? []).map((row) => ({
      key: `lesson-${row.moduleId}`,
      label: `Lesson ${row.number ?? ''}`.trim(),
      title: row.title,
      summary: row.understood
        ? 'Understood'
        : `Did not understand${row.reasons?.length ? `: ${row.reasons.map(reasonLabel).join(', ')}` : ''}`,
      comment: row.comment,
    })),
    ...(progressReport.data?.feedback?.modules ?? []).map((row) => ({
      key: `module-${row.moduleId}`,
      label: `Module ${row.number ?? ''}`.trim(),
      title: row.title,
      summary: `Rated ${row.stars} of 5 stars`,
      comment: row.comment,
    })),
  ]
  const quizzes =
    progressReport.data?.quizzes ??
    (quizHistory ?? []).filter(
      (row) => !progressCourseId || String(row.courseId) === String(progressCourseId),
    )
  return (
    <div className="grid gap-4">
      <label className={labelClass}>
        Course
        <select
          className={fieldClass}
          value={progressCourseId}
          onChange={(event) => setProgressCourseId(event.target.value)}
        >
          <option value="">Select…</option>
          {(courses ?? []).map((course) => (
            <option key={course.id} value={course.id}>
              {course.title}
            </option>
          ))}
        </select>
      </label>
      {progressCourseId && progressReport.isLoading && <p className="text-xs text-mute">Loading progress…</p>}
      {courseProgress && (
        <div className="rounded-xl border border-line bg-soft/40 p-3 text-sm">
          <p className="font-semibold text-navy">
            {Math.round(Number(courseProgress.percent ?? 0))}% · {courseProgress.lessonsCompleted}/
            {courseProgress.lessonsTotal} lessons
          </p>
          <p className="mt-1 text-mute">
            Quizzes {courseProgress.quizzesPassed}/{courseProgress.quizzesTotal}
            {courseProgress.finalPassed ? ' · Final passed' : ''}
          </p>
        </div>
      )}
      {lessons.length > 0 && (
        <div>
          <p className={sectionLabel}>Lessons</p>
          <ul className="mt-2 grid max-h-52 gap-2 overflow-y-auto text-xs">
            {lessons.map((row) => (
              <li key={row.moduleId} className="rounded-lg border border-line px-3 py-2">
                <p className="font-medium text-navy">
                  Lesson {row.moduleId} · {row.complete ? 'Complete' : 'In progress'}
                </p>
                <p className="text-mute">
                  Video {Math.round(Number(row.videoPercent ?? 0))}% · Reading{' '}
                  {Math.round((row.readingActiveSeconds ?? 0) / 60)} min
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
      {quizzes.length > 0 && (
        <div>
          <p className={sectionLabel}>Quizzes</p>
          <ul className="mt-2 grid max-h-40 gap-2 overflow-y-auto text-xs">
            {quizzes.map((row) => (
              <li key={row.attemptId} className="rounded-lg border border-line px-3 py-2">
                <p className="font-medium text-navy">
                  {row.quizTitle || `Quiz ${row.quizId}`} · {row.status}
                  {row.percent != null ? ` · ${row.percent}%` : ''}
                  {row.passed ? ' · Passed' : ''}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
      {feedback.length > 0 && (
        <div>
          <p className={sectionLabel}>Feedback</p>
          <ul className="mt-2 grid max-h-52 gap-2 overflow-y-auto text-xs">
            {feedback.map((row) => (
              <li key={row.key} className="rounded-lg border border-line px-3 py-2">
                <p className="font-medium text-navy">
                  {row.label} · {row.title}
                </p>
                <p className="text-mute">{row.summary}</p>
                {row.comment && <p className="mt-1 text-ink">“{row.comment}”</p>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {roots.length > 0 && (
        <div className="rounded-xl border border-line p-3">
          <p className={sectionLabel}>Unlock module</p>
          <div className="mt-2 grid gap-2">
            <select className={fieldClass} value={unlockModuleId} onChange={(event) => setUnlockModuleId(event.target.value)}>
              <option value="">Top-level module…</option>
              {roots.map((node) => (
                <option key={node.id} value={node.id}>
                  {node.title}
                </option>
              ))}
            </select>
            <input
              className={fieldClass}
              placeholder="Reason (required)"
              value={unlockReason}
              onChange={(event) => setUnlockReason(event.target.value)}
            />
            <button type="button" className={btnPrimary} disabled={!unlockModuleId || !unlockReason.trim()} onClick={onUnlock}>
              Unlock module
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
