import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError, getAccessToken } from '../../../api/client'
import { useToast } from '../../../shared/components/Toast'
import { btnPrimary, btnSecondary, panelClass, sectionLabel } from './admin.css'
import { QuizSettingsFields, quizSettingsPayload } from './QuizSettingsFields'

const BASE = import.meta.env.VITE_API_URL ?? '/api'

async function downloadTemplate(courseId) {
  const headers = {}
  const token = getAccessToken()
  if (token) headers.Authorization = `Bearer ${token}`
  const response = await fetch(`${BASE}/admin/courses/${courseId}/quiz/import/template`, {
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

export function CourseQuizSection({ courseId }) {
  const toast = useToast()
  const client = useQueryClient()
  const fileRef = useRef(null)
  const [settingsForm, setSettingsForm] = useState(null)
  const [importPreview, setImportPreview] = useState(null)
  const [importFile, setImportFile] = useState(null)
  const [busy, setBusy] = useState(false)

  const global = useQuery({
    queryKey: ['quiz-settings-global'],
    queryFn: () => api('/admin/quiz/settings'),
    retry: false,
  })

  const courseSettings = useQuery({
    queryKey: ['quiz-settings-course', courseId],
    queryFn: () => api(`/admin/courses/${courseId}/quiz/settings`),
    enabled: Boolean(courseId),
  })

  useEffect(() => {
    if (courseSettings.data) setSettingsForm(courseSettings.data)
  }, [courseSettings.data])

  const saveSettings = async () => {
    if (!settingsForm) return
    setBusy(true)
    try {
      const saved = await api(`/admin/courses/${courseId}/quiz/settings`, {
        method: 'PUT',
        body: JSON.stringify(quizSettingsPayload(settingsForm)),
      })
      setSettingsForm(saved)
      client.setQueryData(['quiz-settings-course', courseId], saved)
      toast('Course quiz settings saved')
    } catch (exception) {
      toast(exception instanceof ApiError ? exception.message : 'Save failed', 'err')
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
      const preview = await api(`/admin/courses/${courseId}/quiz/import/dry-run`, { method: 'POST', body })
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
      const result = await api(`/admin/courses/${courseId}/quiz/import`, { method: 'POST', body })
      toast(`Imported ${result.inserted ?? 0} questions`)
      setImportPreview(null)
      setImportFile(null)
    } catch (exception) {
      toast(exception instanceof ApiError ? exception.message : 'Import failed', 'err')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className={`grid gap-4 p-4 ${panelClass}`}>
      <div>
        <p className={sectionLabel}>Course quiz defaults</p>
        <p className="mt-1 text-sm text-mute">
          Applies to all modules unless a module overrides. Global defaults show as inherited hints.
        </p>
      </div>
      {courseSettings.isLoading && <p className="text-sm text-mute">Loading…</p>}
      {settingsForm && (
        <>
          <QuizSettingsFields
            value={settingsForm}
            onChange={setSettingsForm}
            inherited={global.data ?? undefined}
          />
          <button type="button" className={btnPrimary} disabled={busy} onClick={saveSettings}>
            Save course quiz settings
          </button>
        </>
      )}
      <div className="border-t border-line pt-4">
        <p className={sectionLabel}>Bulk import (all modules)</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" className={btnSecondary} onClick={() => downloadTemplate(courseId).catch(() => toast('Download failed', 'err'))}>
            Download template
          </button>
          <button type="button" className={btnSecondary} onClick={() => fileRef.current?.click()}>
            Upload spreadsheet
          </button>
          <input ref={fileRef} type="file" accept=".xlsx" className="sr-only" onChange={(e) => dryRun(e.target.files?.[0])} />
        </div>
        {importPreview && (
          <div className="mt-4 overflow-x-auto">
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
            {importPreview.errorCount === 0 && (
              <button type="button" className={`${btnPrimary} mt-3`} disabled={busy} onClick={commitImport}>
                Confirm import
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  )
}