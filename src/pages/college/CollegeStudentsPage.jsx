import { useMemo, useRef, useState } from 'react'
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
} from '../admin/components/AdminUi'
import { ShareCredentialsPanel } from '../admin/components/ShareCredentialsPanel'
import {
  btnDanger,
  btnGhost,
  btnPrimary,
  btnSecondary,
  fieldClass,
  labelClass,
  panelClass,
  sectionLabel,
} from '../admin/components/admin.css'
import { licenceLocked } from './components/collegeLicence'

function studentStatus(row) {
  if (row.removedAt || row.removed) return { label: 'Removed', tone: 'bad' }
  if (row.disabledAt || row.disabled) return { label: 'Disabled', tone: 'bad' }
  if (row.activatedAt) return { label: 'Active', tone: 'ok' }
  return { label: 'Invited', tone: 'warn' }
}

function normalizeStudents(data) {
  if (Array.isArray(data)) return data
  if (data?.students) return data.students
  if (data?.items) return data.items
  return []
}

function parseCsvRows(text) {
  const lines = text.split(/\r?\n/).filter((line) => line.trim())
  if (!lines.length) return []
  const splitLine = (line) => {
    const cells = []
    let current = ''
    let inQuotes = false
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i]
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"'
          i += 1
        } else {
          inQuotes = !inQuotes
        }
      } else if (ch === ',' && !inQuotes) {
        cells.push(current.trim())
        current = ''
      } else {
        current += ch
      }
    }
    cells.push(current.trim())
    return cells
  }
  const header = splitLine(lines[0]).map((cell) => cell.toLowerCase().replace(/^\uFEFF/, ''))
  const index = (names) => header.findIndex((h) => names.includes(h))
  const nameCol = index(['name', 'full_name', 'fullname'])
  const emailCol = index(['email'])
  const rollCol = index(['roll_number', 'rollnumber', 'roll', 'roll_no'])
  if (emailCol < 0) throw new Error('CSV needs an email column')
  const rows = []
  for (let i = 1; i < lines.length; i += 1) {
    const cells = splitLine(lines[i])
    if (!cells.some((c) => c)) continue
    const email = cells[emailCol]?.trim()
    if (!email) continue
    rows.push({
      name: (nameCol >= 0 ? cells[nameCol] : '')?.trim() || email.split('@')[0],
      email,
      rollNumber: (rollCol >= 0 ? cells[rollCol] : '')?.trim() || null,
    })
  }
  return rows
}

function downloadTemplate() {
  const csv = 'name,email,roll_number\nJane Doe,jane@example.edu,ROLL001\n'
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'college-students-template.csv'
  anchor.click()
  URL.revokeObjectURL(url)
}

function credentialsList(result) {
  if (!result) return []
  if (Array.isArray(result.credentials)) return result.credentials
  if (Array.isArray(result.created)) return result.created
  if (result.shareCredentialsList) return result.shareCredentialsList
  if (result.shareCredentials) return [result.shareCredentials]
  return []
}

function bulkCredentialsText(credentials) {
  return credentials
    .map((item, index) => {
      const lines = [
        `Student ${index + 1}${item.name ? `: ${item.name}` : ''}`,
        `Login email (username): ${item.username || item.email || ''}`,
        item.temporaryPassword ? `Temporary password: ${item.temporaryPassword}` : '',
        item.loginUrl ? `Sign-in URL: ${item.loginUrl}` : '',
        item.inviteLink ? `Set-password link: ${item.inviteLink}` : '',
      ].filter(Boolean)
      return lines.join('\n')
    })
    .join('\n\n---\n\n')
}

export function CollegeStudentsPage() {
  const toast = useToast()
  const confirm = useConfirm()
  const client = useQueryClient()
  const fileRef = useRef(null)
  const [q, setQ] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [createForm, setCreateForm] = useState({ name: '', email: '', rollNumber: '' })
  const [shareCredentials, setShareCredentials] = useState(null)
  const [importPreview, setImportPreview] = useState(null)
  const [importRows, setImportRows] = useState(null)
  const [bulkCredentials, setBulkCredentials] = useState(null)

  const dash = useQuery({
    queryKey: ['college-dashboard'],
    queryFn: () => api('/college/dashboard'),
  })
  const licence = dash.data?.licences?.[0] ?? dash.data?.licence
  const licenceId = licence?.licenceId ?? licence?.id
  const locked = licenceLocked(licence)
  const [progressPrompt, setProgressPrompt] = useState(null)

  const list = useQuery({
    queryKey: ['college-students', search],
    queryFn: () => {
      const params = new URLSearchParams()
      if (search) params.set('q', search)
      const qs = params.toString()
      return api(`/college/students${qs ? `?${qs}` : ''}`)
    },
  })

  const refresh = () => {
    client.invalidateQueries({ queryKey: ['college-students'] })
    client.invalidateQueries({ queryKey: ['college-dashboard'] })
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
        refresh()
        return
      }
      if (result?.shareCredentials) setShareCredentials(result.shareCredentials)
      refresh()
    },
    onError: (error) => toast(error instanceof ApiError ? error.message : 'Action failed', 'err'),
  })

  const previewImport = useMutation({
    mutationFn: (rows) =>
      api('/college/students/import/preview', {
        method: 'POST',
        body: JSON.stringify({ licenceId, rows }),
      }),
    onSuccess: (data, rows) => {
      setImportRows(rows)
      setImportPreview(data)
    },
    onError: (error) => toast(error instanceof ApiError ? error.message : 'Preview failed', 'err'),
  })

  const confirmImport = useMutation({
    mutationFn: (rows) =>
      api('/college/students/import/confirm', {
        method: 'POST',
        body: JSON.stringify({ licenceId, rows }),
      }),
    onSuccess: (result) => {
      toast('Import complete')
      setImportPreview(null)
      setImportRows(null)
      if (fileRef.current) fileRef.current.value = ''
      const creds = credentialsList(result)
      if (creds.length === 1) {
        setShareCredentials(creds[0])
        setBulkCredentials(null)
      } else if (creds.length > 1) {
        setShareCredentials(null)
        setBulkCredentials(creds)
      }
      refresh()
    },
    onError: (error) => toast(error instanceof ApiError ? error.message : 'Import failed', 'err'),
  })

  const allRows = useMemo(() => normalizeStudents(list.data), [list.data])
  const rows = useMemo(() => {
    return allRows.filter((row) => {
      if (!filter) return true
      const status = studentStatus(row).label.toLowerCase()
      if (filter === 'active') return status === 'active'
      if (filter === 'invited') return status === 'invited'
      if (filter === 'removed') return status === 'removed'
      return true
    })
  }, [allRows, filter])

  const selected = rows.find((row) => row.id === selectedId) ?? allRows.find((row) => row.id === selectedId)

  const clearSelection = () => {
    setSelectedId(null)
    setShareCredentials(null)
  }

  const previewRows = importPreview?.rows ?? importPreview?.results ?? importRows ?? []

  return (
    <div>
      <AdminPageHeader
        title="Students"
        description="Add learners to your college licence. Import from CSV when onboarding a class."
      />
      {locked && (
        <p role="status" className="mt-4 rounded-2xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
          Licence is not active — adding or importing students is disabled.
        </p>
      )}
      <form
        className={`mt-6 grid gap-2 p-4 sm:grid-cols-[1fr_1fr_1fr_auto] ${panelClass}`}
        onSubmit={(event) => {
          event.preventDefault()
          if (locked || !licenceId) return
          act.mutate({
            path: '/college/students',
            body: {
              licenceId,
              name: createForm.name.trim(),
              email: createForm.email.trim(),
              rollNumber: createForm.rollNumber.trim() || null,
            },
            ok: 'Student added',
          })
          setCreateForm({ name: '', email: '', rollNumber: '' })
        }}
      >
        <input
          className={fieldClass}
          required
          placeholder="Full name"
          disabled={locked}
          value={createForm.name}
          onChange={(event) => setCreateForm({ ...createForm, name: event.target.value })}
        />
        <input
          className={fieldClass}
          required
          placeholder="Email"
          type="email"
          disabled={locked}
          value={createForm.email}
          onChange={(event) => setCreateForm({ ...createForm, email: event.target.value })}
        />
        <input
          className={fieldClass}
          placeholder="Roll number (optional)"
          disabled={locked}
          value={createForm.rollNumber}
          onChange={(event) => setCreateForm({ ...createForm, rollNumber: event.target.value })}
        />
        <button type="submit" className={btnPrimary} disabled={locked || act.isPending}>
          Add student
        </button>
      </form>
      {shareCredentials && !selectedId && (
        <ShareCredentialsPanel credentials={shareCredentials} onClose={() => setShareCredentials(null)} />
      )}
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
                act.mutate({ path: '/college/students', body, ok: 'Student restored' })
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
                act.mutate({ path: '/college/students', body, ok: 'Student restored' })
              }}
            >
              Start fresh
            </button>
            <button type="button" className={btnGhost} onClick={() => setProgressPrompt(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className={`mt-4 grid gap-3 p-4 ${panelClass}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className={sectionLabel}>Bulk CSV import</p>
          <button type="button" className={btnSecondary} onClick={downloadTemplate}>
            Download template
          </button>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            disabled={locked}
            className="text-sm"
            onChange={async (event) => {
              const file = event.target.files?.[0]
              if (!file) return
              try {
                const text = await file.text()
                const parsed = parseCsvRows(text)
                if (!parsed.length) {
                  toast('No student rows found in file', 'err')
                  return
                }
                previewImport.mutate(parsed)
              } catch (error) {
                toast(error.message || 'Could not read CSV', 'err')
              }
            }}
          />
          {importPreview && (
            <button
              type="button"
              className={btnGhost}
              onClick={() => {
                setImportPreview(null)
                setImportRows(null)
                if (fileRef.current) fileRef.current.value = ''
              }}
            >
              Clear preview
            </button>
          )}
        </div>
        {previewImport.isPending && <p className="text-sm text-mute">Validating import…</p>}
        {importPreview && (
          <div className="grid gap-3">
            <p className="text-sm text-mute">
              {importPreview.validCount != null
                ? `${importPreview.validCount} ready`
                : `${previewRows.length} rows`}
              {importPreview.errorCount != null ? ` · ${importPreview.errorCount} with issues` : ''}
            </p>
            <div className="max-h-56 overflow-auto rounded-xl border border-line">
              <table className="w-full min-w-[28rem] text-left text-sm">
                <thead className="sticky top-0 border-b border-line bg-soft/80 text-xs uppercase text-mute">
                  <tr>
                    <th className="px-3 py-2">Name</th>
                    <th className="px-3 py-2">Email</th>
                    <th className="px-3 py-2">Roll</th>
                    <th className="px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {previewRows.map((row, index) => {
                    const error = row.error || row.errors?.join?.('; ') || row.message
                    const disposition = row.disposition || (error ? 'Blocked' : 'New')
                    const tone =
                      disposition === 'New' || disposition === 'Will restore'
                        ? 'ok'
                        : disposition === 'Already in college'
                          ? 'warn'
                          : 'bad'
                    return (
                      <tr key={`${row.email}-${index}`} className="border-b border-line/70">
                        <td className="px-3 py-2">{row.name}</td>
                        <td className="px-3 py-2 text-mute">{row.email}</td>
                        <td className="px-3 py-2 text-mute">{row.rollNumber || row.roll_number || '—'}</td>
                        <td className="px-3 py-2">
                          <AdminStatusPill tone={tone}>{disposition}</AdminStatusPill>
                          {error ? <span className="ml-2 text-danger">{error}</span> : null}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={btnPrimary}
                disabled={locked || confirmImport.isPending}
                onClick={() => {
                  if (!licenceId) {
                    toast('No active licence', 'err')
                    return
                  }
                  const okRows =
                    importPreview.rows
                      ?.filter(
                        (row) =>
                          !row.error &&
                          (row.disposition === 'New' || row.disposition === 'Will restore'),
                      )
                      .map((row) => ({
                        name: row.name,
                        email: row.email,
                        rollNumber: row.rollNumber ?? row.roll_number ?? null,
                      })) ??
                    importRows ??
                    []
                  if (!okRows.length) {
                    toast('No valid rows to import', 'err')
                    return
                  }
                  confirmImport.mutate(okRows)
                }}
              >
                {confirmImport.isPending ? 'Importing…' : 'Confirm import'}
              </button>
            </div>
          </div>
        )}
        {bulkCredentials && (
          <div className="rounded-lg border border-navy/20 bg-soft/50 p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-navy">
                  Bulk student logins ({bulkCredentials.length})
                </p>
                <p className="mt-1 text-xs text-mute">
                  Shown once. Share securely — students must change the password at first login (valid 7
                  days).
                </p>
              </div>
              <button type="button" className={btnGhost} onClick={() => setBulkCredentials(null)}>
                Dismiss
              </button>
            </div>
            <div className="mt-3 max-h-72 overflow-auto rounded-xl border border-line bg-white">
              <table className="w-full min-w-[28rem] text-left text-sm">
                <thead className="sticky top-0 border-b border-line bg-soft/80 text-xs uppercase text-mute">
                  <tr>
                    <th className="px-3 py-2">Name</th>
                    <th className="px-3 py-2">Login email</th>
                    <th className="px-3 py-2">Temporary password</th>
                  </tr>
                </thead>
                <tbody>
                  {bulkCredentials.map((item, index) => (
                    <tr key={`${item.email}-${index}`} className="border-b border-line/70">
                      <td className="px-3 py-2">{item.name || '—'}</td>
                      <td className="px-3 py-2 font-mono text-navy">{item.username || item.email}</td>
                      <td className="px-3 py-2 font-mono text-navy">{item.temporaryPassword || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className={btnPrimary}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(bulkCredentialsText(bulkCredentials))
                    toast('Copied all login details')
                  } catch {
                    toast('Could not copy', 'err')
                  }
                }}
              >
                Copy all
              </button>
              <button
                type="button"
                className={btnSecondary}
                onClick={() => {
                  const blob = new Blob([bulkCredentialsText(bulkCredentials)], {
                    type: 'text/plain;charset=utf-8',
                  })
                  const url = URL.createObjectURL(blob)
                  const anchor = document.createElement('a')
                  anchor.href = url
                  anchor.download = 'college-students-credentials.txt'
                  anchor.click()
                  URL.revokeObjectURL(url)
                  toast('Credentials file downloaded')
                }}
              >
                Download .txt
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <select
          className={`${fieldClass} sm:w-auto sm:min-w-[10rem]`}
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        >
          <option value="">All students</option>
          <option value="active">Active</option>
          <option value="invited">Invited</option>
          <option value="removed">Removed</option>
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
            placeholder="Search name, email, roll…"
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
            {!list.isLoading && !rows.length && <AdminEmpty>No students yet.</AdminEmpty>}
            {rows.length > 0 && (
              <>
                <ul className="divide-y divide-line lg:hidden">
                  {rows.map((row) => {
                    const status = studentStatus(row)
                    return (
                      <li key={row.id}>
                        <button
                          type="button"
                          className="grid w-full gap-1.5 px-4 py-3.5 text-left hover:bg-soft/50"
                          onClick={() => {
                            setSelectedId(row.id)
                            setShareCredentials(null)
                          }}
                        >
                          <span className="font-semibold text-navy">{row.name}</span>
                          <span className="truncate text-sm text-mute">{row.email}</span>
                          {row.rollNumber && <span className="text-xs text-mute">Roll {row.rollNumber}</span>}
                          <AdminStatusPill tone={status.tone}>{status.label}</AdminStatusPill>
                        </button>
                      </li>
                    )
                  })}
                </ul>
                <div className="hidden overflow-x-auto lg:block">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-line bg-soft/50 text-xs uppercase tracking-wide text-mute">
                      <tr>
                        <th className="px-3 py-2.5">Name</th>
                        <th className="px-3 py-2.5">Email</th>
                        <th className="px-3 py-2.5">Roll</th>
                        <th className="px-3 py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => {
                        const status = studentStatus(row)
                        return (
                          <tr
                            key={row.id}
                            className={`cursor-pointer border-b border-line last:border-0 ${selectedId === row.id ? 'bg-soft/70' : 'hover:bg-soft/40'}`}
                            onClick={() => {
                              setSelectedId(row.id)
                              setShareCredentials(null)
                            }}
                          >
                            <td className="px-3 py-2.5 font-medium text-navy">{row.name}</td>
                            <td className="px-3 py-2.5 text-mute">{row.email}</td>
                            <td className="px-3 py-2.5 text-mute">{row.rollNumber || '—'}</td>
                            <td className="px-3 py-2.5">
                              <AdminStatusPill tone={status.tone}>{status.label}</AdminStatusPill>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        }
        detail={
          <aside className={`${panelClass} p-4`}>
            {!selectedId && <p className="text-sm text-mute">Select a student.</p>}
            {selectedId && list.isLoading && <AdminDetailSkeleton />}
            {selected && (
              <div className="grid gap-3 text-sm">
                <AdminBackButton onClick={clearSelection} />
                <h2 className="font-display text-xl font-bold text-navy">{selected.name}</h2>
                <p className="break-all text-mute">{selected.email}</p>
                {selected.rollNumber && <p className="text-mute">Roll {selected.rollNumber}</p>}
                <AdminStatusPill tone={studentStatus(selected).tone}>{studentStatus(selected).label}</AdminStatusPill>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={btnSecondary}
                    disabled={selected.removedAt || selected.removed}
                    onClick={async () => {
                      const ok = await confirm({
                        title: 'Reset password?',
                        message:
                          'This signs the user out everywhere and gives them a new temporary password.',
                        action: 'Reset password',
                      })
                      if (!ok) return
                      act.mutate({
                        path: `/college/students/${selected.id}/reset-temporary-password`,
                        body: {},
                        ok: 'Password reset',
                      })
                    }}
                  >
                    Reset password
                  </button>
                  <button
                    type="button"
                    className={btnDanger}
                    disabled={selected.removedAt || selected.removed}
                    onClick={async () => {
                      const ok = await confirm({
                        title: `Remove “${selected.name}” from this licence?`,
                        message:
                          'They lose course access granted through your college. You can add them again later if seats allow.',
                        action: 'Remove student',
                        danger: true,
                      })
                      if (ok) {
                        act.mutate({
                          path: `/college/students/${selected.id}/remove`,
                          body: {},
                          ok: 'Student removed',
                          clearSelection: true,
                        })
                      }
                    }}
                  >
                    Remove from licence
                  </button>
                </div>
                {shareCredentials && (
                  <ShareCredentialsPanel credentials={shareCredentials} onClose={() => setShareCredentials(null)} />
                )}
              </div>
            )}
          </aside>
        }
      />
    </div>
  )
}