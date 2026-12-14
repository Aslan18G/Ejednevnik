import { useEffect, useRef, useState } from 'react'
import {
  profileDisplayName,
  profileUserId,
  type UserProfile,
} from '../utils/profile'

export type GroupCallKind = 'audio' | 'video'

export interface GroupParticipant {
  userId: string
  name: string
}

export interface GroupCallSession {
  callId: string
  title: string
  kind: GroupCallKind
  hostUserId: string
  hostName: string
  isHost: boolean
  status: 'incoming' | 'active'
  startedAt: number
  participants: GroupParticipant[]
}

export interface StartGroupCallPayload {
  title: string
  kind: GroupCallKind
  invitees: string[]
}

function getWsUrl(): string {
  const env = import.meta.env.VITE_API_URL as string | undefined
  if (env) {
    try {
      const url = new URL(env, window.location.origin)
      url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
      url.pathname = '/ws'
      url.search = ''
      return url.toString()
    } catch {
      // fall through
    }
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${proto}//${window.location.host}/ws`
}

function mediaErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    if (
      error.name === 'NotAllowedError' ||
      error.name === 'PermissionDeniedError' ||
      error.name === 'SecurityError'
    ) {
      return 'Разрешите доступ к микрофону и камере'
    }
    if (error.name === 'NotFoundError') {
      return 'Микрофон или камера не найдены'
    }
    if (error.name === 'NotReadableError') {
      return 'Камера или микрофон уже используются'
    }
  }
  return 'Не удалось получить доступ к камере и микрофону'
}

export function useGroupCallManager(profile: UserProfile) {
  const [groupCall, setGroupCall] = useState<GroupCallSession | null>(null)
  const [localStream, setLocalStream] = useState<MediaStream | null>(null)
  const [remoteStreams, setRemoteStreams] = useState<
    Record<string, MediaStream>
  >({})
  const [isMuted, setIsMuted] = useState(false)
  const [isCameraOff, setIsCameraOff] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const wsRef = useRef<WebSocket | null>(null)
  const groupCallRef = useRef<GroupCallSession | null>(null)
  const localStreamRef = useRef<MediaStream | null>(null)
  const mediaPromiseRef = useRef<Promise<MediaStream> | null>(null)
  const pcsRef = useRef(new Map<string, RTCPeerConnection>())
  const pendingCandidatesRef = useRef(new Map<string, RTCIceCandidateInit[]>())
  const remoteStreamsRef = useRef<Record<string, MediaStream>>({})
  const noticeTimerRef = useRef<number | null>(null)
  const profileRef = useRef(profile)
  profileRef.current = profile
  const messageHandlerRef = useRef<(msg: Record<string, unknown>) => void>(
    () => {},
  )

  function setSession(next: GroupCallSession | null) {
    groupCallRef.current = next
    setGroupCall(next)
  }

  function showNotice(message: string) {
    setNotice(message)
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current)
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice(null)
      noticeTimerRef.current = null
    }, 4500)
  }

  function sendWs(payload: Record<string, unknown>): boolean {
    const ws = wsRef.current
    if (!ws || ws.readyState !== WebSocket.OPEN) return false
    try {
      ws.send(JSON.stringify(payload))
      return true
    } catch {
      return false
    }
  }

  function removePeer(peerUserId: string) {
    const pc = pcsRef.current.get(peerUserId)
    if (pc) {
      try {
        pc.onicecandidate = null
        pc.ontrack = null
        pc.onconnectionstatechange = null
        pc.close()
      } catch {
        // ignore
      }
      pcsRef.current.delete(peerUserId)
    }
    pendingCandidatesRef.current.delete(peerUserId)
    if (remoteStreamsRef.current[peerUserId]) {
      delete remoteStreamsRef.current[peerUserId]
      setRemoteStreams({ ...remoteStreamsRef.current })
    }
  }

  function cleanupPeers() {
    for (const peerUserId of [...pcsRef.current.keys()]) {
      removePeer(peerUserId)
    }
    pcsRef.current.clear()
    pendingCandidatesRef.current.clear()
    remoteStreamsRef.current = {}
    setRemoteStreams({})
  }

  function cleanupLocal() {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        try {
          track.stop()
        } catch {
          // ignore
        }
      })
      localStreamRef.current = null
    }
    mediaPromiseRef.current = null
    setLocalStream(null)
    setIsMuted(false)
    setIsCameraOff(false)
  }

  function finishLocal(message?: string) {
    cleanupPeers()
    cleanupLocal()
    setSession(null)
    if (message) showNotice(message)
  }

  function ensureLocalStream(kind: GroupCallKind): Promise<MediaStream> {
    if (localStreamRef.current) return Promise.resolve(localStreamRef.current)
    if (!mediaPromiseRef.current) {
      mediaPromiseRef.current = (async () => {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('unsupported')
        }
        const stream = await navigator.mediaDevices.getUserMedia(
          kind === 'video'
            ? { audio: true, video: { facingMode: 'user' } }
            : { audio: true, video: false },
        )
        localStreamRef.current = stream
        setLocalStream(stream)
        return stream
      })()
    }
    return mediaPromiseRef.current.catch((error) => {
      mediaPromiseRef.current = null
      throw error
    })
  }

  function ensurePeer(
    peerUserId: string,
    callId: string,
  ): RTCPeerConnection {
    const existing = pcsRef.current.get(peerUserId)
    if (existing) return existing
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
    })
    pcsRef.current.set(peerUserId, pc)

    const stream = new MediaStream()
    remoteStreamsRef.current[peerUserId] = stream
    setRemoteStreams({ ...remoteStreamsRef.current })

    const local = localStreamRef.current
    if (local) {
      local.getTracks().forEach((track) => pc.addTrack(track, local))
    }

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sendWs({
          type: 'group:signal',
          callId,
          toUserId: peerUserId,
          data: { type: 'candidate', candidate: event.candidate.toJSON() },
        })
      }
    }
    pc.ontrack = (event) => {
      const target = remoteStreamsRef.current[peerUserId] ?? new MediaStream()
      if (event.streams && event.streams[0]) {
        event.streams[0].getTracks().forEach((track) => {
          if (!target.getTracks().includes(track)) target.addTrack(track)
        })
      } else if (!target.getTracks().includes(event.track)) {
        target.addTrack(event.track)
      }
      remoteStreamsRef.current[peerUserId] = target
      setRemoteStreams({ ...remoteStreamsRef.current })
    }
    return pc
  }

  async function flushCandidates(peerUserId: string, pc: RTCPeerConnection) {
    const list = pendingCandidatesRef.current.get(peerUserId) ?? []
    pendingCandidatesRef.current.delete(peerUserId)
    for (const candidate of list) {
      try {
        await pc.addIceCandidate(candidate)
      } catch {
        // ignore stale candidate
      }
    }
  }

  async function createOfferTo(peerUserId: string, callId: string) {
    const current = groupCallRef.current
    if (!current || current.callId !== callId) return
    try {
      await ensureLocalStream(current.kind)
      const pc = ensurePeer(peerUserId, callId)
      const offer = await pc.createOffer()
      await pc.setLocalDescription(offer)
      sendWs({
        type: 'group:signal',
        callId,
        toUserId: peerUserId,
        data: { type: 'offer', sdp: pc.localDescription },
      })
    } catch {
      showNotice('Не удалось подключить участника к созвону')
    }
  }

  async function handleOffer(
    callId: string,
    fromUserId: string,
    sdp: RTCSessionDescriptionInit,
  ) {
    const current = groupCallRef.current
    if (!current || current.callId !== callId) return
    try {
      await ensureLocalStream(current.kind)
      const pc = ensurePeer(fromUserId, callId)
      await pc.setRemoteDescription(new RTCSessionDescription(sdp))
      await flushCandidates(fromUserId, pc)
      const answer = await pc.createAnswer()
      await pc.setLocalDescription(answer)
      sendWs({
        type: 'group:signal',
        callId,
        toUserId: fromUserId,
        data: { type: 'answer', sdp: pc.localDescription },
      })
    } catch {
      showNotice('Не удалось подключиться к участнику созвона')
    }
  }

  async function handleAnswer(
    callId: string,
    fromUserId: string,
    sdp: RTCSessionDescriptionInit,
  ) {
    const current = groupCallRef.current
    if (!current || current.callId !== callId) return
    const pc = pcsRef.current.get(fromUserId)
    if (!pc) return
    try {
      await pc.setRemoteDescription(new RTCSessionDescription(sdp))
      await flushCandidates(fromUserId, pc)
    } catch {
      // ignore
    }
  }

  async function handleCandidate(
    fromUserId: string,
    candidate: RTCIceCandidateInit,
  ) {
    const pc = pcsRef.current.get(fromUserId)
    if (pc && pc.remoteDescription) {
      try {
        await pc.addIceCandidate(candidate)
      } catch {
        // ignore
      }
    } else {
      const list = pendingCandidatesRef.current.get(fromUserId) ?? []
      list.push(candidate)
      pendingCandidatesRef.current.set(fromUserId, list)
    }
  }

  function handleWsMessage(msg: Record<string, unknown>) {
    const type = msg.type
    if (type === 'group:incoming') {
      if (groupCallRef.current) {
        sendWs({ type: 'group:decline', callId: msg.callId })
        return
      }
      setSession({
        callId: String(msg.callId),
        title: String(msg.title || 'Групповой созвон'),
        kind: msg.kind === 'audio' ? 'audio' : 'video',
        hostUserId: String(msg.hostUserId),
        hostName: String(msg.hostName || 'Организатор'),
        isHost: false,
        status: 'incoming',
        startedAt: Date.now(),
        participants: [
          {
            userId: String(msg.hostUserId),
            name: String(msg.hostName || 'Организатор'),
          },
        ],
      })
      return
    }
    if (type === 'group:created') {
      const current = groupCallRef.current
      if (!current || current.callId !== msg.callId) return
      const online = Array.isArray(msg.online) ? msg.online.length : 0
      const offline = Array.isArray(msg.offline) ? msg.offline.length : 0
      const busy = Array.isArray(msg.busy) ? msg.busy.length : 0
      const parts: string[] = []
      if (online) parts.push(`${online} в сети`)
      if (offline) parts.push(`${offline} не в сети`)
      if (busy) parts.push(`${busy} заняты`)
      if (parts.length > 0) {
        showNotice(`Приглашение отправлено: ${parts.join(', ')}`)
      }
      return
    }
    if (type === 'group:roster') {
      const current = groupCallRef.current
      if (!current || current.callId !== msg.callId) return
      const rawParticipants = Array.isArray(msg.participants)
        ? (msg.participants as { userId: string; name: string }[])
        : []
      const participants = rawParticipants.map((item) => ({
        userId: String(item.userId),
        name: String(item.name || 'Участник'),
      }))
      setSession({
        ...current,
        status: 'active',
        title: msg.title ? String(msg.title) : current.title,
        kind: msg.kind === 'audio' ? 'audio' : current.kind,
        hostUserId: String(msg.hostUserId || current.hostUserId),
        hostName: String(msg.hostName || current.hostName),
        startedAt: current.startedAt || Date.now(),
        participants,
      })
      return
    }
    if (type === 'group:participant-joined') {
      const current = groupCallRef.current
      if (!current || current.callId !== msg.callId) return
      const raw = msg.participant as
        | { userId?: string; name?: string }
        | undefined
      if (!raw?.userId) return
      const participant: GroupParticipant = {
        userId: String(raw.userId),
        name: String(raw.name || 'Участник'),
      }
      if (participant.userId === profileUserId(profileRef.current)) return
      const exists = current.participants.some(
        (item) => item.userId === participant.userId,
      )
      const participants = exists
        ? current.participants.map((item) =>
            item.userId === participant.userId ? participant : item,
          )
        : [...current.participants, participant]
      setSession({ ...current, participants })
      void createOfferTo(participant.userId, current.callId)
      return
    }
    if (type === 'group:participant-left') {
      const current = groupCallRef.current
      if (!current || current.callId !== msg.callId) return
      const userId = String(msg.userId || '')
      removePeer(userId)
      setSession({
        ...current,
        participants: current.participants.filter(
          (item) => item.userId !== userId,
        ),
      })
      return
    }
    if (type === 'group:ended') {
      const current = groupCallRef.current
      if (!current || current.callId !== msg.callId) return
      finishLocal(
        msg.reason === 'host-ended'
          ? 'Групповой созвон завершён организатором'
          : 'Групповой созвон завершён',
      )
      return
    }
    if (type === 'group:declined') {
      const current = groupCallRef.current
      if (current && current.callId === msg.callId && current.isHost) {
        showNotice(`${msg.name || 'Участник'} отклонил приглашение`)
      }
      return
    }
    if (type === 'group:signal') {
      const current = groupCallRef.current
      if (!current || current.callId !== msg.callId) return
      const fromUserId = String(msg.fromUserId || '')
      if (!fromUserId) return
      const data = (msg.data ?? {}) as Record<string, unknown>
      if (!current.participants.some((item) => item.userId === fromUserId)) {
        setSession({
          ...current,
          participants: [
            ...current.participants,
            { userId: fromUserId, name: 'Участник' },
          ],
        })
      }
      if (data.type === 'offer' && data.sdp) {
        void handleOffer(
          current.callId,
          fromUserId,
          data.sdp as RTCSessionDescriptionInit,
        )
      } else if (data.type === 'answer' && data.sdp) {
        void handleAnswer(
          current.callId,
          fromUserId,
          data.sdp as RTCSessionDescriptionInit,
        )
      } else if (data.type === 'candidate' && data.candidate) {
        void handleCandidate(
          fromUserId,
          data.candidate as RTCIceCandidateInit,
        )
      }
      return
    }
    if (type === 'group:error') {
      const current = groupCallRef.current
      if (current && current.callId === msg.callId) {
        const text =
          msg.reason === 'busy'
            ? 'Вы уже участвуете в другом звонке'
            : msg.reason === 'not-found'
              ? 'Созвон уже завершён'
              : 'Не удалось выполнить действие созвона'
        finishLocal(text)
      }
    }
  }
  messageHandlerRef.current = handleWsMessage

  const userId = profileUserId(profile)
  const displayName = profileDisplayName(profile)

  useEffect(() => {
    if (!userId) return
    let disposed = false
    let retryTimer: number | null = null
    let ws: WebSocket | null = null

    const connect = () => {
      if (disposed) return
      ws = new WebSocket(getWsUrl())
      wsRef.current = ws
      ws.onopen = () => {
        if (ws?.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              type: 'hello',
              userId,
              role: profileRef.current.mode,
              name: profileDisplayName(profileRef.current),
            }),
          )
        }
      }
      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(String(event.data)) as Record<
            string,
            unknown
          >
          messageHandlerRef.current(data)
        } catch {
          // ignore malformed messages
        }
      }
      ws.onclose = () => {
        if (wsRef.current === ws) wsRef.current = null
        if (!disposed) retryTimer = window.setTimeout(connect, 2000)
      }
      ws.onerror = () => {
        try {
          ws?.close()
        } catch {
          // ignore
        }
      }
    }

    connect()

    return () => {
      disposed = true
      if (retryTimer !== null) window.clearTimeout(retryTimer)
      try {
        ws?.close()
      } catch {
        // ignore
      }
      if (wsRef.current === ws) wsRef.current = null
      if (groupCallRef.current) finishLocal()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId])

  useEffect(() => {
    return () => {
      cleanupPeers()
      cleanupLocal()
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function startGroupCall(payload: StartGroupCallPayload) {
    if (groupCallRef.current) {
      showNotice('Вы уже в созвоне')
      return
    }
    if (!userId) {
      showNotice('Сначала выберите профиль')
      return
    }
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      showNotice('Нет соединения с сервером звонков')
      return
    }
    try {
      await ensureLocalStream(payload.kind)
    } catch (error) {
      showNotice(mediaErrorMessage(error))
      return
    }
    const callId = crypto.randomUUID()
    const session: GroupCallSession = {
      callId,
      title: payload.title.trim() || 'Групповой созвон',
      kind: payload.kind,
      hostUserId: userId,
      hostName: displayName,
      isHost: true,
      status: 'active',
      startedAt: Date.now(),
      participants: [{ userId, name: displayName }],
    }
    setSession(session)
    const sent = sendWs({
      type: 'group:invite',
      callId,
      title: session.title,
      kind: session.kind,
      invitees: payload.invitees,
    })
    if (!sent) {
      finishLocal('Нет соединения с сервером звонков')
    }
  }

  async function acceptGroupCall() {
    const current = groupCallRef.current
    if (!current || current.status !== 'incoming') return
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      finishLocal('Нет соединения с сервером звонков')
      return
    }
    try {
      await ensureLocalStream(current.kind)
    } catch (error) {
      sendWs({ type: 'group:decline', callId: current.callId })
      finishLocal(mediaErrorMessage(error))
      return
    }
    const fresh = groupCallRef.current
    if (!fresh || fresh.callId !== current.callId) return
    setSession({
      ...fresh,
      status: 'active',
      startedAt: Date.now(),
    })
    sendWs({ type: 'group:accept', callId: current.callId })
  }

  function declineGroupCall() {
    const current = groupCallRef.current
    if (!current) return
    sendWs({ type: 'group:decline', callId: current.callId })
    finishLocal()
  }

  function leaveGroupCall() {
    const current = groupCallRef.current
    if (!current) return
    if (current.isHost) {
      sendWs({ type: 'group:end', callId: current.callId })
    } else if (current.status === 'incoming') {
      sendWs({ type: 'group:decline', callId: current.callId })
    } else {
      sendWs({ type: 'group:leave', callId: current.callId })
    }
    finishLocal()
  }

  function toggleMute() {
    const next = !isMuted
    localStreamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = !next
    })
    setIsMuted(next)
  }

  function toggleCamera() {
    const next = !isCameraOff
    localStreamRef.current?.getVideoTracks().forEach((track) => {
      track.enabled = !next
    })
    setIsCameraOff(next)
  }

  return {
    groupCall,
    groupLocalStream: localStream,
    groupRemoteStreams: remoteStreams,
    groupIsMuted: isMuted,
    groupIsCameraOff: isCameraOff,
    groupNotice: notice,
    startGroupCall,
    acceptGroupCall,
    declineGroupCall,
    leaveGroupCall,
    toggleGroupMute: toggleMute,
    toggleGroupCamera: toggleCamera,
  }
}
