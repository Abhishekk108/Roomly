import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import {
  useWebRTC,
  type MeetingSummary,
  type TranscriptSegment,
} from './useWebRTC'

type VideoTileProps = {
  stream: MediaStream
  muted?: boolean
  label: string
  isScreenShare?: boolean
}

function VideoTile({
  stream,
  muted = false,
  label,
  isScreenShare = false,
}: VideoTileProps) {
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream
  }, [stream])

  return (
    <figure className="relative overflow-hidden rounded-lg border border-border-subtle bg-surface">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={muted}
        className="aspect-video w-full object-cover"
      />
      <figcaption className="absolute bottom-2 left-2 flex items-center gap-2 rounded bg-primary/80 px-2 py-1 text-xs">
        {isScreenShare && (
          <span className="rounded bg-accent px-1.5 py-0.5 text-[10px] font-medium">
            Share
          </span>
        )}
        {label}
      </figcaption>
    </figure>
  )
}

type ChatPanelProps = {
  messages: { id: string; sender_id: string; message: string; created_at: string }[]
  currentUserId: string
  onSend: (message: string) => void
}

function ChatPanel({ messages, currentUserId, onSend }: ChatPanelProps) {
  const [draft, setDraft] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
  }, [messages])

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!draft.trim()) return
    onSend(draft)
    setDraft('')
  }

  return (
    <div className="flex h-full flex-col">
      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <p className="mt-8 text-center text-sm text-gray-500">
            No messages yet. Start the conversation.
          </p>
        ) : (
          messages.map((msg) => {
            const isOwn = msg.sender_id === currentUserId
            return (
              <div
                key={msg.id}
                className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[80%] rounded-lg px-3 py-2 text-sm ${
                    isOwn
                      ? 'bg-accent/20 text-foreground'
                      : 'bg-surface-raised text-foreground'
                  }`}
                >
                  {!isOwn && (
                    <p className="mb-0.5 text-xs font-medium text-gray-400">
                      {msg.sender_id.slice(-6)}
                    </p>
                  )}
                  <p className="break-words">{msg.message}</p>
                  <p className="mt-1 text-right text-[10px] text-gray-500">
                    {new Date(msg.created_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
              </div>
            )
          })
        )}
      </div>
      <form
        onSubmit={handleSubmit}
        className="border-t border-border-subtle p-3"
      >
        <div className="flex gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Type a message..."
            className="flex-1 rounded-md border border-border-subtle bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
          >
            Send
          </button>
        </div>
      </form>
    </div>
  )
}

type ParticipantsPanelProps = {
  currentUserId: string
  remotePeerIds: string[]
  participants: Record<string, { muted?: boolean; screen_sharing?: boolean; status?: string }>
  isMuted: boolean
  isVideoOff: boolean
  isScreenSharing: boolean
}

function ParticipantsPanel({
  currentUserId,
  remotePeerIds,
  participants,
  isMuted,
  isVideoOff,
  isScreenSharing,
}: ParticipantsPanelProps) {
  const statusBadge = (muted?: boolean, sharing?: boolean) => {
    if (sharing) return <span className="text-xs text-accent">Sharing</span>
    if (muted) return <span className="text-xs text-gray-500">Muted</span>
    return <span className="text-xs text-green-500">Active</span>
  }

  return (
    <div className="space-y-2 p-4">
      <div className="flex items-center justify-between rounded-lg border border-border-subtle bg-surface px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-xs font-medium text-white">
            You
          </span>
          <span className="text-sm text-foreground">
            {currentUserId.slice(-6)}
          </span>
        </div>
        <div className="flex items-center gap-3">
          {isScreenSharing && <span className="text-xs text-accent">Sharing</span>}
          {isMuted && <span className="text-xs text-gray-500">Muted</span>}
          {isVideoOff && <span className="text-xs text-gray-500">Cam off</span>}
          {!isMuted && !isVideoOff && !isScreenSharing && (
            <span className="text-xs text-green-500">Active</span>
          )}
        </div>
      </div>

      {remotePeerIds.length === 0 ? (
        <p className="mt-4 text-center text-sm text-gray-500">
          No other participants yet.
        </p>
      ) : (
        remotePeerIds.map((peerId) => {
          const status = participants[peerId]
          return (
            <div
              key={peerId}
              className="flex items-center justify-between rounded-lg border border-border-subtle bg-surface px-3 py-2"
            >
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-raised text-xs font-medium text-gray-300">
                  {peerId.slice(-2)}
                </span>
                <span className="text-sm text-foreground">{peerId.slice(-6)}</span>
              </div>
              <div className="flex items-center gap-3">
                {status?.screen_sharing && (
                  <span className="text-xs text-accent">Sharing</span>
                )}
                {statusBadge(status?.muted, status?.screen_sharing)}
              </div>
            </div>
          )
        })
      )}
    </div>
  )
}

type TranscriptPanelProps = {
  transcript: TranscriptSegment[]
  isTranscribing: boolean
  onStart: () => void
  onStop: () => void
}

function TranscriptPanel({
  transcript,
  isTranscribing,
  onStart,
  onStop,
}: TranscriptPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
  }, [transcript])

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-border-subtle p-3">
        <span className="text-sm font-medium text-foreground">
          {isTranscribing ? 'Transcribing' : 'Transcription off'}
        </span>
        <button
          type="button"
          onClick={isTranscribing ? onStop : onStart}
          className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
            isTranscribing
              ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30'
              : 'bg-accent text-white hover:opacity-90'
          }`}
        >
          {isTranscribing ? 'Stop' : 'Start'}
        </button>
      </div>
      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-4">
        {transcript.length === 0 ? (
          <p className="mt-8 text-center text-sm text-gray-500">
            {isTranscribing
              ? 'Listening for speech…'
              : 'Click Start to begin live transcription.'}
          </p>
        ) : (
          transcript.map((seg, i) => (
            <div key={i} className="rounded-lg border border-border-subtle bg-surface px-3 py-2">
              <p className="mb-1 text-xs font-medium text-gray-400">
                {seg.speaker_id.slice(-6)} ·{' '}
                {Math.floor(seg.start_time / 60)}:
                {String(Math.floor(seg.start_time % 60)).padStart(2, '0')}
              </p>
              <p className="text-sm text-foreground">{seg.text}</p>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

function SummaryPanel({
  summary,
  onFinalize,
  isHost,
}: {
  summary: MeetingSummary
  onFinalize: () => Promise<unknown>
  isHost: boolean
}) {
  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <div className="flex items-center justify-between border-b border-border-subtle p-3">
        <span className="text-sm font-medium text-foreground">Meeting notes</span>
        {isHost && (
          <button
            type="button"
            onClick={() => void onFinalize()}
            className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white"
          >
            Finalize
          </button>
        )}
      </div>
      <div className="space-y-5 p-4">
        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
            Live summary
          </h3>
          <p className="text-sm leading-6 text-foreground">
            {summary.live_summary || 'Summary updates will appear as transcript chunks are processed.'}
          </p>
        </section>
        {summary.final_summary && (
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
              Final summary
            </h3>
            <p className="text-sm leading-6 text-foreground">{summary.final_summary}</p>
          </section>
        )}
        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
            Action items
          </h3>
          {summary.action_items.length === 0 ? (
            <p className="text-sm text-gray-500">No action items yet.</p>
          ) : (
            <ul className="space-y-2">
              {summary.action_items.map((item, index) => (
                <li
                  key={`${item.text}-${index}`}
                  className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm"
                >
                  <span className="text-foreground">{item.text}</span>
                  {item.owner && (
                    <span className="mt-1 block text-xs text-gray-400">
                      Owner: {item.owner}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
            Decisions
          </h3>
          {summary.decisions.length === 0 ? (
            <p className="text-sm text-gray-500">No decisions detected yet.</p>
          ) : (
            <ul className="list-disc space-y-2 pl-5 text-sm text-foreground">
              {summary.decisions.map((decision, index) => (
                <li key={`${decision}-${index}`}>{decision}</li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}

type Citation = {
  meetingId?: string
  speaker?: string
  timestamp?: number
  text?: string
}

function AskAiPanel({
  token,
  meetingId,
}: {
  token: string
  meetingId: string | null
}) {
  const [draft, setDraft] = useState('')
  const [answer, setAnswer] = useState('')
  const [citations, setCitations] = useState<Citation[]>([])
  const [loading, setLoading] = useState(false)

  const ask = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!draft.trim()) return
    setLoading(true)
    setAnswer('')
    setCitations([])
    try {
      const baseUrl =
        import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000'
      const response = await fetch(`${baseUrl}/api/ai/ask`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          query: draft.trim(),
          meeting_id: meetingId,
        }),
      })
      if (!response.ok) {
        setAnswer('The AI query failed. Please try again.')
        return
      }
      const data = (await response.json()) as {
        answer: string
        citations: Citation[]
      }
      setAnswer(data.answer)
      setCitations(data.citations)
    } catch (error) {
      setAnswer(
        error instanceof Error
          ? `The AI query failed: ${error.message}`
          : 'The AI query failed.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {answer && (
          <section className="rounded-lg border border-border-subtle bg-surface p-3">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
              Answer
            </h3>
            <p className="text-sm leading-6 text-foreground">{answer}</p>
          </section>
        )}
        {citations.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-400">
              Sources
            </h3>
            {citations.map((citation, index) => (
              <div
                key={`${citation.meetingId}-${citation.timestamp}-${index}`}
                className="rounded-lg border border-border-subtle bg-surface-raised p-3"
              >
                <p className="mb-1 text-xs text-gray-400">
                  {citation.meetingId?.slice(-6)}
                  {typeof citation.timestamp === 'number' &&
                    ` · ${Math.floor(citation.timestamp / 60)}:${String(
                      Math.floor(citation.timestamp % 60),
                    ).padStart(2, '0')}`}
                </p>
                <p className="text-sm text-foreground">{citation.text}</p>
              </div>
            ))}
          </section>
        )}
        {!answer && citations.length === 0 && (
          <p className="mt-8 text-center text-sm text-gray-500">
            Ask a question about this meeting transcript.
          </p>
        )}
      </div>
      <form
        onSubmit={ask}
        className="border-t border-border-subtle p-3"
      >
        <div className="flex gap-2">
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Ask about the meeting..."
            className="flex-1 rounded-md border border-border-subtle bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
          />
          <button
            type="submit"
            disabled={!draft.trim() || loading}
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
          >
            {loading ? '...' : 'Ask'}
          </button>
        </div>
      </form>
    </div>
  )
}

type MeetingRoomProps = {
  roomCode: string
  token: string
  currentUserId: string
}

export function MeetingRoom({
  roomCode,
  token,
  currentUserId,
}: MeetingRoomProps) {
  const navigate = useNavigate()
  const [joined, setJoined] = useState(false)
  const [previewStream, setPreviewStream] = useState<MediaStream | null>(null)
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([])
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([])
  const [audioDeviceId, setAudioDeviceId] = useState('')
  const [videoDeviceId, setVideoDeviceId] = useState('')
  const [previewError, setPreviewError] = useState('')

  const {
    connectionState,
    mediaPermissionError,
    screenShareError,
    meetingId,
    roomHostId,
    localStream,
    screenStream,
    remotePeers,
    messages,
    participants,
    isMuted,
    isVideoOff,
    isScreenSharing,
    isTranscribing,
    transcript,
    summary,
    toggleAudio,
    toggleVideo,
    toggleScreenShare,
    startTranscription,
    stopTranscription,
    finalizeMeeting,
    endMeeting,
    sendChatMessage,
  } = useWebRTC(roomCode, token, currentUserId, joined, (endedMeetingId) => {
    navigate(`/meetings/${endedMeetingId}`, { replace: true })
  })

  const [panelOpen, setPanelOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<
    'chat' | 'people' | 'transcript' | 'summary' | 'ask'
  >('chat')

  const localDisplayStream = isScreenSharing ? screenStream : localStream
  const isHost = roomHostId === currentUserId

  useEffect(() => {
    if (!joined) return
    const handleShortcut = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'm' && !event.ctrlKey && !event.metaKey) {
        toggleAudio()
      } else if (
        event.key.toLowerCase() === 'v' &&
        !event.ctrlKey &&
        !event.metaKey
      ) {
        toggleVideo()
      } else if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 'l') {
        event.preventDefault()
        navigate('/')
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [joined, navigate, toggleAudio, toggleVideo])

  useEffect(() => {
    if (joined) return
    let active = true
    let stream: MediaStream | null = null

    void navigator.mediaDevices
      .getUserMedia({
        audio: audioDeviceId ? { deviceId: { exact: audioDeviceId } } : true,
        video: videoDeviceId ? { deviceId: { exact: videoDeviceId } } : true,
      })
      .then(async (mediaStream) => {
        if (!active) {
          mediaStream.getTracks().forEach((track) => track.stop())
          return
        }
        stream = mediaStream
        setPreviewStream(mediaStream)
        setPreviewError('')
        const devices = await navigator.mediaDevices.enumerateDevices()
        if (!active) return
        setAudioDevices(devices.filter((device) => device.kind === 'audioinput'))
        setVideoDevices(devices.filter((device) => device.kind === 'videoinput'))
      })
      .catch((error: unknown) => {
        if (!active) return
        setPreviewStream(null)
        setPreviewError(
          error instanceof Error
            ? `Camera or microphone unavailable: ${error.message}`
            : 'Camera or microphone unavailable.',
        )
      })

    return () => {
      active = false
      stream?.getTracks().forEach((track) => track.stop())
      setPreviewStream(null)
    }
  }, [audioDeviceId, joined, videoDeviceId])

  if (!joined) {
    return (
      <main className="flex min-h-[calc(100vh-120px)] items-center justify-center p-4">
        <section className="w-full max-w-3xl rounded-lg border border-border-subtle bg-surface p-6">
          <header className="mb-5">
            <p className="text-sm uppercase tracking-wide text-accent">Pre-join</p>
            <h1 className="mt-1 text-2xl font-semibold text-foreground">
              Meeting {roomCode}
            </h1>
          </header>
          <div className="grid gap-6 md:grid-cols-[1fr_240px]">
            <div className="overflow-hidden rounded-lg border border-border-subtle bg-primary">
              {previewStream ? (
                <VideoTile stream={previewStream} muted label="Camera preview" />
              ) : (
                <div className="flex aspect-video items-center justify-center text-sm text-secondary">
                  Camera preview unavailable
                </div>
              )}
            </div>
            <div className="space-y-4">
              {previewError && (
                <div
                  className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200"
                  role="alert"
                >
                  {previewError}
                  <p className="mt-1 text-xs text-red-100">
                    Allow camera and microphone access in your browser&apos;s site
                    settings, then refresh this page.
                  </p>
                </div>
              )}
              <div className="space-y-2">
                <label htmlFor="camera-device" className="block text-sm font-medium">
                  Camera
                </label>
                <select
                  id="camera-device"
                  value={videoDeviceId}
                  onChange={(event) => setVideoDeviceId(event.target.value)}
                  className="w-full rounded-md border border-border-subtle bg-primary px-3 py-2 text-sm text-foreground"
                >
                  <option value="">Default camera</option>
                  {videoDevices.map((device) => (
                    <option key={device.deviceId} value={device.deviceId}>
                      {device.label || 'Camera'}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <label htmlFor="microphone-device" className="block text-sm font-medium">
                  Microphone
                </label>
                <select
                  id="microphone-device"
                  value={audioDeviceId}
                  onChange={(event) => setAudioDeviceId(event.target.value)}
                  className="w-full rounded-md border border-border-subtle bg-primary px-3 py-2 text-sm text-foreground"
                >
                  <option value="">Default microphone</option>
                  {audioDevices.map((device) => (
                    <option key={device.deviceId} value={device.deviceId}>
                      {device.label || 'Microphone'}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => setJoined(true)}
                className="w-full rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90"
              >
                Join now
              </button>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="w-full rounded-md px-4 py-2 text-sm text-secondary hover:text-foreground"
              >
                Cancel
              </button>
            </div>
          </div>
        </section>
      </main>
    )
  }

  return (
    <main className="flex h-screen flex-col bg-primary text-foreground">
      <header className="flex items-center justify-between border-b border-border-subtle px-6 py-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-gray-400">
            Meeting room
          </p>
          <h1 className="text-lg font-semibold">{roomCode}</h1>
        </div>
        <div className="flex items-center gap-3">
          <span
            className={`text-sm ${
              connectionState === 'connected'
                ? 'text-green-500'
                : 'text-gray-400'
            }`}
          >
            {connectionState}
          </span>
          <button
            type="button"
            onClick={() => {
              setPanelOpen((open) => !open)
              setActiveTab('people')
            }}
            className="rounded-md border border-border-subtle bg-surface px-3 py-1.5 text-sm hover:bg-surface-raised"
          >
            People ({remotePeers.length + 1})
          </button>
        </div>
      </header>

      {(connectionState !== 'connected' || mediaPermissionError || screenShareError) && (
        <div className="space-y-2 border-b border-border-subtle px-4 py-2" role="status">
          {connectionState !== 'connected' && (
            <p className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">
              {connectionState === 'reconnecting'
                ? 'Connection lost. Reconnecting to the meeting…'
                : 'Connecting to the meeting…'}
            </p>
          )}
          {mediaPermissionError && (
            <p className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
              {mediaPermissionError} Re-enable camera or microphone permission in
              the browser&apos;s address-bar site settings.
            </p>
          )}
          {screenShareError && (
            <p className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
              {screenShareError}
            </p>
          )}
        </div>
      )}

      <div className="flex flex-1 overflow-hidden">
        <section className="flex-1 p-4">
          <div className="grid h-full auto-rows-min grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {localDisplayStream && (
              <VideoTile
                stream={localDisplayStream}
                muted
                label="You"
                isScreenShare={isScreenSharing}
              />
            )}
            {remotePeers.map((peer) => (
              <VideoTile
                key={peer.userId}
                stream={peer.stream}
                label={peer.userId.slice(-6)}
              />
            ))}
          </div>
        </section>

        {panelOpen && (
          <aside className="absolute inset-x-0 bottom-[72px] top-[64px] z-10 flex flex-col border-l border-border-subtle bg-surface md:relative md:inset-auto md:bottom-auto md:top-auto md:w-[360px]">
            <div className="flex border-b border-border-subtle">
              <button
                type="button"
                onClick={() => setActiveTab('chat')}
                className={`flex-1 py-3 text-sm font-medium transition ${
                  activeTab === 'chat'
                    ? 'border-b-2 border-accent text-foreground'
                    : 'text-secondary hover:text-foreground'
                }`}
              >
                Chat
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('people')}
                className={`flex-1 py-3 text-sm font-medium transition ${
                  activeTab === 'people'
                    ? 'border-b-2 border-accent text-foreground'
                    : 'text-secondary hover:text-foreground'
                }`}
              >
                People
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('transcript')}
                className={`flex-1 py-3 text-sm font-medium transition ${
                  activeTab === 'transcript'
                    ? 'border-b-2 border-accent text-foreground'
                    : 'text-secondary hover:text-foreground'
                }`}
              >
                Transcript
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('summary')}
                className={`flex-1 py-3 text-sm font-medium transition ${
                  activeTab === 'summary'
                    ? 'border-b-2 border-accent text-foreground'
                    : 'text-secondary hover:text-foreground'
                }`}
              >
                Summary
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('ask')}
                className={`flex-1 py-3 text-sm font-medium transition ${
                  activeTab === 'ask'
                    ? 'border-b-2 border-accent text-foreground'
                    : 'text-secondary hover:text-foreground'
                }`}
              >
                Ask AI
              </button>
            </div>
            {activeTab === 'chat' ? (
              <ChatPanel
                messages={messages}
                currentUserId={currentUserId}
                onSend={sendChatMessage}
              />
            ) : activeTab === 'people' ? (
              <ParticipantsPanel
                currentUserId={currentUserId}
                remotePeerIds={remotePeers.map((p) => p.userId)}
                participants={participants}
                isMuted={isMuted}
                isVideoOff={isVideoOff}
                isScreenSharing={isScreenSharing}
              />
            ) : activeTab === 'transcript' ? (
              <TranscriptPanel
                transcript={transcript}
                isTranscribing={isTranscribing}
                onStart={startTranscription}
                onStop={stopTranscription}
              />
            ) : activeTab === 'summary' ? (
              <SummaryPanel
                summary={summary}
                onFinalize={finalizeMeeting}
                isHost={isHost}
              />
            ) : (
              <AskAiPanel token={token} meetingId={meetingId} />
            )}
          </aside>
        )}
      </div>

      <nav
        aria-label="Meeting controls"
        className="flex flex-wrap items-center justify-center gap-2 border-t border-border-subtle bg-surface px-3 py-3 sm:px-6"
      >
        <button
          type="button"
          onClick={toggleAudio}
          aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
          className={`rounded-full px-4 py-2 text-sm transition ${
            isMuted
              ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30'
              : 'bg-surface-raised text-foreground hover:bg-border-subtle'
          }`}
        >
          {isMuted ? 'Unmute' : 'Mute'}
        </button>
        <button
          type="button"
          onClick={toggleVideo}
          aria-label={isVideoOff ? 'Turn camera on' : 'Turn camera off'}
          className={`rounded-full px-4 py-2 text-sm transition ${
            isVideoOff
              ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30'
              : 'bg-surface-raised text-foreground hover:bg-border-subtle'
          }`}
        >
          {isVideoOff ? 'Cam On' : 'Cam Off'}
        </button>
        <button
          type="button"
          onClick={toggleScreenShare}
          aria-label={isScreenSharing ? 'Stop screen sharing' : 'Start screen sharing'}
          className={`rounded-full px-4 py-2 text-sm transition ${
            isScreenSharing
              ? 'bg-accent text-white hover:opacity-90'
              : 'bg-surface-raised text-foreground hover:bg-border-subtle'
          }`}
        >
          {isScreenSharing ? 'Stop Share' : 'Share Screen'}
        </button>
        <button
          type="button"
          onClick={() => {
            setPanelOpen((open) => !open)
            setActiveTab('chat')
          }}
          aria-label="Toggle chat panel"
          className={`rounded-full px-4 py-2 text-sm transition ${
            panelOpen && activeTab === 'chat'
              ? 'bg-accent text-white hover:opacity-90'
              : 'bg-surface-raised text-foreground hover:bg-border-subtle'
          }`}
        >
          Chat
        </button>
        <button
          type="button"
          onClick={() => {
            setPanelOpen((open) => !open)
            setActiveTab('transcript')
          }}
          aria-label="Toggle transcript panel"
          className={`rounded-full px-4 py-2 text-sm transition ${
            panelOpen && activeTab === 'transcript'
              ? 'bg-accent text-white hover:opacity-90'
              : 'bg-surface-raised text-foreground hover:bg-border-subtle'
          }`}
        >
          Transcript
        </button>
        <button
          type="button"
          onClick={() => navigate('/')}
          aria-label="Leave meeting"
          className="rounded-full bg-surface-raised px-4 py-2 text-sm text-foreground hover:bg-border-subtle"
        >
          Leave
        </button>
        {isHost && (
          <button
            type="button"
            onClick={() => void endMeeting()}
            aria-label="End meeting"
            className="rounded-full bg-red-500/20 px-4 py-2 text-sm text-red-400 hover:bg-red-500/30"
          >
            End meeting
          </button>
        )}
      </nav>
    </main>
  )
}
