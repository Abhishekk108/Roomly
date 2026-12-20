import type { ReactNode } from 'react'
import { Link, Route, Routes, useParams } from 'react-router-dom'

import { AppLayout } from './components/layout/AppLayout'
import { ProtectedRoute } from './components/auth/ProtectedRoute'
import { PublicOnlyRoute } from './components/auth/PublicOnlyRoute'
import { LoginPage, RegisterPage } from './pages/AuthPages'
import { DashboardPage } from './pages/DashboardPage'
import { MeetingDetailPage } from './pages/MeetingDetailPage'
import { MeetingRoom } from './features/webrtc/MeetingRoom'
import { useAuth } from './context/useAuth'
import { ErrorBoundary } from './components/feedback/ErrorBoundary'

type PlaceholderPageProps = {
  title: string
  description: string
  children?: ReactNode
}

function PlaceholderPage({
  title,
  description,
  children,
}: PlaceholderPageProps) {
  return (
    <section className="space-y-6">
      <header className="space-y-3">
        <p className="text-sm font-medium uppercase tracking-wide text-accent">
          Roomly
        </p>
        <h1 className="text-3xl font-semibold text-foreground">{title}</h1>
        <p className="max-w-2xl text-base leading-7 text-secondary">
          {description}
        </p>
      </header>
      {children && (
        <div className="rounded-lg border border-border-subtle bg-surface p-6">
          {children}
        </div>
      )}
    </section>
  )
}

function RoomPage() {
  const { code } = useParams<{ code: string }>()
  const { token, user } = useAuth()

  if (!code || !token || !user) return null
  return (
    <ErrorBoundary title="The meeting room stopped unexpectedly">
      <MeetingRoom roomCode={code} token={token} currentUserId={user.id} />
    </ErrorBoundary>
  )
}

function NotFoundPage() {
  return (
    <PlaceholderPage
      title="Page not found"
      description="That Roomly page does not exist."
    >
      <Link to="/" className="text-sm font-medium text-accent hover:underline">
        Return to dashboard
      </Link>
    </PlaceholderPage>
  )
}

export function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route element={<PublicOnlyRoute />}>
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
        </Route>
        <Route element={<ProtectedRoute />}>
          <Route index element={<DashboardPage />} />
          <Route path="room/:code" element={<RoomPage />} />
          <Route path="meetings/:id" element={<MeetingDetailPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
