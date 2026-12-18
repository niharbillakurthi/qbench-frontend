import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import { api, ApiError, getAccessToken } from '../../api/client'
import { useConfirm } from '../../shared/components/Confirm'
import { useToast } from '../../shared/components/Toast'
import { Tabs } from '../../shared/components/Tabs'
import { AdminBackButton, AdminStatusPill } from './components/AdminUi'
import { btnDanger, btnPrimary, btnSecondary, fieldClass, labelClass, panelClass, sectionLabel } from './components/admin.css'
import { QuizSettingsFields, quizSettingsPayload } from './components/QuizSettingsFields'

const BASE = import.meta.env.VITE_API_URL ?? '/api'
const TYPES = [
  { value: 'SINGLE', label: 'Single choice' },
  { value: 'MULTIPLE', label: 'Multiple choice' },
  { value: 'TRUE_FALSE', label: 'True / False' },
]

function emptyQuestion() {
  return {
    type: 'SINGLE',
    text: '',
    explanation: '',
    difficulty: 'MEDIUM',
    status: 'ACTIVE',
    imageMediaId: null,
    tags: '',
    options: [
      { label: '', correct: true },
      { label: '', correct: false },
    ],
  }
}

function fromRow(row) {
  return {
    id: row.id,
    type: row.type,
    text: row.text ?? '',
    explanation: row.explanation ?? '',
    difficulty: row.difficulty ?? 'MEDIUM',
    status: row.status ?? 'ACTIVE',
    imageMediaId: row.imageMediaId ?? null,
    tags: (row.tags ?? []).join(', '),
    options: (row.options ?? []).map((opt) => ({ id: opt.id, label: opt.label, correct: Boolean(opt.correct) })),
  }
}

function toPayload(form) {
  return {
    type: form.type,
    text: form.text.trim(),
    explanation: form.explanation.trim() || null,
    difficulty: form.difficulty,
    status: form.status,
    imageMediaId: form.imageMediaId,
    tags: form.tags
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean),
    options: form.options.map((opt) => ({ label: opt.label.trim(), correct: Boolean(opt.correct) })),
  }
}

async function downloadTemplate(quizId) {
  const headers = {}
  const token = getAccessToken()
  if (token) headers.Authorization = `Bearer ${token}`
  const response = await fetch(`${BASE}/admin/quizzes/${quizId}/import/template`, {
    headers,
    credentials: 'same-origin',
  })
  if (!response.ok) throw new Error('Could not download template')
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'quiz-questions-template.xlsx'
  link.click()
  URL.revokeObjectURL(url)
}

function DifficultyChip({ value }) {
  const tone =
    value === 'EASY' ? 'bg-success/15 text-success' : value === 'HARD' ? 'bg-danger/10 text-danger' : 'bg-soft text-navy'
  return <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${tone}`}>{value}</span>
}

function statusChip(line) {
  if (!line) return { tone: 'neutral', label: '—' }
  if (/ready/i.test(line)) return { tone: 'ok', label: 'Ready' }
  if (/needs questions/i.test(line)) return { tone: 'warn', label: line }
  return { tone: 'neutral', label: line }
}

export function QuizEditorPage() {
  const { quizId } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()
  const client = useQueryClient()
  const fileRef = useRef(null)
  const [tab, setTab] = useState('questions')
  const [difficulty, setDifficulty] = useState('')
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [settingsForm, setSettingsForm] = useState(null)
  const [editor, setEditor] = useState(null)
  const [importPreview, setImportPreview] = useState(null)
  const [importFile, setImportFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [menuId, setMenuId] = useState(null)

  const quiz = useQuery({
    queryKey: ['admin-quiz', quizId],
    queryFn: () => api(`/admin/quizzes/${quizId}`),
    enabled: Boolean(quizId),
  })

  const courseId = quiz.data?.courseId
  const isFinal = quiz.data?.kind === 'FINAL'

  const bankQuery = useQuery({
    queryKey: ['quiz-bank', quizId, difficulty, status, search],
    queryFn: () => {
      const params = new URLSearchParams()
      if (difficulty) params.set('difficulty', difficulty)
      if (status) params.set('status', status)
      if (search.trim()) params.set('search', search.trim())
      const qs = params.toString()
      return api(`/admin/quizzes/${quizId}/bank${qs ? `?${qs}` : ''}`)
    },
    enabled: Boolean(quizId),
  })

  const courseSettings = useQuery({
    queryKey: ['quiz-settings-course', courseId],
    queryFn: () => api(`/admin/courses/${courseId}/quiz/settings`),
    enabled: Boolean(courseId),
  })

  const globalSettings = useQuery({
    queryKey: ['quiz-settings-global'],
    queryFn: () => api('/admin/quiz/settings'),
    retry: false,
  })

  const quizSettings = useQuery({
    queryKey: ['quiz-settings-quiz', quizId],
    queryFn: () => api(`/admin/quizzes/${quizId}/settings`),
    enabled: Boolean(quizId),
  })

  const report = useQuery({
    queryKey: ['quiz-report', quizId],
    queryFn: () => api(`/admin/quizzes/${quizId}/report`),
    enabled: Boolean(quizId) && tab === 'results',
  })

  useEffect(() => {
    if (quizSettings.data) setSettingsForm(quizSettings.data)
  }, [quizSettings.data])

  const summary = bankQuery.data?.summary
  const questions = bankQuery.data?.questions ?? []
  const showFilters = (summary?.total ?? 0) >= 10

  const refreshBank = () => {
    client.invalidateQueries({ queryKey: ['quiz-bank', quizId] })
    client.invalidateQueries({ queryKey: ['quiz-report', quizId] })
    client.invalidateQueries({ queryKey: ['admin-quiz', quizId] })
  }

  const inheritedSettings = useMemo(() => {
    if (!courseSettings.data) return globalSettings.data
    return courseSettings.data
  }, [courseSettings.data, globalSettings.data])

  const saveSettings = async () => {
    if (!settingsForm) return
    setBusy(true)
    try {
      const saved = await api(`/admin/quizzes/${quizId}/settings`, {
        method: 'PUT',
        body: JSON.stringify(quizSettingsPayload(settingsForm, isFinal)),
      })
      setSettingsForm(saved)
      client.setQueryData(['quiz-settings-quiz', quizId], saved)
      refreshBank()
      toast('Quiz settings saved')
    } catch (exception) {
      toast(exception instanceof ApiError ? exception.message : 'Save failed', 'err')
    } finally {
      setBusy(false)
    }
  }

  const openNew = () => setEditor({ mode: 'create', form: emptyQuestion() })

  const openEdit = async (questionId) => {
    setBusy(true)
    try {
      const row = await api(`/admin/quizzes/${quizId}/questions/${questionId}`)
      setEditor({ mode: 'edit', form: fromRow(row) })
    } catch (exception) {
      toast(exception instanceof ApiError ? exception.message : 'Could not load question', 'err')
    } finally {
      setBusy(false)
    }
  }

  const saveQuestion = async () => {
    if (!editor) return
    const payload = toPayload(editor.form)
    if (!payload.text) {
      toast('Question text is required', 'err')
      return
    }
    setBusy(true)
    try {
      if (editor.mode === 'create') {
        await api(`/admin/quizzes/${quizId}/questions`, {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        toast('Question added')
      } else {
        await api(`/admin/quizzes/${quizId}/questions/${editor.form.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
        toast('Question saved')
      }
      setEditor(null)
      refreshBank()
    } catch (exception) {
      toast(exception instanceof ApiError ? exception.message : 'Save failed', 'err')
    } finally {
      setBusy(false)
    }
  }

  const duplicate = async (questionId) => {
    setBusy(true)
    try {
      await api(`/admin/quizzes/${quizId}/questions/${questionId}/duplicate`, { method: 'POST' })
      toast('Duplicated')
      refreshBank()
    } catch (exception) {
      toast(exception instanceof ApiError ? exception.message : 'Duplicate failed', 'err')
    } finally {
      setBusy(false)
    }
  }

  const toggleStatus = async (questionId) => {
    setBusy(true)
    try {
      await api(`/admin/quizzes/${quizId}/questions/${questionId}/status`, { method: 'POST' })
      refreshBank()
    } catch (exception) {
      toast(exception instanceof ApiError ? exception.message : 'Status change failed', 'err')
    } finally {
      setBusy(false)
    }
  }

  const remove = async (questionId) => {
    const ok = await confirm({
      title: 'Delete this question?',
      message: 'It will be removed from the bank. Past attempts keep their history.',
      action: 'Delete',
      danger: true,
    })
    if (!ok) return
    setBusy(true)
    try {
      await api(`/admin/quizzes/${quizId}/questions/${questionId}`, { method: 'DELETE' })
      toast('Deleted')
      refreshBank()
    } catch (exception) {
      toast(exception instanceof ApiError ? exception.message : 'Delete failed', 'err')
    } finally {
      setBusy(false)
    }
  }

  const dryRun = async (file) => {
    if (!file) return
    setImportFile(file)
    const body = new FormData()
    body.append('file', file)
    try {
      const preview = await api(`/admin/quizzes/${quizId}/import/dry-run`, { method: 'POST', body })
      setImportPreview(preview)
    } catch (exception) {
      toast(exception instanceof ApiError ? exception.message : 'Import preview failed', 'err')
    }
  }

  const commitImport = async () => {
    if (!importFile) return
    setBusy(true)
    try {
      const body = new FormData()
      body.append('file', importFile)
      const result = await api(`/admin/quizzes/${quizId}/import`, { method: 'POST', body })
      toast(`Imported ${result.inserted ?? 0} questions`)
      setImportPreview(null)
      setImportFile(null)
      refreshBank()
    } catch (exception) {
      toast(exception instanceof ApiError ? exception.message : 'Import failed', 'err')
    } finally {
      setBusy(false)
    }
  }

  const setForm = (patch) => {
    if (!editor) return
    const next = typeof patch === 'function' ? patch(editor.form) : { ...editor.form, ...patch }
    if (next.type === 'TRUE_FALSE' && editor.form.type !== 'TRUE_FALSE') {
      next.options = [
        { label: 'True', correct: true },
        { label: 'False', correct: false },
      ]
    }
    setEditor({ ...editor, form: next })
  }

  const correctMode = useMemo(() => {
    if (!editor) return 'single'
    if (editor.form.type === 'MULTIPLE') return 'multiple'
    return 'single'
  }, [editor])

  const hardest = useMemo(() => {
    const rows = [...(report.data?.questions ?? [])]
    rows.sort((a, b) => Number(a.percentCorrect) - Number(b.percentCorrect))
    return rows.slice(0, 5)
  }, [report.data])

  const ready = quiz.data?.readyStatus ?? ''
  const headerChip = statusChip(ready)

  if (quiz.isLoading) {
    return <p className="text-sm text-mute">Loading quiz…</p>
  }
  if (quiz.error) {
    return (
      <p role="alert" className="text-danger">
        {quiz.error.message}
      </p>
    )
  }

  const statusLine =
    (summary?.warnings ?? []).length > 0
      ? (summary.warnings ?? []).join(' · ')
      : ready.split('·').slice(-1)[0]?.trim() || ''

  const published = quiz.data.status === 'PUBLISHED'

  const togglePublish = async () => {
    setBusy(true)
    try {
      const path = published
        ? `/admin/quizzes/${quizId}/unpublish`
        : `/admin/quizzes/${quizId}/publish`
      if (published) {
        const ok = await confirm({
          title: 'Unpublish this quiz?',
          message: 'Students will no longer see it in the course outline.',
          action: 'Unpublish',
          danger: true,
        })
        if (!ok) return
      }
      await api(path, { method: 'POST' })
      await client.invalidateQueries({ queryKey: ['admin-quiz', quizId] })
      await client.invalidateQueries({ queryKey: ['admin-quizzes'] })
      toast(published ? 'Quiz unpublished' : 'Quiz published — students can see it on the course')
    } catch (exception) {
      toast(exception instanceof ApiError ? exception.message : 'Could not update quiz status', 'err')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <AdminBackButton
        label="Back to quizzes"
        onClick={() => navigate(`/admin/quizzes${courseId ? `?course=${courseId}` : ''}`)}
      />
      <header className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-navy sm:text-3xl">{quiz.data.title}</h1>
          <p className="mt-1 text-sm text-mute">
            {isFinal ? 'Final quiz' : 'Module quiz'} · {quiz.data.status}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AdminStatusPill tone={headerChip.tone}>{headerChip.label}</AdminStatusPill>
          <button
            type="button"
            className={published ? btnSecondary : btnPrimary}
            disabled={busy}
            onClick={togglePublish}
          >
            {published ? 'Unpublish' : 'Publish quiz'}
          </button>
        </div>
      </header>

      <div className="mt-6">
      <Tabs
        label="Quiz editor"
        tabs={[
          { id: 'questions', label: 'Questions' },
          { id: 'settings', label: 'Settings' },
          { id: 'results', label: 'Results' },
        ]}
        value={tab}
        onChange={setTab}
      >
        {tab === 'questions' && (
          <div className="grid gap-4">
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btnPrimary} onClick={openNew}>
                Add question
              </button>
              <button type="button" className={btnSecondary} onClick={() => fileRef.current?.click()}>
                Import from Excel
              </button>
              <button
                type="button"
                className={btnSecondary}
                onClick={() => downloadTemplate(quizId).catch(() => toast('Download failed', 'err'))}
              >
                Download template
              </button>
              <input ref={fileRef} type="file" accept=".xlsx" className="sr-only" onChange={(e) => dryRun(e.target.files?.[0])} />
            </div>
            {summary && (
              <p className="text-sm text-mute">
                <strong className="text-navy">{summary.active}</strong> questions · Easy {summary.easy} · Medium{' '}
                {summary.medium} · Hard {summary.hard}
              </p>
            )}
            {statusLine && (
              <p className="text-sm text-mute" role="status">
                {statusLine}
              </p>
            )}
            {showFilters && (
              <div className="grid gap-2 sm:grid-cols-3">
                <select className={fieldClass} value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
                  <option value="">All difficulties</option>
                  <option value="EASY">Easy</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HARD">Hard</option>
                </select>
                <select className={fieldClass} value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="">All statuses</option>
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                </select>
                <input
                  className={fieldClass}
                  placeholder="Search question text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            )}
            {importPreview && (
              <ImportPreview
                importPreview={importPreview}
                busy={busy}
                onCommit={commitImport}
                onDismiss={() => {
                  setImportPreview(null)
                  setImportFile(null)
                }}
              />
            )}
            <ul className={`divide-y divide-line rounded-xl border border-line ${panelClass}`}>
              {questions.length === 0 && !bankQuery.isLoading && (
                <li className="px-4 py-6 text-sm text-mute">No questions yet. Add one or import from Excel.</li>
              )}
              {questions.map((q, index) => (
                <li key={q.id} className="flex items-start gap-3 px-4 py-3">
                  <span className="mt-1 w-6 shrink-0 text-sm font-bold text-mute">{index + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 font-medium text-navy">{q.text}</p>
                    <QuestionMeta q={q} />
                  </div>
                  <QuestionMenu
                    q={q}
                    open={menuId === q.id}
                    onToggle={() => setMenuId(menuId === q.id ? null : q.id)}
                    onClose={() => setMenuId(null)}
                    busy={busy}
                    onEdit={() => openEdit(q.id)}
                    onDuplicate={() => duplicate(q.id)}
                    onToggleStatus={() => toggleStatus(q.id)}
                    onDelete={() => remove(q.id)}
                  />
                </li>
              ))}
            </ul>
          </div>
        )}
        {tab === 'settings' && settingsForm && (
          <div className={`grid gap-4 p-4 ${panelClass}`}>
            <QuizSettingsFields
              value={settingsForm}
              onChange={setSettingsForm}
              inherited={inheritedSettings}
              isFinal={isFinal}
              layout="editor"
            />
            <button type="button" className={btnPrimary} disabled={busy} onClick={saveSettings}>
              Save settings
            </button>
          </div>
        )}
        {tab === 'results' && (
          <div className={`grid gap-4 p-4 ${panelClass}`}>
            {report.isLoading && <p className="text-sm text-mute">Loading report…</p>}
            {report.error && (
              <p role="alert" className="text-sm text-danger">
                {report.error.message}
              </p>
            )}
            {report.data?.summary && (
              <div className="flex flex-wrap gap-4 text-sm">
                <span>
                  Attempts <strong>{report.data.summary.attempts}</strong>
                </span>
                <span>
                  Pass rate{' '}
                  <strong>
                    {report.data.summary.passRate != null ? `${report.data.summary.passRate}%` : '—'}
                  </strong>
                </span>
                <span>
                  Avg score{' '}
                  <strong>
                    {report.data.summary.averagePercent != null ? `${report.data.summary.averagePercent}%` : '—'}
                  </strong>
                </span>
              </div>
            )}
            {(report.data?.recentAttempts ?? []).length > 0 && (
              <>
                <p className={sectionLabel}>Recent attempts</p>
                <ul className="divide-y divide-line rounded-xl border border-line text-sm">
                  {report.data.recentAttempts.map((row) => (
                    <li key={row.attemptId} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                      <span className="min-w-0">
                        <span className="block font-medium text-navy">
                          {row.studentName || row.studentEmail || `Student #${row.userId}`}
                        </span>
                        <span className="text-mute">
                          {row.submittedAt
                            ? String(row.submittedAt).replace('T', ' ').slice(0, 16)
                            : String(row.startedAt ?? '').replace('T', ' ').slice(0, 16)}
                          {row.studentEmail && row.studentName ? ` · ${row.studentEmail}` : ''}
                        </span>
                      </span>
                      <span className="text-right font-semibold text-navy">
                        {row.percent != null ? `${Math.round(Number(row.percent))}%` : '—'}
                        {row.passed ? ' · Passed' : row.status === 'SUBMITTED' ? ' · Not passed' : ` · ${row.status}`}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {hardest.length > 0 && (
              <>
                <p className={sectionLabel}>Hardest questions</p>
                <ul className="divide-y divide-line rounded-xl border border-line text-sm">
                  {hardest.map((row) => (
                    <li key={row.questionId} className="px-4 py-3">
                      <p className="font-medium text-navy">{row.text}</p>
                      <p className="text-mute">
                        {row.percentCorrect}% correct · {row.timesAnswered} answers
                      </p>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {report.data && Number(report.data.summary?.attempts ?? 0) === 0 && (
              <p className="text-sm text-mute">No attempts yet. Results appear here after a student submits this quiz.</p>
            )}
          </div>
        )}
      </Tabs>
      </div>

      {editor && (
        <QuestionDrawer
          editor={editor}
          busy={busy}
          correctMode={correctMode}
          onClose={() => setEditor(null)}
          onSave={saveQuestion}
          setForm={setForm}
        />
      )}
    </div>
  )
}

function QuestionMeta({ q }) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
      <DifficultyChip value={q.difficulty} />
      <span className={q.status === 'ACTIVE' ? 'text-success' : 'text-mute'}>{q.status}</span>
    </div>
  )
}

function QuestionMenu({ open, onToggle, onClose, busy, onEdit, onDuplicate, onToggleStatus, onDelete, q }) {
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return undefined
    const close = (event) => {
      if (!ref.current?.contains(event.target)) onClose()
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open, onClose])
  return (
    <div className="relative shrink-0" ref={ref}>
      <button
        type="button"
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-line text-navy"
        aria-expanded={open}
        aria-label="Question actions"
        onClick={onToggle}
      >
        ⋯
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 z-20 mt-1 w-44 rounded-xl border border-line bg-card p-1 shadow-panel"
        >
          <MenuBtn onClick={onEdit} onClose={onClose}>
            Edit
          </MenuBtn>
          <MenuBtn onClick={onDuplicate} onClose={onClose} disabled={busy}>
            Duplicate
          </MenuBtn>
          <MenuBtn onClick={onToggleStatus} onClose={onClose} disabled={busy}>
            {q.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
          </MenuBtn>
          <MenuBtn onClick={onDelete} onClose={onClose} danger disabled={busy}>
            Delete
          </MenuBtn>
        </div>
      )}
    </div>
  )
}

function MenuBtn({ children, onClick, onClose, danger, disabled }) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      className={`block w-full rounded-lg px-3 py-2.5 text-left text-sm hover:bg-soft ${danger ? 'text-danger' : 'text-ink'}`}
      onClick={() => {
        onClose?.()
        onClick()
      }}
    >
      {children}
    </button>
  )
}

function ImportPreview({ importPreview, busy, onCommit, onDismiss }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-line p-4">
      <p className="mb-2 text-sm text-mute">
        {importPreview.okCount} ok · {importPreview.errorCount} errors
      </p>
      <table className="w-full min-w-[32rem] text-left text-sm">
        <thead>
          <tr className="border-b border-line text-xs uppercase text-mute">
            <th className="px-2 py-2">Row</th>
            <th className="px-2 py-2">Text</th>
            <th className="px-2 py-2">Status</th>
            <th className="px-2 py-2">Errors</th>
          </tr>
        </thead>
        <tbody>
          {(importPreview.rows ?? []).map((row) => (
            <tr key={row.row} className="border-b border-line/70">
              <td className="px-2 py-2">{row.row}</td>
              <td className="max-w-xs truncate px-2 py-2">{row.text}</td>
              <td className="px-2 py-2">{row.status}</td>
              <td className="px-2 py-2 text-danger">{(row.errors ?? []).join('; ')}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-3 flex flex-wrap gap-2">
        {importPreview.errorCount === 0 && (
          <button type="button" className={btnPrimary} disabled={busy} onClick={onCommit}>
            Confirm import
          </button>
        )}
        <button type="button" className={btnSecondary} onClick={onDismiss}>
          Dismiss
        </button>
      </div>
    </div>
  )
}

function QuestionDrawer({ editor, busy, correctMode, onClose, onSave, setForm }) {
  const [explainOpen, setExplainOpen] = useState(Boolean(editor.form.explanation))
  return (
    <>
      <button type="button" className="fixed inset-0 z-40 bg-ink/40" aria-label="Close editor" onClick={onClose} />
      <aside
        className="fixed inset-y-0 right-0 z-50 flex w-full max-w-lg flex-col border-l border-line bg-card shadow-panel"
        aria-label={editor.mode === 'create' ? 'New question' : 'Edit question'}
      >
        <DrawerHeader editor={editor} onClose={onClose} />
        <DrawerBody
          editor={editor}
          correctMode={correctMode}
          explainOpen={explainOpen}
          setExplainOpen={setExplainOpen}
          setForm={setForm}
        />
        <footer className="flex flex-wrap gap-2 border-t border-line p-4">
          <button type="button" className={btnPrimary} disabled={busy} onClick={onSave}>
            Save question
          </button>
          <button type="button" className={btnSecondary} onClick={onClose}>
            Cancel
          </button>
        </footer>
      </aside>
    </>
  )
}

function DrawerHeader({ editor, onClose }) {
  return (
    <header className="flex items-center justify-between border-b border-line px-4 py-3">
      <p className="font-semibold text-navy">{editor.mode === 'create' ? 'New question' : 'Edit question'}</p>
      <button type="button" className="min-h-11 min-w-11 rounded-lg text-navy hover:bg-soft" aria-label="Close" onClick={onClose}>
        ✕
      </button>
    </header>
  )
}

function DrawerBody({ editor, correctMode, explainOpen, setExplainOpen, setForm }) {
  return (
    <div className="flex-1 overflow-y-auto p-4">
      <div className="grid gap-4">
        <label className={labelClass}>
          Type
          <select className={fieldClass} value={editor.form.type} onChange={(e) => setForm({ type: e.target.value })}>
            {TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Question text
          <textarea
            className={`${fieldClass} min-h-24 py-2`}
            value={editor.form.text}
            onChange={(e) => setForm({ text: e.target.value })}
          />
        </label>
        <label className={labelClass}>
          Image media ID (optional)
          <input
            className={fieldClass}
            value={editor.form.imageMediaId ?? ''}
            onChange={(e) => setForm({ imageMediaId: e.target.value === '' ? null : Number(e.target.value) })}
          />
        </label>
        <div className="grid gap-2">
          <p className="text-sm font-medium text-navy">Options</p>
          {editor.form.options.map((opt, index) => (
            <OptionRow
              key={index}
              index={index}
              opt={opt}
              editor={editor}
              correctMode={correctMode}
              setForm={setForm}
            />
          ))}
          {editor.form.type !== 'TRUE_FALSE' && editor.form.options.length < 6 && (
            <button
              type="button"
              className={btnSecondary}
              onClick={() => setForm({ options: [...editor.form.options, { label: '', correct: false }] })}
            >
              Add option
            </button>
          )}
        </div>
        <label className={labelClass}>
          Difficulty
          <select
            className={fieldClass}
            value={editor.form.difficulty}
            onChange={(e) => setForm({ difficulty: e.target.value })}
          >
            <option value="EASY">Easy</option>
            <option value="MEDIUM">Medium</option>
            <option value="HARD">Hard</option>
          </select>
        </label>
        <button
          type="button"
          className="text-left text-sm font-semibold text-navy"
          onClick={() => setExplainOpen((v) => !v)}
        >
          Explanation {explainOpen ? '▾' : '▸'}
        </button>
        {explainOpen && (
          <label className={labelClass}>
            Shown after submit when allowed
            <textarea
              className={`${fieldClass} min-h-20 py-2`}
              value={editor.form.explanation}
              onChange={(e) => setForm({ explanation: e.target.value })}
            />
          </label>
        )}
        <label className={`${labelClass} flex items-center gap-2`}>
          <input
            type="checkbox"
            checked={editor.form.status === 'ACTIVE'}
            onChange={(e) => setForm({ status: e.target.checked ? 'ACTIVE' : 'INACTIVE' })}
          />
          Active in bank
        </label>
      </div>
    </div>
  )
}

function OptionRow({ index, opt, editor, correctMode, setForm }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        className={`${fieldClass} flex-1`}
        value={opt.label}
        disabled={editor.form.type === 'TRUE_FALSE'}
        onChange={(e) =>
          setForm({
            options: editor.form.options.map((row, i) => (i === index ? { ...row, label: e.target.value } : row)),
          })
        }
      />
      <label className="inline-flex min-h-11 items-center gap-2 text-sm">
        <input
          type={correctMode === 'multiple' ? 'checkbox' : 'radio'}
          name="correct-option"
          checked={Boolean(opt.correct)}
          onChange={() => {
            if (correctMode === 'multiple') {
              setForm({
                options: editor.form.options.map((row, i) => (i === index ? { ...row, correct: !row.correct } : row)),
              })
            } else {
              setForm({
                options: editor.form.options.map((row, i) => ({ ...row, correct: i === index })),
              })
            }
          }}
        />
        Correct
      </label>
      {editor.form.type !== 'TRUE_FALSE' && editor.form.options.length > 2 && (
        <button
          type="button"
          className="text-sm text-danger"
          onClick={() => setForm({ options: editor.form.options.filter((_, i) => i !== index) })}
        >
          Remove
        </button>
      )}
    </div>
  )
}