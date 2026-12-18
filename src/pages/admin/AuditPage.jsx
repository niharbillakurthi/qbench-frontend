import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../../api/client'
import { AdminTableSkeleton } from '../../shared/components/Skeleton'
import { AdminEmpty, AdminPageHeader } from './components/AdminUi'
import { btnSecondary, panelClass } from './components/admin.css'

export function AuditPage() {
  const [page, setPage] = useState(0)
  const query = useQuery({ queryKey: ['audit', page], queryFn: () => api(`/admin/audit-log?page=${page}`) })
  const data = query.data
  return (
    <div>
      <AdminPageHeader title="Audit log" description="Recent admin actions across the platform." />
      {query.isLoading && (
        <div className="mt-6">
          <AdminTableSkeleton rows={8} />
        </div>
      )}
      {query.error && (
        <p role="alert" className="mt-6 text-danger">
          {query.error.message}
        </p>
      )}
      {data && (
        <>
          <ul className={`mt-6 divide-y divide-line sm:hidden ${panelClass}`}>
            {data.items.length === 0 && <AdminEmpty>No admin actions yet.</AdminEmpty>}
            {data.items.map((item) => (
              <li key={item.id} className="grid gap-1.5 px-4 py-3.5 text-sm">
                <p className="font-semibold text-navy">{item.action}</p>
                <p className="text-mute">
                  {item.actorEmail} · {String(item.createdAt).replace('T', ' ').slice(0, 19)}
                </p>
                <p className="text-mute">
                  {item.entity} {item.entityId ?? ''}
                </p>
                <pre className="overflow-x-auto rounded-xl bg-soft/60 p-2 font-mono text-[11px] text-mute whitespace-pre-wrap">
                  {JSON.stringify(item.after ?? item.before ?? {}, null, 0)}
                </pre>
              </li>
            ))}
          </ul>
          <div className={`mt-6 hidden overflow-x-auto sm:block ${panelClass}`}>
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-soft/50 text-ink">
                <tr>
                  {['When', 'Who', 'Action', 'Entity', 'Details'].map((heading) => (
                    <th key={heading} className="px-3 py-3 font-semibold">
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.items.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-3 py-6 text-mute">
                      No admin actions yet.
                    </td>
                  </tr>
                )}
                {data.items.map((item) => (
                  <tr key={item.id} className="border-t border-line align-top">
                    <td className="px-3 py-3 text-mute">{String(item.createdAt).replace('T', ' ').slice(0, 19)}</td>
                    <td className="px-3 py-3">{item.actorEmail}</td>
                    <td className="px-3 py-3 font-semibold">{item.action}</td>
                    <td className="px-3 py-3">
                      {item.entity} {item.entityId ?? ''}
                    </td>
                    <td className="px-3 py-3 font-mono text-xs text-mute">
                      {JSON.stringify(item.after ?? item.before ?? {})}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
            <button
              type="button"
              className={btnSecondary}
              disabled={page === 0}
              onClick={() => setPage((value) => value - 1)}
            >
              Previous
            </button>
            <span className="text-mute">
              Page {data.page + 1} of {Math.max(1, Math.ceil(data.total / data.size))}
            </span>
            <button
              type="button"
              className={btnSecondary}
              disabled={(page + 1) * data.size >= data.total}
              onClick={() => setPage((value) => value + 1)}
            >
              Next
            </button>
          </div>
        </>
      )}
    </div>
  )
}
