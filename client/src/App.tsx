import type { ReactNode } from 'react'
import { Link, Route, Routes, useParams } from 'react-router-dom'

import { AppLayout } from './components/layout/AppLayout'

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

function DashboardPage() {
  return (
    <PlaceholderPage
      title="Your meetings"
      description="Your Roomly workspace is ready. Sign in, create or join a meeting, and review past conversations as those features are added."
    >
      <div className="flex flex-wrap gap-3">
        <Link
          to="/login"
          className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90"
        >
          Sign in
        </Link>
        <Link
          to="/register"
          className="rounded-md border border-border-subtle px-4 py-2 text-sm font-medium text-foreground hover:bg-surface-raised"
        >
          Create account
        </Link>
      </div>
      <nav
        aria-label="Page previews"
        className="mt-6 flex flex-wrap gap-4 text-sm"
      >
        <Link
          className="text-secondary underline hover:text-foreground"
          to="/room/demo"
        >
          Preview a meeting room
        </Link>
        <Link
          className="text-secondary underline hover:text-foreground"
          to="/meetings/demo"
        >
          Preview meeting details
        </Link>
      </nav>
    </PlaceholderPage>
  )
}

function LoginPage() {
  return (
    <PlaceholderPage
      title="Sign in"
      description="The sign-in form and session handling are planned for the next step."
    >
      <p className="text-sm text-secondary">
        New to Roomly?{' '}
        <Link
          className="font-medium text-accent hover:underline"
          to="/register"
        >
          Create an account
        </Link>
        .
      </p>
    </PlaceholderPage>
  )
}

function RegisterPage() {
  return (
    <PlaceholderPage
      title="Create your account"
      description="Account registration is planned for the next step."
    >
      <p className="text-sm text-secondary">
        Already have an account?{' '}
        <Link className="font-medium text-accent hover:underline" to="/login">
          Sign in
        </Link>
        .
      </p>
    </PlaceholderPage>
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
        <Route index element={<DashboardPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="room/:code" element={<RoomPage />} />
        <Route path="meetings/:id" element={<MeetingDetailPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
