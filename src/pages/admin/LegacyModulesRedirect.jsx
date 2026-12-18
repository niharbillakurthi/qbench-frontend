import { useQuery } from '@tanstack/react-query'
import { Navigate, useSearchParams } from 'react-router-dom'
import { api } from '../../api/client'

/** Old /admin/modules URLs → Q Bench course modules workspace. */
export function LegacyModulesRedirect() {
  const [params] = useSearchParams()
  const module = params.get('module')
  const courses = useQuery({
    queryKey: ['admin-courses', 'active'],
    queryFn: () => api('/admin/courses'),
  })
  if (courses.isLoading) {
    return <div className="h-40 animate-pulse rounded-xl bg-soft" aria-busy="true" />
  }
  const qbench =
    courses.data?.find((course) => course.slug === 'q-bench') ??
    courses.data?.find((course) => course.slug === 'qbench')
  if (!qbench) return <Navigate to="/admin/courses" replace />
  const suffix = module ? `?module=${encodeURIComponent(module)}` : ''
  return <Navigate to={`/admin/courses/${qbench.id}/modules${suffix}`} replace />
}