import { ApiError } from '../../api/client'
import { PageSkeleton } from './Skeleton'
import NotFoundPage from '../../pages/not-found/NotFoundPage'

export function QueryState({ query, skeleton = <PageSkeleton />, children }) {
  if (query.isLoading) return skeleton
  if (query.error instanceof ApiError && query.error.status === 404) return <NotFoundPage />
  if (query.error) {
    return (
      <div className="page-under-header container-page py-10 sm:py-14">
        <h1 className="text-3xl font-bold">We couldn’t load this page</h1>
        <p className="mt-3 max-w-xl text-mute">{query.error.message}</p>
        <button type="button" className="mt-6 font-semibold text-navy underline" onClick={() => query.refetch()}>
          Try again
        </button>
      </div>
    )
  }
  return children
}
