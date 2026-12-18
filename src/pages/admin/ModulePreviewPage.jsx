import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { api } from '../../api/client'
import { ShellSkeleton } from '../../shared/components/Skeleton'
import { Blocks } from '../modules/components/Blocks'

export default function ModulePreviewPage() {
  const { courseId, moduleId } = useParams()
  const query = useQuery({
    queryKey: ['module-preview', courseId, moduleId],
    queryFn: () => api(`/admin/courses/${courseId}/modules/${moduleId}/preview`),
  })
  if (query.isLoading) return <ShellSkeleton />
  if (query.error) return <p className="p-6 text-danger">{query.error.message}</p>
  const module = query.data.module
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <Link to={`/admin/courses/${courseId}/modules?module=${module.id}`} className="text-sm font-semibold text-navy">
        Back to editor
      </Link>
      <h1 className="mt-4 font-display text-4xl font-bold text-navy">{module.title}</h1>
      {module.summary && <p className="mt-3 text-lg text-mute">{module.summary}</p>}
      <div className="mt-8 text-lg leading-8">
        <Blocks blocks={module.blocks} slug={module.slug} />
      </div>
    </main>
  )
}