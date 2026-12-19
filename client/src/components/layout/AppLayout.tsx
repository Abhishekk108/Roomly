import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'

import { useAuth } from '../../context/AuthContext'

export function AppLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-screen bg-primary text-foreground">
      <header className="border-b border-border-subtle bg-surface">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-4 py-3 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="text-lg font-semibold tracking-wide text-foreground"
          >
            Roomly
          </Link>
          <nav
            aria-label="Main navigation"
            className="flex items-center gap-2 sm:gap-4"
          >
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `rounded-md px-3 py-2 text-sm font-medium ${
                  isActive
                    ? 'bg-surface-raised text-foreground'
                    : 'text-secondary hover:text-foreground'
                }`
              }
            >
              Dashboard
            </NavLink>
            <details className="relative">
              <summary className="cursor-pointer rounded-md px-3 py-2 text-sm font-medium text-secondary hover:text-foreground">
                {user ? user.name : 'Account'}
              </summary>
              <div className="absolute right-0 z-10 mt-2 grid min-w-40 gap-1 rounded-md border border-border-subtle bg-surface p-2 shadow-lg">
                {user ? (
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="rounded px-3 py-2 text-left text-sm text-foreground hover:bg-surface-raised"
                  >
                    Sign out
                  </button>
                ) : (
                  <>
                    <Link
                      to="/login"
                      className="rounded px-3 py-2 text-sm text-foreground hover:bg-surface-raised"
                    >
                      Sign in
                    </Link>
                    <Link
                      to="/register"
                      className="rounded px-3 py-2 text-sm text-foreground hover:bg-surface-raised"
                    >
                      Create account
                    </Link>
                  </>
                )}
              </div>
            </details>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  )
}
