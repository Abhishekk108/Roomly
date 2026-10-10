export type SignalingMessage = {
  type:
    | 'offer'
    | 'answer'
    | 'ice-candidate'
    | 'user-joined'
    | 'user-left'
    | 'chat-message'
    | 'participant-status'
    | 'error'
  user_id?: string
  sender_id?: string
  sdp?: RTCSessionDescriptionInit
  candidate?: RTCIceCandidateInit
  message?: string
  status?: string
  muted?: boolean
  screen_sharing?: boolean
  created_at?: string
}

export function createMeetingSocket(
  roomCode: string,
  token: string,
): WebSocket {
  const baseUrl = import.meta.env.VITE_WS_URL ?? 'ws://localhost:8000'
  const url = new URL(`/ws/${encodeURIComponent(roomCode)}`, baseUrl)
  url.searchParams.set('token', token)
  return new WebSocket(url)
}
