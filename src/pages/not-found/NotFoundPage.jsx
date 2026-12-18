import { ButtonLink } from '../../shared/components/Button'

export default function NotFoundPage() {
  return (
    <div className="page-under-header page-gutter grid min-h-[calc(100svh-var(--site-header-offset))] place-items-center py-10 text-center">
      <div className="grid justify-items-center gap-4">
        <span className="label-signal">404</span>
        <h1 className="text-4xl font-extrabold">This page isn’t on the bench</h1>
        <p className="text-mute">The link may be old or mistyped.</p>
        <ButtonLink to="/">Back to home</ButtonLink>
      </div>
    </div>
  )
}
