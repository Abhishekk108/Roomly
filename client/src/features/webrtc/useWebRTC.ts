import { useCallback, useEffect, useRef, useState } from 'react'

import {
  createMeetingSocket,
  type SignalingMessage,
} from '../../services/meetingSocket'

const defaultIceServers: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
]

function iceServers(): RTCIceServer[] {
  const servers = [...defaultIceServers]
  const turnUrl = import.meta.env.VITE_TURN_URL
  if (turnUrl) {
    servers.push({
      urls: turnUrl,
      username: import.meta.env.VITE_TURN_USERNAME,
      credential: import.meta.env.VITE_TURN_CREDENTIAL,
    })
  }
  return servers
}

const AUDIO_CHUNK_INTERVAL = 5000

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onloadend = () => {
      const result = reader.result as string
      resolve(result.split(',')[1] ?? '')
    }
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}

export type RemotePeer = {
  userId: string
  stream: MediaStream
}

export type ChatMessage = {
  id: string
  sender_id: string
  message: string
  created_at: string
}

export type ParticipantStatus = {
  muted?: boolean
  screen_sharing?: boolean
  status?: string
}

export type TranscriptSegment = {
  speaker_id: string
  text: string
  start_time: number
  end_time: number
  created_at: string
}

export type ActionItem = {
  text: string
  owner?: string | null
  status: string
}

export type MeetingSummary = {
  live_summary: string
  final_summary: string | null
  action_items: ActionItem[]
  decisions: string[]
}

export function useWebRTC(
  roomCode: string,
  token: string,
  currentUserId: string,
  joined = true,
  onMeetingEnded?: (meetingId: string) => void,
) {
  const socketRef = useRef<WebSocket | null>(null)
  const peersRef = useRef(new Map<string, RTCPeerConnection>())
  const localStreamRef = useRef<MediaStream | null>(null)
  const screenStreamRef = useRef<MediaStream | null>(null)
  const [localStream, setLocalStream] = useState<MediaStream | null>(null)
  const [remotePeers, setRemotePeers] = useState<RemotePeer[]>([])
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [participants, setParticipants] = useState<Record<string, ParticipantStatus>>({})
  const [connectionState, setConnectionState] = useState('disconnected')
  const [mediaPermissionError, setMediaPermissionError] = useState('')
  const [screenShareError, setScreenShareError] = useState('')
  const [isMuted, setIsMuted] = useState(false)
  const [isVideoOff, setIsVideoOff] = useState(false)
  const [isScreenSharing, setIsScreenSharing] = useState(false)
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null)
  const [isTranscribing, setIsTranscribing] = useState(false)
  const [transcript, setTranscript] = useState<TranscriptSegment[]>([])
  const [summary, setSummary] = useState<MeetingSummary>({
    live_summary: '',
    final_summary: null,
    action_items: [],
    decisions: [],
  })
  const [meetingId, setMeetingId] = useState<string | null>(null)
  const [roomHostId, setRoomHostId] = useState<string | null>(null)
  const onMeetingEndedRef = useRef(onMeetingEnded)
  onMeetingEndedRef.current = onMeetingEnded
  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunkIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const send = useCallback((message: object) => {
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify(message))
    }
  }, [])

  const sendStatus = useCallback(
    (status: ParticipantStatus) => {
      send({
        type: 'participant-status',
        user_id: currentUserId,
        status: status.status ?? (status.muted ? 'muted' : 'active'),
        muted: status.muted,
        screen_sharing: status.screen_sharing,
      })
    },
    [currentUserId, send],
  )

  const closePeer = useCallback((userId: string) => {
    peersRef.current.get(userId)?.close()
    peersRef.current.delete(userId)
    setRemotePeers((peers) => peers.filter((peer) => peer.userId !== userId))
  }, [])

  const createPeer = useCallback(
    (userId: string, shouldOffer: boolean) => {
      const existingPeer = peersRef.current.get(userId)
      if (existingPeer) return existingPeer

      const peer = new RTCPeerConnection({ iceServers: iceServers() })
      peersRef.current.set(userId, peer)
      localStreamRef.current
        ?.getTracks()
        .forEach((track) =>
          peer.addTrack(track, localStreamRef.current as MediaStream),
        )
      peer.onicecandidate = (event) => {
        if (event.candidate) {
          send({
            type: 'ice-candidate',
            target_id: userId,
            candidate: event.candidate.toJSON(),
          })
        }
      }
      peer.ontrack = (event) => {
        const stream = event.streams[0]
        if (!stream) return
        setRemotePeers((peers) => {
          const withoutPeer = peers.filter((item) => item.userId !== userId)
          return [...withoutPeer, { userId, stream }]
        })
      }
      peer.onconnectionstatechange = () => {
        if (
          ['failed', 'closed', 'disconnected'].includes(peer.connectionState)
        ) {
          closePeer(userId)
        }
      }
      if (shouldOffer) {
        void peer.createOffer().then(async (offer) => {
          await peer.setLocalDescription(offer)
          send({ type: 'offer', target_id: userId, sdp: offer })
        })
      }
      return peer
    },
    [closePeer, send],
  )

  useEffect(() => {
    if (!roomCode || !token || !joined) return
    let cancelled = false
    const peers = peersRef.current
    let reconnectTimeout: ReturnType<typeof setTimeout> | null = null
    let socket: WebSocket

    const attachSocketHandlers = (nextSocket: WebSocket) => {
      nextSocket.onopen = () => setConnectionState('connected')
      nextSocket.onclose = () => {
        if (cancelled) return
        setConnectionState('reconnecting')
        reconnectTimeout = setTimeout(connectSocket, 1500)
      }
      nextSocket.onmessage = (event) => {
      const message = JSON.parse(event.data) as SignalingMessage
      const userId = message.user_id ?? message.sender_id
      if (message.type === 'chat-message' && message.sender_id && message.message) {
        const nextMessage: ChatMessage = {
          id: `${message.sender_id}-${message.created_at ?? Date.now()}`,
          sender_id: message.sender_id,
          message: message.message,
          created_at: message.created_at ?? new Date().toISOString(),
        }
        setMessages((current) => [...current, nextMessage])
        return
      }
      if (message.type === 'participant-status' && message.user_id) {
        setParticipants((current) => ({
          ...current,
          [message.user_id as string]: {
            muted: message.muted,
            screen_sharing: message.screen_sharing,
            status: message.status,
          },
        }))
        return
      }
      if (message.type === 'transcript-update' && message.text) {
        const segment: TranscriptSegment = {
          speaker_id: message.speaker_id ?? 'unknown',
          text: message.text,
          start_time: message.start_time ?? 0,
          end_time: message.end_time ?? 0,
          created_at: message.created_at ?? new Date().toISOString(),
        }
        setTranscript((current) => [...current, segment])
        return
      }
      if (message.type === 'summary-update') {
        setSummary((current) => ({
          ...current,
          live_summary: message.live_summary ?? current.live_summary,
          action_items: (message.action_items ?? current.action_items).map(
            (item) => ({
              text: item.text,
              owner: item.owner,
              status: item.status ?? 'open',
            }),
          ),
          decisions: message.decisions ?? current.decisions,
        }))
        return
      }
      if (message.type === 'meeting-ended') {
        if (message.meeting_id) {
          setMeetingId(message.meeting_id)
          onMeetingEndedRef.current?.(message.meeting_id)
        }
        return
      }
      if (!userId) return
      if (message.type === 'user-joined') {
        createPeer(userId, currentUserId < userId)
      } else if (message.type === 'user-left') {
        closePeer(userId)
      } else if (message.type === 'offer' && message.sdp) {
        const peer = createPeer(userId, false)
        void peer.setRemoteDescription(message.sdp).then(async () => {
          const answer = await peer.createAnswer()
          await peer.setLocalDescription(answer)
          send({ type: 'answer', target_id: userId, sdp: answer })
        })
      } else if (message.type === 'answer' && message.sdp) {
        void peersRef.current.get(userId)?.setRemoteDescription(message.sdp)
      } else if (message.type === 'ice-candidate' && message.candidate) {
        void peersRef.current.get(userId)?.addIceCandidate(message.candidate)
      }
      }
    }

    const connectSocket = () => {
      if (cancelled) return
      setConnectionState(socketRef.current ? 'reconnecting' : 'connecting')
      const nextSocket = createMeetingSocket(roomCode, token)
      socketRef.current = nextSocket
      socket = nextSocket
      attachSocketHandlers(nextSocket)
    }

    connectSocket()
    return () => {
      cancelled = true
      if (reconnectTimeout) clearTimeout(reconnectTimeout)
      socket.close()
      peers.forEach((peer) => peer.close())
      peers.clear()
      setRemotePeers([])
      if (chunkIntervalRef.current) {
        clearInterval(chunkIntervalRef.current)
        chunkIntervalRef.current = null
      }
      recorderRef.current?.stop()
      recorderRef.current = null
    }
  }, [closePeer, createPeer, currentUserId, joined, roomCode, send, token])

  useEffect(() => {
    if (!joined) return
    let active = true
    void navigator.mediaDevices
      .getUserMedia({ audio: true, video: true })
      .then((stream) => {
        if (active) {
          setMediaPermissionError('')
          localStreamRef.current = stream
          setLocalStream(stream)
          peersRef.current.forEach((peer) => {
            stream.getTracks().forEach((track) => peer.addTrack(track, stream))
          })
        } else stream.getTracks().forEach((track) => track.stop())
      })
      .catch((error: unknown) => {
        if (!active) return
        setMediaPermissionError(
          error instanceof Error
            ? `Camera or microphone access was denied: ${error.message}`
            : 'Camera or microphone access was denied.',
        )
      })
    return () => {
      active = false
      localStreamRef.current?.getTracks().forEach((track) => track.stop())
      screenStreamRef.current?.getTracks().forEach((track) => track.stop())
    }
  }, [joined])

  useEffect(() => {
    if (!roomCode || !token || !joined) return
    const baseUrl =
      import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000'
    let active = true

    void (async () => {
      try {
        const headers = { Authorization: `Bearer ${token}` }
        const roomResponse = await fetch(
          `${baseUrl}/api/rooms/${encodeURIComponent(roomCode)}`,
          { headers },
        )
        if (!roomResponse.ok) return
        const room = (await roomResponse.json()) as {
          id: string
          host_id: string
        }
        if (active) {
          setMeetingId(room.id)
          setRoomHostId(room.host_id)
        }

        const [chatResponse, transcriptResponse, summaryResponse] = await Promise.all([
          fetch(`${baseUrl}/api/meetings/${room.id}/chat`, { headers }),
          fetch(`${baseUrl}/api/meetings/${room.id}/transcript`, { headers }),
          fetch(`${baseUrl}/api/meetings/${room.id}/summary`, { headers }),
        ])

        if (!active) return

        if (chatResponse.ok) {
          const history = (await chatResponse.json()) as ChatMessage[]
          setMessages(history)
        }
        if (transcriptResponse.ok) {
          const history = (await transcriptResponse.json()) as Array<
            TranscriptSegment & { meeting_id: string; id: string }
          >
          setTranscript(
            history.map(({ speaker_id, text, start_time, end_time, created_at }) => ({
              speaker_id,
              text,
              start_time,
              end_time,
              created_at,
            })),
          )
        }
        if (summaryResponse.ok) {
          const history = (await summaryResponse.json()) as MeetingSummary
          setSummary(history)
        }
      } catch (error) {
        if (typeof console !== 'undefined') {
          console.warn('Could not load meeting history:', error)
        }
      }
    })()

    return () => {
      active = false
    }
  }, [joined, roomCode, token])

  const toggleAudio = useCallback(() => {
    const nextMuted = !isMuted
    localStream?.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted
    })
    setIsMuted(nextMuted)
    sendStatus({ muted: nextMuted, screen_sharing: isScreenSharing, status: nextMuted ? 'muted' : 'active' })
  }, [isMuted, isScreenSharing, localStream, sendStatus])

  const toggleVideo = useCallback(() => {
    const nextVideoOff = !isVideoOff
    localStream?.getVideoTracks().forEach((track) => {
      track.enabled = !nextVideoOff
    })
    setIsVideoOff(nextVideoOff)
    sendStatus({ muted: isMuted, screen_sharing: isScreenSharing, status: nextVideoOff ? 'video-off' : 'camera-on' })
  }, [isMuted, isScreenSharing, isVideoOff, localStream, sendStatus])

  const toggleScreenShare = useCallback(async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setScreenShareError(
        'Screen sharing is not supported by this browser. Try a current Chrome, Edge, or Firefox version.',
      )
      return
    }

    const replaceVideoTrackOnPeers = (newTrack: MediaStreamTrack) => {
      peersRef.current.forEach((peer) => {
        const sender = peer.getSenders().find((s) => s.track?.kind === 'video')
        if (sender) void sender.replaceTrack(newTrack)
      })
    }

    if (isScreenSharing) {
      const cameraTrack = localStreamRef.current?.getVideoTracks()[0]
      if (cameraTrack) replaceVideoTrackOnPeers(cameraTrack)
      screenStreamRef.current?.getTracks().forEach((track) => track.stop())
      screenStreamRef.current = null
      setScreenStream(null)
      setIsScreenSharing(false)
      sendStatus({
        muted: isMuted,
        screen_sharing: false,
        status: isVideoOff ? 'video-off' : 'camera-on',
      })
      return
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      })
      setScreenShareError('')
      screenStreamRef.current = displayStream
      setScreenStream(displayStream)
      setIsScreenSharing(true)
      const screenTrack = displayStream.getVideoTracks()[0]
      if (screenTrack) {
        replaceVideoTrackOnPeers(screenTrack)
        screenTrack.onended = () => {
          const cameraTrack = localStreamRef.current?.getVideoTracks()[0]
          if (cameraTrack) replaceVideoTrackOnPeers(cameraTrack)
          screenStreamRef.current?.getTracks().forEach((track) => track.stop())
          screenStreamRef.current = null
          setScreenStream(null)
          setIsScreenSharing(false)
          sendStatus({
            muted: isMuted,
            screen_sharing: false,
            status: isVideoOff ? 'video-off' : 'camera-on',
          })
        }
      }
      sendStatus({
        muted: isMuted,
        screen_sharing: true,
        status: 'screen-sharing',
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Permission denied'
      setScreenShareError(
        `Screen sharing was unavailable: ${message}. Re-enable sharing permission in the browser address bar.`,
      )
    }
  }, [isMuted, isScreenSharing, isVideoOff, sendStatus])

  const startTranscription = useCallback(() => {
    const audioTracks = localStreamRef.current?.getAudioTracks()
    if (!audioTracks || audioTracks.length === 0) return

    const audioStream = new MediaStream(audioTracks)
    setIsTranscribing(true)

    const startChunk = () => {
      const supportedMimeType =
        ['audio/webm', 'audio/mp4', 'audio/ogg'].find((mimeType) =>
          MediaRecorder.isTypeSupported(mimeType),
        ) ?? ''
      const recorder = supportedMimeType
        ? new MediaRecorder(audioStream, { mimeType: supportedMimeType })
        : new MediaRecorder(audioStream)
      recorderRef.current = recorder
      recorder.ondataavailable = async (event) => {
        if (event.data.size > 0 && socketRef.current?.readyState === WebSocket.OPEN) {
          const base64 = await blobToBase64(event.data)
          send({
            type: 'audio-chunk',
            data: base64,
            mime_type: supportedMimeType || event.data.type || 'audio/webm',
          })
        }
      }
      recorder.start()
    }

    startChunk()
    chunkIntervalRef.current = setInterval(() => {
      recorderRef.current?.stop()
      startChunk()
    }, AUDIO_CHUNK_INTERVAL)
  }, [send])

  const stopTranscription = useCallback(() => {
    if (chunkIntervalRef.current) {
      clearInterval(chunkIntervalRef.current)
      chunkIntervalRef.current = null
    }
    recorderRef.current?.stop()
    recorderRef.current = null
    setIsTranscribing(false)
  }, [])

  const finalizeMeeting = useCallback(async () => {
    stopTranscription()
    if (!meetingId) return null
    const baseUrl =
      import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000'
    try {
      const response = await fetch(
        `${baseUrl}/api/meetings/${meetingId}/summary/finalize`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        },
      )
      if (response.ok) {
        const finalized = (await response.json()) as MeetingSummary
        setSummary(finalized)
      }
      return meetingId
    } catch (error) {
      if (typeof console !== 'undefined') {
        console.warn('Could not finalize meeting summary:', error)
      }
      return meetingId
    }
  }, [meetingId, stopTranscription, token])

  const endMeeting = useCallback(async () => {
    stopTranscription()
    const finalizedId = await finalizeMeeting()
    const baseUrl =
      import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000'
    try {
      await fetch(
        `${baseUrl}/api/rooms/${encodeURIComponent(roomCode)}/end`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        },
      )
    } catch (error) {
      if (typeof console !== 'undefined') {
        console.warn('Could not end meeting:', error)
      }
    }
    send({ type: 'meeting-ended', meeting_id: finalizedId })
    if (finalizedId) onMeetingEndedRef.current?.(finalizedId)
    return finalizedId
  }, [finalizeMeeting, roomCode, send, stopTranscription, token])

  return {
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
    sendChatMessage: (message: string) => {
      if (!message.trim()) return
      send({ type: 'chat-message', message: message.trim() })
      setMessages((current) => [
        ...current,
        {
          id: `${currentUserId}-${Date.now()}`,
          sender_id: currentUserId,
          message: message.trim(),
          created_at: new Date().toISOString(),
        },
      ])
    },
  }
}
