export function Container({ className = '', children }) {
  return <div className={`page-gutter mx-auto w-full ${className}`}>{children}</div>
}
