import { useEffect, useRef } from 'react'

import { useWebRTC } from './useWebRTC'

type VideoTileProps = {
  stream: MediaStream
  muted?: boolean
  label: string
}

function VideoTile({ stream, muted = false, label }: VideoTileProps) {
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
      <figcaption className="absolute bottom-2 left-2 rounded bg-primary/80 px-2 py-1 text-xs">
        {label}
      </figcaption>
    </figure>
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
  const {
    connectionState,
    localStream,
    remotePeers,
    toggleAudio,
    toggleVideo,
  } = useWebRTC(roomCode, token, currentUserId)

  return (
    <main className="min-h-screen bg-primary p-6 text-primary">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-wide text-gray-400">
            Meeting room
          </p>
          <h1 className="text-xl font-semibold">{roomCode}</h1>
        </div>
        <span className="text-sm text-gray-400">{connectionState}</span>
      </header>
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {localStream && <VideoTile stream={localStream} muted label="You" />}
        {remotePeers.map((peer) => (
          <VideoTile
            key={peer.userId}
            stream={peer.stream}
            label={peer.userId}
          />
        ))}
      </section>
      <nav
        aria-label="Meeting controls"
        className="fixed bottom-6 left-1/2 flex -translate-x-1/2 gap-3 rounded-full bg-surface-raised p-3 shadow-lg"
      >
        <button
          type="button"
          onClick={toggleAudio}
          className="rounded-full bg-surface px-4 py-2 text-sm hover:bg-border-subtle"
        >
          Mute
        </button>
        <button
          type="button"
          onClick={toggleVideo}
          className="rounded-full bg-surface px-4 py-2 text-sm hover:bg-border-subtle"
        >
          Camera
        </button>
      </nav>
    </main>
  )
}
