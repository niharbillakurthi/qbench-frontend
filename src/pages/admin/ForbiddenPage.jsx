import { Link } from 'react-router-dom'
import { AdminPageHeader } from './components/AdminUi'
import { btnSecondary } from './components/admin.css'

export function ForbiddenPage({ title = "You don't have access to this page" }) {
  return (
    <div className="max-w-lg">
      <AdminPageHeader title={title} description="Ask a super admin if you need this area." />
      <Link to="/admin" className={`${btnSecondary} mt-6 inline-flex no-underline`}>
        Back to dashboard
      </Link>
    </div>
  )
}
