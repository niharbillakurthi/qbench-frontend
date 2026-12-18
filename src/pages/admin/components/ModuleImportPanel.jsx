import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, ApiError, getAccessToken } from '../../../api/client'
import { useToast } from '../../../shared/components/Toast'
import { btnPrimary, btnSecondary, panelClass, sectionLabel } from './admin.css'

const BASE = import.meta.env.VITE_API_URL ?? '/api'

async function downloadBlob(path, filename) {
  const headers = {}
  const token = getAccessToken()
  if (token) headers.Authorization = `Bearer ${token}`
  const response = await fetch(`${BASE}${path}`, { headers, credentials: 'same-origin' })
  if (!response.ok) throw new Error('Download failed')
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

const ACTION_CLASS = {
  NEW: 'bg-success/15 text-success',
  UPDATE: 'bg-navy/10 text-navy',
  SKIP: 'bg-soft text-mute',
  ERROR: 'bg-danger/15 text-danger',
}

export function ModuleImportPanel({ courseId, open, onClose, onDone }) {
  const toast = useToast()
  const fileRef = useRef(null)
  const [mode, setMode] = useState('ADD_ONLY')
  const [importValidOnly, setImportValidOnly] = useState(false)
  const [importFile, setImportFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)

  if (!open) return null

  const reset = () => {
    setImportFile(null)
    setPreview(null)
    setResult(null)
    setImportValidOnly(false)
    setMode('ADD_ONLY')
  }

  const close = () => {
    reset()
    onClose?.()
  }

  const dryRun = async (file) => {
    if (!file) return
    setImportFile(file)
    setResult(null)
    const body = new FormData()
    body.append('file', file)
    try {
      const data = await api(`/admin/courses/${courseId}/modules/import/dry-run?mode=${mode}`, {
        method: 'POST',
        body,
      })
      setPreview(data)
    } catch (exception) {
      toast(exception instanceof ApiError ? exception.message : 'Preview failed', 'err')
    }
  }

  const confirm = async () => {
    if (!importFile) return
    setBusy(true)
    try {
      const body = new FormData()
      body.append('file', importFile)
      const params = new URLSearchParams({ mode })
      if (importValidOnly) params.set('importValidOnly', 'true')
      const data = await api(`/admin/courses/${courseId}/modules/import?${params}`, { method: 'POST', body })
      setResult(data)
      setPreview(null)
      toast(`Created ${data.created ?? 0}, updated ${data.updated ?? 0}, skipped ${data.skipped ?? 0}`)
      onDone?.()
    } catch (exception) {
      toast(exception instanceof ApiError ? exception.message : 'Import failed', 'err')
    } finally {
      setBusy(false)
    }
  }

  const summary = preview?.summary
  const errorCount = summary?.errorCount ?? 0
  const canConfirm = preview && (errorCount === 0 || importValidOnly)

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4" role="dialog" aria-modal="true">
      <div
        className={`flex max-h-[90vh] w-full max-w-3xl flex-col gap-4 overflow-hidden p-4 ${panelClass}`}
      >
        <div className="flex shrink-0 items-start justify-between gap-3">
          <div>
            <p className={sectionLabel}>Import modules</p>
            <p className="mt-1 text-sm text-mute">Upload an Excel or CSV file using the template columns.</p>
          </div>
          <button type="button" className="text-mute" onClick={close} aria-label="Close">
            ✕
          </button>
        </div>

        {!result && (
          <>
            <div className="flex shrink-0 flex-wrap gap-2">
              <button
                type="button"
                className={btnSecondary}
                onClick={() =>
                  downloadBlob(
                    `/admin/courses/${courseId}/modules/import/template`,
                    'modules-import-template.xlsx'
                  ).catch(() => toast('Download failed', 'err'))
                }
              >
                Download template
              </button>
              <button
                type="button"
                className={btnSecondary}
                onClick={() =>
                  downloadBlob(`/admin/courses/${courseId}/modules/import/export`, 'modules-export.xlsx').catch(() =>
                    toast('Export failed', 'err')
                  )
                }
              >
                Export modules
              </button>
              <button type="button" className={btnSecondary} onClick={() => fileRef.current?.click()}>
                Upload file
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".xlsx,.csv"
                className="sr-only"
                onChange={(event) => dryRun(event.target.files?.[0])}
              />
            </div>

            <fieldset className="grid shrink-0 gap-2 text-sm">
              <legend className="sr-only">Import mode</legend>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="import-mode"
                  checked={mode === 'ADD_ONLY'}
                  onChange={() => setMode('ADD_ONLY')}
                />
                Add only (skip existing)
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="import-mode"
                  checked={mode === 'UPSERT'}
                  onChange={() => setMode('UPSERT')}
                />
                Upsert (update existing)
              </label>
            </fieldset>

            {preview && (
              <>
                <p className="shrink-0 text-sm text-mute">
                  {summary?.newCount ?? 0} new · {summary?.updateCount ?? 0} update · {summary?.skipCount ?? 0}{' '}
                  skip · {errorCount} errors
                </p>
                {(preview.warnings ?? []).length > 0 && (
                  <ul className="max-h-24 shrink-0 overflow-y-auto rounded-xl bg-soft px-3 py-2 text-xs text-warning">
                    {preview.warnings.map((warning) => (
                      <li key={warning}>{warning}</li>
                    ))}
                  </ul>
                )}
                <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain pr-1 text-sm">
                  {(preview.rows ?? []).map((row) => (
                    <li
                      key={row.rowNumber}
                      className="flex flex-wrap items-center gap-2 rounded-lg border border-line/70 px-2 py-1.5"
                      style={{ paddingLeft: `${8 + (row.depth ?? 0) * 16}px` }}
                    >
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${ACTION_CLASS[row.action] ?? 'bg-soft text-mute'}`}
                      >
                        {row.action}
                      </span>
                      <span className="font-semibold text-navy">{row.moduleNumber}</span>
                      <span className="min-w-0 flex-1 truncate">{row.title}</span>
                      {(row.errors ?? []).length > 0 && (
                        <span className="text-xs text-danger">{(row.errors ?? []).join('; ')}</span>
                      )}
                    </li>
                  ))}
                </ul>
                <div className="flex shrink-0 flex-col gap-3 border-t border-line pt-3">
                  {errorCount > 0 && (
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={importValidOnly}
                        onChange={(event) => setImportValidOnly(event.target.checked)}
                      />
                      Import valid rows only
                    </label>
                  )}
                  <button type="button" className={btnPrimary} disabled={busy || !canConfirm} onClick={confirm}>
                    Confirm import
                  </button>
                </div>
              </>
            )}
          </>
        )}

        {result && (
          <div className="grid gap-3">
            <p className="text-sm text-ink">
              Import finished: {result.created ?? 0} created, {result.updated ?? 0} updated, {result.skipped ?? 0}{' '}
              skipped.
            </p>
            <div className="flex flex-wrap gap-2">
              <Link to={`/admin/courses/${courseId}/modules`} className={`${btnSecondary} no-underline`} onClick={close}>
                Open modules
              </Link>
              <Link to="/admin/quizzes" className={`${btnSecondary} no-underline`} onClick={close}>
                Go to Quizzes
              </Link>
              <button type="button" className={btnPrimary} onClick={close}>
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}