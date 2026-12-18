// Loading placeholders. Each one mirrors the layout it stands in for, so the page does not jump when data arrives.

function Bone({ className = '' }) {
  return <div aria-hidden="true" className={`animate-pulse rounded bg-soft ${className}`} />
}

function Busy({ children, className = '' }) {
  return (
    <div role="status" aria-busy="true" aria-label="Loading" className={className}>
      {children}
    </div>
  )
}

/** Any public page that is still loading. Sits below the fixed 96px header. */
export function PageSkeleton() {
  return (
    <Busy className="page-under-header container-page pb-12 pt-10">
      <Bone className="h-4 w-40" />
      <Bone className="mt-4 h-10 w-2/3" />
      <Bone className="mt-3 h-5 w-1/2" />
      <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <Bone key={index} className="h-40 rounded-2xl" />
        ))}
      </div>
    </Busy>
  )
}

/** The course overview: dark banner, then the module rows. */
export function CourseSkeleton() {
  return (
    <Busy className="bg-card">
      <div className="page-under-header bg-shell">
        <div className="container-page py-10 sm:py-14">
          <div className="h-3 w-16 animate-pulse rounded bg-white/15" />
          <div className="mt-4 h-10 w-72 max-w-full animate-pulse rounded bg-white/15" />
          <div className="mt-4 h-5 w-96 max-w-full animate-pulse rounded bg-white/10" />
          <div className="mt-8 h-11 w-40 animate-pulse bg-white/15" />
        </div>
      </div>
      <div className="container-page py-10">
        <Bone className="h-7 w-48" />
        <div className="mt-5 border-t border-line">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="flex items-center gap-4 border-b border-line py-4">
              <Bone className="h-6 w-6 flex-none rounded-full" />
              <div className="grid flex-1 gap-2">
                <Bone className="h-4 w-1/3" />
                <Bone className="h-3 w-2/3" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </Busy>
  )
}

/** One module: course menu on the left, lesson on the right. */
export function LessonSkeleton() {
  return (
    <Busy className="page-under-header bg-card">
      <div className="grid lg:grid-cols-[280px_minmax(0,1fr)]">
        <div className="hidden border-r border-line bg-surface p-5 lg:block">
          <Bone className="h-3 w-16" />
          <Bone className="mt-3 h-6 w-40" />
          <Bone className="mt-5 h-1 w-full" />
          <div className="mt-6 grid gap-3">
            {Array.from({ length: 5 }, (_, index) => (
              <Bone key={index} className="h-9 w-full" />
            ))}
          </div>
        </div>
        <div className="px-5 py-8 sm:px-8 lg:px-10">
          <Bone className="h-4 w-56" />
          <Bone className="mt-6 h-6 w-24" />
          <Bone className="mt-4 h-10 w-2/3" />
          <Bone className="mt-4 h-5 w-full max-w-xl" />
          <Bone className="mt-8 aspect-video w-full max-w-[1040px]" />
          <Bone className="mt-8 h-4 w-full max-w-xl" />
          <Bone className="mt-3 h-4 w-5/6 max-w-xl" />
        </div>
      </div>
    </Busy>
  )
}

/** Admin pages and the session check: dark menu plus a content area. */
export function ShellSkeleton() {
  return (
    <Busy className="min-h-svh bg-surface md:pl-64">
      <div className="fixed inset-y-0 left-0 hidden w-64 bg-shell p-5 md:block">
        <div className="h-3 w-20 animate-pulse rounded bg-white/15" />
        <div className="mt-3 h-5 w-36 animate-pulse rounded bg-white/15" />
        <div className="mt-8 grid gap-3">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="h-8 animate-pulse rounded bg-white/10" />
          ))}
        </div>
      </div>
      <div className="h-14 border-b border-line bg-card" />
      <div className="p-6">
        <Bone className="h-8 w-48" />
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <Bone key={index} className="h-24 rounded-xl" />
          ))}
        </div>
        <Bone className="mt-8 h-48 rounded-xl" />
      </div>
    </Busy>
  )
}

/** Compact row list used by Students / Enquiries / Media. */
export function AdminListSkeleton({ rows = 6 }) {
  return (
    <Busy className="divide-y divide-line">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="grid gap-2 px-4 py-3.5">
          <Bone className="h-4 w-2/5" />
          <Bone className="h-3 w-3/5" />
          <Bone className="h-3 w-1/4" />
        </div>
      ))}
    </Busy>
  )
}

/** Right-hand detail pane while a row loads. */
export function AdminDetailSkeleton() {
  return (
    <Busy className="grid gap-3 p-4">
      <Bone className="h-7 w-1/2" />
      <Bone className="h-4 w-3/4" />
      <div className="mt-2 flex flex-wrap gap-2">
        <Bone className="h-10 w-28 rounded-xl" />
        <Bone className="h-10 w-24 rounded-xl" />
        <Bone className="h-10 w-28 rounded-xl" />
      </div>
      <Bone className="mt-3 h-28 w-full rounded-xl" />
      <Bone className="h-24 w-full rounded-xl" />
    </Busy>
  )
}

/** Full-width table placeholder (dashboard, audit). */
export function AdminTableSkeleton({ rows = 5 }) {
  return (
    <Busy className="overflow-hidden rounded-2xl border border-line bg-card">
      <div className="border-b border-line bg-soft/40 px-4 py-3">
        <Bone className="h-3 w-40" />
      </div>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-3 border-b border-line px-4 py-3.5 last:border-0">
          <Bone className="h-4 w-1/4" />
          <Bone className="hidden h-4 w-1/5 sm:block" />
          <Bone className="h-4 flex-1" />
        </div>
      ))}
    </Busy>
  )
}

/** Card grid for dashboard tiles / courses catalogue. */
export function AdminCardsSkeleton({ count = 3, className = 'mt-6 grid gap-3 sm:grid-cols-3' }) {
  return (
    <Busy className={className}>
      {Array.from({ length: count }, (_, index) => (
        <Bone key={index} className="h-28 rounded-2xl" />
      ))}
    </Busy>
  )
}

/** Settings and other single-column forms. */
export function AdminFormSkeleton() {
  return (
    <Busy className="grid max-w-xl gap-4">
      <Bone className="h-8 w-48" />
      <Bone className="h-11 w-full rounded-xl" />
      <Bone className="h-11 w-full rounded-xl" />
      <Bone className="h-11 w-full rounded-xl" />
      <Bone className="h-24 w-full rounded-xl" />
      <Bone className="mt-2 h-11 w-36 rounded-xl" />
    </Busy>
  )
}
