import { FormEvent, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'

import { apiRequest, ApiError } from '../services/api'
import { DetailSkeleton } from '../components/feedback/LoadingSkeleton'
import { useToast } from '../components/feedback/toast-context'

type TranscriptSegment = {
  id: string
  speaker_id: string
  text: string
  start_time: number
  end_time: number
  created_at: string
}

type Summary = {
  live_summary: string
  final_summary: string | null
  action_items: Array<{ text: string; owner?: string | null; status: string }>
  decisions: string[]
}

type ChatMessage = {
  id: string
  sender_id: string
  message: string
  created_at: string
}

type Citation = {
  meetingId?: string
  speaker?: string
  timestamp?: number
  text?: string
}

export function MeetingDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { notify } = useToast()
  const [activeTab, setActiveTab] = useState<
    'transcript' | 'summary' | 'chat' | 'ask'
  >('transcript')
  const [transcript, setTranscript] = useState<TranscriptSegment[]>([])
  const [summary, setSummary] = useState<Summary | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [citations, setCitations] = useState<Citation[]>([])
  const [asking, setAsking] = useState(false)

  useEffect(() => {
    if (!id) return
    let active = true
    setLoading(true)
    setError('')

    void (async () => {
      try {
        const [transcriptData, chatData] = await Promise.all([
          apiRequest<TranscriptSegment[]>(`/api/meetings/${id}/transcript`),
          apiRequest<ChatMessage[]>(`/api/meetings/${id}/chat`),
        ])
        if (active) {
          setTranscript(transcriptData)
          setMessages(chatData)
        }
        try {
          const summaryData = await apiRequest<Summary>(
            `/api/meetings/${id}/summary`,
          )
          if (active) setSummary(summaryData)
        } catch (caughtError) {
          if (!(caughtError instanceof ApiError && caughtError.status === 404)) {
            throw caughtError
          }
        }
      } catch (caughtError) {
        if (active) {
          setError(
            caughtError instanceof Error
              ? caughtError.message
              : 'Unable to load meeting details.',
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    })()

    return () => {
      active = false
    }
  }, [id])

  async function handleAsk(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!id || !question.trim()) return
    setAsking(true)
    setAnswer('')
    setCitations([])
    try {
      const result = await apiRequest<{ answer: string; citations: Citation[] }>(
        '/api/ai/ask',
        {
          method: 'POST',
          body: { query: question.trim(), meeting_id: id },
        },
      )
      setAnswer(result.answer)
      setCitations(result.citations)
      notify('Answer generated', 'success')
    } catch (caughtError) {
      notify('Unable to ask AI', 'error')
      setAnswer(
        caughtError instanceof Error
          ? caughtError.message
          : 'Unable to ask AI.',
      )
    } finally {
      setAsking(false)
    }
  }

  const tabs = [
    ['transcript', 'Transcript'],
    ['summary', 'Summary'],
    ['chat', 'Chat'],
    ['ask', 'Ask AI'],
  ] as const

  return (
    <section className="space-y-6">
      <header>
        <p className="text-sm uppercase tracking-wide text-accent">Meeting</p>
        <h1 className="mt-1 text-3xl font-semibold text-foreground">
          Meeting details
        </h1>
      </header>

      <div className="flex flex-wrap gap-2 border-b border-border-subtle">
        {tabs.map(([tab, label]) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-3 text-sm font-medium ${
              activeTab === tab
                ? 'border-b-2 border-accent text-foreground'
                : 'text-secondary hover:text-foreground'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <DetailSkeleton />
      ) : error ? (
        <div
          className="rounded-lg border border-red-500/40 bg-red-500/10 p-6 text-sm text-red-200"
          role="alert"
        >
          {error}
        </div>
      ) : (
        <>
          {activeTab === 'transcript' && (
            <div className="space-y-3">
              {transcript.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border-subtle p-8 text-center text-sm text-secondary">
                  No transcript yet.
                </p>
              ) : (
                transcript.map((segment) => (
                  <article
                    key={segment.id}
                    className="rounded-lg border border-border-subtle bg-surface p-4"
                  >
                    <p className="text-xs text-secondary">
                      {segment.speaker_id.slice(-6)} ·{' '}
                      {Math.floor(segment.start_time / 60)}:
                      {String(Math.floor(segment.start_time % 60)).padStart(2, '0')}
                    </p>
                    <p className="mt-1 text-sm text-foreground">{segment.text}</p>
                  </article>
                ))
              )}
            </div>
          )}

          {activeTab === 'summary' && (
            <div className="grid gap-4 md:grid-cols-2">
              <section className="rounded-lg border border-border-subtle bg-surface p-5">
                <h2 className="font-semibold">Summary</h2>
                <p className="mt-3 text-sm leading-6 text-secondary">
                  {summary?.final_summary ||
                    summary?.live_summary ||
                    'No summary is available yet.'}
                </p>
              </section>
              <section className="rounded-lg border border-border-subtle bg-surface p-5">
                <h2 className="font-semibold">Action items</h2>
                {summary?.action_items.length ? (
                  <ul className="mt-3 list-disc space-y-2 pl-5 text-sm">
                    {summary.action_items.map((item, index) => (
                      <li key={`${item.text}-${index}`}>
                        {item.text}
                        {item.owner ? ` — ${item.owner}` : ''}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-secondary">
                    No action items yet.
                  </p>
                )}
                <h2 className="mt-6 font-semibold">Decisions</h2>
                {summary?.decisions.length ? (
                  <ul className="mt-3 list-disc space-y-2 pl-5 text-sm">
                    {summary.decisions.map((decision, index) => (
                      <li key={`${decision}-${index}`}>{decision}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-secondary">
                    No decisions yet.
                  </p>
                )}
              </section>
            </div>
          )}

          {activeTab === 'chat' && (
            <div className="space-y-3">
              {messages.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border-subtle p-8 text-center text-sm text-secondary">
                  No chat messages yet.
                </p>
              ) : (
                messages.map((message) => (
                  <article
                    key={message.id}
                    className="rounded-lg border border-border-subtle bg-surface p-4"
                  >
                    <p className="text-xs text-secondary">
                      {message.sender_id.slice(-6)} ·{' '}
                      {new Date(message.created_at).toLocaleString()}
                    </p>
                    <p className="mt-1 text-sm">{message.message}</p>
                  </article>
                ))
              )}
            </div>
          )}

          {activeTab === 'ask' && (
            <div className="grid gap-4 md:grid-cols-[1fr_240px]">
              <form onSubmit={handleAsk} className="space-y-3">
                <textarea
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  placeholder="Ask about this meeting..."
                  rows={4}
                  className="w-full rounded-md border border-border-subtle bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
                />
                <button
                  type="submit"
                  disabled={!question.trim() || asking}
                  className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
                >
                  {asking ? 'Asking...' : 'Ask AI'}
                </button>
              </form>
              <div className="space-y-3">
                {answer && (
                  <p className="rounded-lg border border-border-subtle bg-surface p-4 text-sm leading-6">
                    {answer}
                  </p>
                )}
                {citations.map((citation, index) => (
                  <p
                    key={`${citation.timestamp}-${index}`}
                    className="rounded-lg border border-border-subtle p-3 text-xs text-secondary"
                  >
                    {citation.text || 'Transcript source'}
                  </p>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  )
}
