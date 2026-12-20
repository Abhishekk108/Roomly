import { FormEvent, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { ApiError, apiRequest } from '../services/api'
import { useToast } from '../components/feedback/toast-context'

type MeetingStatus = 'scheduled' | 'active' | 'ended'

type Meeting = {
  id: string
  room_code: string
  title: string
  host_id: string
  participant_ids: string[]
  status: MeetingStatus
  created_at: string
}

async function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text)
    return
  }

  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  textarea.select()
  document.execCommand('copy')
  textarea.remove()
}

export function DashboardPage() {
  const navigate = useNavigate()
  const { notify } = useToast()
  const [meetings, setMeetings] = useState<Meeting[]>([])
  const [loadingMeetings, setLoadingMeetings] = useState(true)
  const [meetingError, setMeetingError] = useState('')

  const [createOpen, setCreateOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState('')

  const [joinCode, setJoinCode] = useState('')
  const [joining, setJoining] = useState(false)
  const [joinError, setJoinError] = useState('')
  const [copiedCode, setCopiedCode] = useState('')
  const [askQuestion, setAskQuestion] = useState('')
  const [askAnswer, setAskAnswer] = useState('')
  const [asking, setAsking] = useState(false)

  async function loadMeetings() {
    setLoadingMeetings(true)
    setMeetingError('')
    try {
      setMeetings(await apiRequest<Meeting[]>('/api/meetings'))
    } catch (caughtError) {
      setMeetingError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Unable to load meetings.',
      )
    } finally {
      setLoadingMeetings(false)
    }
  }

  useEffect(() => {
    void loadMeetings()
  }, [])

  useEffect(() => {
    if (!createOpen) return
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setCreateOpen(false)
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [createOpen])

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setCreateError('')
    setCreating(true)
    try {
      const room = await apiRequest<Meeting>('/api/rooms', {
        method: 'POST',
        body: { title: title.trim() || 'Untitled meeting' },
      })
      setCreateOpen(false)
      setTitle('')
      notify('Meeting room created', 'success')
      navigate(`/room/${room.room_code}`)
    } catch (caughtError) {
      setCreateError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Unable to create the meeting.',
      )
    } finally {
      setCreating(false)
    }
  }

  async function handleJoin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const code = joinCode.trim().toUpperCase()
    setJoinCode(code)
    setJoinError('')

    if (!code) {
      setJoinError('Enter a room code.')
      return
    }

    setJoining(true)
    try {
      const room = await apiRequest<Meeting>(`/api/rooms/${code}`)
      if (room.status === 'ended') {
        throw new ApiError('This meeting has already ended', 409)
      }
      await apiRequest<Meeting>(`/api/rooms/${code}/join`, {
        method: 'POST',
      })
      navigate(`/room/${code}`)
    } catch (caughtError) {
      if (caughtError instanceof ApiError && caughtError.status === 404) {
        setJoinError('That room code was not found.')
      } else if (caughtError instanceof ApiError && caughtError.status === 409) {
        setJoinError('This meeting has already ended.')
      } else if (caughtError instanceof ApiError && caughtError.status === 0) {
        setJoinError(caughtError.message)
      } else {
        setJoinError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Unable to join the meeting.',
        )
      }
    } finally {
      setJoining(false)
    }
  }

  async function handleCopy(code: string) {
    const link = `${window.location.origin}/room/${code}`
    try {
      await copyText(link)
      setCopiedCode(code)
      notify('Room link copied', 'success')
      window.setTimeout(() => setCopiedCode(''), 1800)
    } catch {
      setJoinError('Unable to copy the room link.')
    }
  }

  async function handleAsk(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!askQuestion.trim()) return
    setAsking(true)
    setAskAnswer('')
    try {
      const result = await apiRequest<{ answer: string }>(
        '/api/ai/ask',
        {
          method: 'POST',
          body: { query: askQuestion.trim(), meeting_id: null },
        },
      )
      setAskAnswer(result.answer)
    } catch (caughtError) {
      setAskAnswer(
        caughtError instanceof Error
          ? caughtError.message
          : 'Unable to ask AI.',
      )
    } finally {
      setAsking(false)
    }
  }

  return (
    <section className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium uppercase tracking-wide text-accent">
            Meetings
          </p>
          <h1 className="mt-2 text-3xl font-semibold text-foreground">
            Your workspace
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90"
        >
          New meeting
        </button>
      </header>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-border-subtle bg-surface p-5">
          <h2 className="text-lg font-semibold">Start a meeting</h2>
          <p className="mt-1 text-sm text-secondary">
            Create a room and invite teammates with a shareable link.
          </p>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="mt-5 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90"
          >
            Create room
          </button>
        </div>

        <form
          onSubmit={handleJoin}
          className="rounded-lg border border-border-subtle bg-surface p-5"
        >
          <h2 className="text-lg font-semibold">Join with code</h2>
          {joinError && (
            <div
              className="mt-3 rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200"
              role="alert"
            >
              {joinError}
            </div>
          )}
          <div className="mt-3 flex gap-2">
            <input
              aria-label="Room code"
              value={joinCode}
              onChange={(event) =>
                setJoinCode(event.target.value.toUpperCase())
              }
              placeholder="ABC12345"
              maxLength={8}
              className="min-w-0 flex-1 rounded-md border border-border-subtle bg-primary px-3 py-2 font-mono text-foreground outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
            />
            <button
              type="submit"
              disabled={joining}
              className="rounded-md border border-border-subtle px-4 py-2 text-sm font-medium text-foreground hover:bg-surface-raised disabled:opacity-60"
            >
              {joining ? 'Joining...' : 'Join'}
            </button>
          </div>
        </form>
      </div>

      <form
        onSubmit={handleAsk}
        className="rounded-lg border border-border-subtle bg-surface p-5"
      >
        <h2 className="text-lg font-semibold">Ask AI across meetings</h2>
        <p className="mt-1 text-sm text-secondary">
          Search your meeting history for decisions, answers, and action items.
        </p>
        <div className="mt-3 flex gap-2">
          <input
            value={askQuestion}
            onChange={(event) => setAskQuestion(event.target.value)}
            placeholder="What did we decide?"
            className="min-w-0 flex-1 rounded-md border border-border-subtle bg-primary px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
          />
          <button
            type="submit"
            disabled={!askQuestion.trim() || asking}
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
          >
            {asking ? 'Asking...' : 'Ask'}
          </button>
        </div>
        {askAnswer && (
          <p className="mt-4 rounded-md border border-border-subtle bg-primary p-3 text-sm leading-6">
            {askAnswer}
          </p>
        )}
      </form>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Past meetings</h2>
        {loadingMeetings ? (
          <div className="grid gap-3">
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="h-20 animate-pulse rounded-lg bg-surface-raised"
                role="status"
                aria-label="Loading meeting"
              />
            ))}
          </div>
        ) : meetingError ? (
          <div
            className="rounded-lg border border-red-500/40 bg-red-500/10 p-6 text-sm text-red-200"
            role="alert"
          >
            {meetingError}
          </div>
        ) : meetings.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border-subtle bg-surface p-8 text-center">
            <p className="font-medium">No past meetings yet</p>
            <p className="mt-1 text-sm text-secondary">
              Create or join a meeting to see it here.
            </p>
          </div>
        ) : (
          <div className="grid gap-3">
            {meetings.map((meeting) => (
              <article
                key={meeting.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border-subtle bg-surface p-4"
              >
                <div>
                  <h3 className="font-medium">{meeting.title}</h3>
                  <p className="mt-1 text-sm text-secondary">
                    {new Date(meeting.created_at).toLocaleString()} ·{' '}
                    <span className="capitalize">{meeting.status}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopy(meeting.room_code)}
                    className="rounded-md border border-border-subtle px-3 py-2 text-sm text-foreground hover:bg-surface-raised"
                  >
                    {copiedCode === meeting.room_code
                      ? 'Link copied'
                      : 'Copy link'}
                  </button>
                  {meeting.status !== 'ended' ? (
                    <Link
                      to={`/room/${meeting.room_code}`}
                      className="rounded-md border border-border-subtle px-3 py-2 text-sm font-medium text-foreground hover:bg-surface-raised"
                    >
                      Open
                    </Link>
                  ) : (
                    <Link
                      to={`/meetings/${meeting.id}`}
                      className="rounded-md border border-border-subtle px-3 py-2 text-sm font-medium text-foreground hover:bg-surface-raised"
                    >
                      Details
                    </Link>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {createOpen && (
        <div
          className="fixed inset-0 z-20 flex items-center justify-center bg-black/70 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setCreateOpen(false)
          }}
        >
          <form
            onSubmit={handleCreate}
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-room-title"
            className="w-full max-w-md space-y-4 rounded-lg border border-border-subtle bg-surface p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 id="create-room-title" className="text-xl font-semibold">
                Create a room
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Close create room dialog"
                className="rounded-md px-2 py-1 text-lg text-secondary hover:bg-surface-raised hover:text-foreground"
              >
                ×
              </button>
            </div>
            {createError && (
              <div
                className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200"
                role="alert"
              >
                {createError}
              </div>
            )}
            <div className="space-y-2">
              <label htmlFor="meeting-title" className="block text-sm font-medium">
                Meeting title
              </label>
              <input
                id="meeting-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={200}
                placeholder="Untitled meeting"
                autoFocus
                className="w-full rounded-md border border-border-subtle bg-primary px-3 py-2 text-foreground outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-md px-4 py-2 text-sm text-secondary hover:text-foreground"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60"
              >
                {creating ? 'Creating...' : 'Create meeting'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  )
}
