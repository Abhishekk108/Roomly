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

export type RemotePeer = {
  userId: string
  stream: MediaStream
}

export function useWebRTC(
  roomCode: string,
  token: string,
  currentUserId: string,
) {
  const socketRef = useRef<WebSocket | null>(null)
  const peersRef = useRef(new Map<string, RTCPeerConnection>())
  const localStreamRef = useRef<MediaStream | null>(null)
  const [localStream, setLocalStream] = useState<MediaStream | null>(null)
  const [remotePeers, setRemotePeers] = useState<RemotePeer[]>([])
  const [connectionState, setConnectionState] = useState('disconnected')

  const send = useCallback((message: object) => {
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify(message))
    }
  }, [])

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
    if (!roomCode || !token) return
    let cancelled = false
    const peers = peersRef.current
    const socket = createMeetingSocket(roomCode, token)
    socketRef.current = socket
    setConnectionState('connecting')
    socket.onopen = () => setConnectionState('connected')
    socket.onclose = () => {
      if (!cancelled) setConnectionState('disconnected')
    }
    socket.onmessage = (event) => {
      const message = JSON.parse(event.data) as SignalingMessage
      const userId = message.user_id ?? message.sender_id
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
    return () => {
      cancelled = true
      socket.close()
      peers.forEach((peer) => peer.close())
      peers.clear()
      setRemotePeers([])
    }
  }, [closePeer, createPeer, currentUserId, roomCode, send, token])

  useEffect(() => {
    let active = true
    void navigator.mediaDevices
      .getUserMedia({ audio: true, video: true })
      .then((stream) => {
        if (active) {
          localStreamRef.current = stream
          setLocalStream(stream)
          peersRef.current.forEach((peer) => {
            stream.getTracks().forEach((track) => peer.addTrack(track, stream))
          })
        } else stream.getTracks().forEach((track) => track.stop())
      })
    return () => {
      active = false
      localStreamRef.current?.getTracks().forEach((track) => track.stop())
    }
  }, [])

  return {
    connectionState,
    localStream,
    remotePeers,
    toggleAudio: () =>
      localStream?.getAudioTracks().forEach((track) => {
        track.enabled = !track.enabled
      }),
    toggleVideo: () =>
      localStream?.getVideoTracks().forEach((track) => {
        track.enabled = !track.enabled
      }),
  }
}
