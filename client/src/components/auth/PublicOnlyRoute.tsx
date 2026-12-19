import { Navigate, Outlet, useLocation } from 'react-router-dom'

import { useAuth } from '../../context/AuthContext'

export function PublicOnlyRoute() {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div
        className="flex min-h-40 items-center justify-center text-sm text-secondary"
        role="status"
      >
        Restoring your session...
      </div>
    )
  }

  if (user) {
    const state = location.state as { from?: { pathname?: string } } | null
    const redirectTarget = state?.from?.pathname || '/'
    return <Navigate to={redirectTarget} replace />
  }

  return <Outlet />
}
