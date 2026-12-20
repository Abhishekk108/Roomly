import type { ReactNode } from 'react'
import { Link, Route, Routes, useParams } from 'react-router-dom'

import { AppLayout } from './components/layout/AppLayout'
import { ProtectedRoute } from './components/auth/ProtectedRoute'
import { PublicOnlyRoute } from './components/auth/PublicOnlyRoute'
import { LoginPage, RegisterPage } from './pages/AuthPages'
import { DashboardPage } from './pages/DashboardPage'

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

  return (
    <PlaceholderPage
      title="Meeting room"
      description="The meeting room will be connected to the existing WebRTC experience in a later step."
    >
      <p className="text-sm text-secondary">
        Room code: <span className="font-mono text-foreground">{code}</span>
      </p>
    </PlaceholderPage>
  )
}

function MeetingDetailPage() {
  const { id } = useParams<{ id: string }>()

  return (
    <PlaceholderPage
      title="Meeting details"
      description="Transcript, summary, action items, chat history, and meeting-scoped Ask AI will be added in a later step."
    >
      <p className="text-sm text-secondary">
        Meeting ID: <span className="font-mono text-foreground">{id}</span>
      </p>
    </PlaceholderPage>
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
