import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from '../../api/client'
import { useToast } from '../../shared/components/Toast'
import { btnPrimary, btnSecondary, fieldClass, labelClass, panelClass } from '../admin/components/admin.css'
import { AdminPageHeader } from '../admin/components/AdminUi'

export function CollegeDashboardPage() {
  const toast = useToast()
  const client = useQueryClient()
  const [request, setRequest] = useState({ extraSeats: '10', message: '' })

  const dash = useQuery({
    queryKey: ['college-dashboard'],
    queryFn: () => api('/college/dashboard'),
  })

  const askSeats = useMutation({
    mutationFn: (body) =>
      api('/college/seat-requests', { method: 'POST', body: JSON.stringify(body) }),
    onSuccess: () => {
      toast('Seat request sent')
      setRequest({ extraSeats: '10', message: '' })
      client.invalidateQueries({ queryKey: ['college-dashboard'] })
    },
    onError: (error) => toast(error instanceof ApiError ? error.message : 'Request failed', 'err'),
  })

  const data = dash.data
  const licence = data?.licence ?? data?.licences?.[0]
  const locked =
    licence &&
    (licence.status !== 'ACTIVE' || licence.expired || Boolean(licence.banner))

  return (
    <div>
      <AdminPageHeader
        title="Dashboard"
        description="Your college licence, seats, and class snapshot."
      />
      {dash.isLoading && <p className="mt-6 text-sm text-mute">Loading…</p>}
      {dash.isError && (
        <p role="alert" className="mt-6 text-sm text-danger">
          {dash.error instanceof ApiError ? dash.error.message : 'Could not load dashboard'}
        </p>
      )}
      {data && (
        <div className="mt-6 grid gap-4">
          {locked && (
            <div className="rounded-2xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
              {licence.banner ||
                `This licence is ${licence.status === 'SUSPENDED' ? 'suspended' : 'expired'}. Students cannot access the course. You can still view reports.`}
            </div>
          )}
          {licence && (
            <div className={`p-5 ${panelClass}`}>
              <p className="text-xs font-bold tracking-wide text-mute uppercase">Licence</p>
              <h2 className="mt-1 font-display text-xl font-bold text-navy">{licence.courseTitle}</h2>
              <p className="mt-3 text-sm text-ink">
                <span className="font-semibold">
                  {licence.seatsUsed} of {licence.seatsTotal} seats used
                </span>
                {' · '}
                {licence.seatsLeft} left
              </p>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-soft">
                <div
                  className="h-full rounded-full bg-navy"
                  style={{
                    width: `${Math.min(100, (100 * licence.seatsUsed) / Math.max(1, licence.seatsTotal))}%`,
                  }}
                />
              </div>
              <p className="mt-3 text-sm text-mute">
                Expires {licence.expiresAt ? String(licence.expiresAt).slice(0, 10) : '—'} ·{' '}
                {licence.status}
              </p>
              {!locked && (
                <form
                  className="mt-5 grid gap-2 sm:grid-cols-[8rem_1fr_auto]"
                  onSubmit={(event) => {
                    event.preventDefault()
                    askSeats.mutate({
                      licenceId: licence.licenceId ?? licence.id,
                      extraSeats: Number(request.extraSeats),
                      message: request.message.trim() || null,
                    })
                  }}
                >
                  <label className={labelClass}>
                    Extra seats
                    <input
                      className={fieldClass}
                      type="number"
                      min={1}
                      max={10000}
                      required
                      value={request.extraSeats}
                      onChange={(event) =>
                        setRequest({ ...request, extraSeats: event.target.value })
                      }
                    />
                  </label>
                  <label className={labelClass}>
                    Message
                    <input
                      className={fieldClass}
                      value={request.message}
                      onChange={(event) => setRequest({ ...request, message: event.target.value })}
                    />
                  </label>
                  <button type="submit" className={`${btnPrimary} self-end`} disabled={askSeats.isPending}>
                    Request more seats
                  </button>
                </form>
              )}
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Active students', data.stats?.activeStudents],
              ['Average progress', data.stats?.averageProgress != null ? `${data.stats.averageProgress}%` : '—'],
              ['Quiz pass rate', data.stats?.quizPassRate != null ? `${data.stats.quizPassRate}%` : '—'],
              ['Completions', data.stats?.completions],
            ].map(([label, value]) => (
              <div key={label} className={`p-4 ${panelClass}`}>
                <p className="text-xs font-bold tracking-wide text-mute uppercase">{label}</p>
                <p className="mt-2 font-display text-2xl font-bold text-navy">{value ?? '—'}</p>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <a href="/college/students" className={`${btnSecondary} no-underline`}>
              Manage students
            </a>
            <a href="/college/reports" className={`${btnSecondary} no-underline`}>
              View reports
            </a>
          </div>
        </div>
      )}
    </div>
  )
}
