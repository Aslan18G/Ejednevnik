import { useEffect, useRef, useState } from 'react'
import { uploadRecording } from '../api'
import {
  profileDisplayName,
  profileUserId,
  type UserProfile,
} from '../utils/profile'

export type CallKind = 'audio' | 'video'
export type CallDirection = 'outgoing' | 'incoming'
export type CallStatus = 'outgoing' | 'incoming' | 'connecting' | 'active'

export interface CallSession {
  callId: string
  chatId: string
  kind: CallKind
  peerUserId: string
  peerName: string
  direction: CallDirection
  status: CallStatus
  startedAt?: number
}

export interface CallTarget {
  chatId: string
  peerUserId: string
  peerName: string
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

export function useCallManager(profile: UserProfile) {
  const [call, setCall] = useState<CallSession | null>(null)
  const [localStream, setLocalStream] = useState<MediaStream | null>(null)
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null)
  const [isMuted, setIsMuted] = useState(false)
  const [isCameraOff, setIsCameraOff] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [onlineUsers, setOnlineUsers] = useState<Set<string>>(new Set())
  const [isRecording, setIsRecording] = useState(false)
  const [recordingStartedAt, setRecordingStartedAt] = useState<number | null>(
    null,
  )

  const wsRef = useRef<WebSocket | null>(null)
  const callRef = useRef<CallSession | null>(null)
  const pcRef = useRef<RTCPeerConnection | null>(null)
  const localStreamRef = useRef<MediaStream | null>(null)
  const mediaPromiseRef = useRef<Promise<MediaStream> | null>(null)
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([])
  const remoteDescSetRef = useRef(false)
  const tracksAddedRef = useRef(false)
  const noticeTimerRef = useRef<number | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const recorderChunksRef = useRef<Blob[]>([])
  const recordingStartedAtRef = useRef<number | null>(null)
  const recordingContextRef = useRef<{
    chatId: string
    kind: CallKind
    peerName: string
  } | null>(null)
  const recorderCleanupRef = useRef<(() => void) | null>(null)
  const isRecordingRef = useRef(false)
  const profileRef = useRef(profile)
  profileRef.current = profile
  const messageHandlerRef = useRef<(msg: Record<string, unknown>) => void>(
    () => {},
  )

  function setSession(next: CallSession | null) {
    callRef.current = next
    setCall(next)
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

  function cleanupMedia() {
    if (pcRef.current) {
      try {
        pcRef.current.onicecandidate = null
        pcRef.current.ontrack = null
        pcRef.current.onconnectionstatechange = null
        pcRef.current.close()
      } catch {
        // ignore
      }
      pcRef.current = null
    }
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
    pendingCandidatesRef.current = []
    remoteDescSetRef.current = false
    tracksAddedRef.current = false
    setLocalStream(null)
    setRemoteStream(null)
    setIsMuted(false)
    setIsCameraOff(false)
  }

  function cleanupRecorderResources() {
    const cleanup = recorderCleanupRef.current
    recorderCleanupRef.current = null
    if (cleanup) {
      try {
        cleanup()
      } catch {
        // ignore
      }
    }
  }

  function finalizeRecording() {
    const context = recordingContextRef.current
    const startedAt = recordingStartedAtRef.current
    const recorder = recorderRef.current
    const chunks = recorderChunksRef.current.slice()
    const mimeType =
      recorder?.mimeType ||
      (context?.kind === 'video' ? 'video/webm' : 'audio/webm')
    const durationMs = startedAt ? Math.max(100, Date.now() - startedAt) : 0
    recorderRef.current = null
    recorderChunksRef.current = []
    recordingContextRef.current = null
    recordingStartedAtRef.current = null
    isRecordingRef.current = false
    setIsRecording(false)
    setRecordingStartedAt(null)
    cleanupRecorderResources()

    if (!context || chunks.length === 0) return
    const blob = new Blob(chunks, { type: mimeType })
    if (blob.size === 0) return
    const uploader =
      profileRef.current.mode === 'trainer' ? 'trainer' : 'student'
    const title = `${context.kind === 'video' ? 'Видеотренировка' : 'Аудиотренировка'} · ${context.peerName}`
    void uploadRecording(context.chatId, blob, {
      uploader,
      title,
      durationMs,
    })
      .then(() => {
        showNotice('Запись тренировки сохранена в чат')
      })
      .catch((error: unknown) => {
        showNotice(
          error instanceof Error
            ? error.message
            : 'Не удалось сохранить запись тренировки',
        )
      })
  }

  function startRecording() {
    const current = callRef.current
    if (!current || current.status !== 'active' || isRecordingRef.current) {
      return
    }
    if (typeof MediaRecorder === 'undefined') {
      showNotice('Браузер не поддерживает запись звонков')
      return
    }
    try {
      const local = localStreamRef.current
      const remote = remoteStream
      const audioCtx = new AudioContext()
      const destination = audioCtx.createMediaStreamDestination()
      let hasMixedAudio = false
      if (remote && remote.getAudioTracks().length > 0) {
        audioCtx
          .createMediaStreamSource(new MediaStream(remote.getAudioTracks()))
          .connect(destination)
        hasMixedAudio = true
      }
      if (local && local.getAudioTracks().length > 0) {
        audioCtx
          .createMediaStreamSource(new MediaStream(local.getAudioTracks()))
          .connect(destination)
        hasMixedAudio = true
      }
      const tracks: MediaStreamTrack[] = []
      if (hasMixedAudio) {
        tracks.push(...destination.stream.getAudioTracks())
      }
      if (current.kind === 'video' && remote) {
        tracks.push(...remote.getVideoTracks())
      }
      if (tracks.length === 0 && local) tracks.push(...local.getTracks())
      if (tracks.length === 0) {
        audioCtx.close().catch(() => {})
        showNotice('Нет потоков для записи')
        return
      }
      const candidates =
        current.kind === 'video'
          ? [
              'video/webm;codecs=vp9,opus',
              'video/webm;codecs=vp8,opus',
              'video/webm',
            ]
          : ['audio/webm;codecs=opus', 'audio/webm']
      const mimeType = candidates.find((item) =>
        MediaRecorder.isTypeSupported(item),
      )
      const recorder = new MediaRecorder(
        new MediaStream(tracks),
        mimeType ? { mimeType } : undefined,
      )
      recorderChunksRef.current = []
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          recorderChunksRef.current.push(event.data)
        }
      }
      recorder.onstop = () => finalizeRecording()
      recorderRef.current = recorder
      recorderCleanupRef.current = () => {
        destination.stream.getTracks().forEach((track) => track.stop())
        void audioCtx.close().catch(() => {})
      }
      recordingContextRef.current = {
        chatId: current.chatId,
        kind: current.kind,
        peerName: current.peerName,
      }
      const startedAt = Date.now()
      recordingStartedAtRef.current = startedAt
      isRecordingRef.current = true
      setIsRecording(true)
      setRecordingStartedAt(startedAt)
      recorder.start(1000)
      showNotice('Идёт запись онлайн-тренировки')
    } catch {
      showNotice('Не удалось начать запись тренировки')
    }
  }

  function stopRecording() {
    const recorder = recorderRef.current
    if (!recorder || recorder.state === 'inactive') return
    try {
      recorder.stop()
    } catch {
      // ignore
    }
  }

  function toggleRecording() {
    if (isRecordingRef.current) stopRecording()
    else startRecording()
  }

  function finishLocalCall(message?: string) {
    if (isRecordingRef.current) stopRecording()
    cleanupMedia()
    setSession(null)
    if (message) showNotice(message)
  }

  function failCall(error: unknown) {
    const current = callRef.current
    let message = 'Не удалось совершить звонок'
    if (error instanceof Error) {
      if (
        error.name === 'NotAllowedError' ||
        error.name === 'PermissionDeniedError' ||
        error.name === 'SecurityError'
      ) {
        message = 'Разрешите доступ к микрофону и камере'
      } else if (error.name === 'NotFoundError') {
        message = 'Микрофон или камера не найдены'
      } else if (error.name === 'NotReadableError') {
        message = 'Камера или микрофон уже используются'
      }
    }
    if (current) {
      sendWs({ type: 'call:end', callId: current.callId })
    }
    finishLocalCall(message)
  }

  function ensureLocalStream(kind: CallKind): Promise<MediaStream> {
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

  function ensurePeer(callId: string): RTCPeerConnection {
    if (pcRef.current) return pcRef.current
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
    })
    pcRef.current = pc
    const remote = new MediaStream()
    setRemoteStream(remote)

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sendWs({
          type: 'webrtc:signal',
          callId,
          data: { type: 'candidate', candidate: event.candidate.toJSON() },
        })
      }
    }
    pc.ontrack = (event) => {
      if (event.streams && event.streams[0]) {
        event.streams[0].getTracks().forEach((track) => {
          if (!remote.getTracks().includes(track)) remote.addTrack(track)
        })
      } else if (!remote.getTracks().includes(event.track)) {
        remote.addTrack(event.track)
      }
      setRemoteStream(remote)
    }
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        const current = callRef.current
        if (current && current.callId === callId && current.status !== 'active') {
          setSession({
            ...current,
            status: 'active',
            startedAt: current.startedAt ?? Date.now(),
          })
        }
      } else if (pc.connectionState === 'failed') {
        sendWs({ type: 'call:end', callId })
        finishLocalCall('Не удалось установить соединение')
      }
    }
    return pc
  }

  function attachLocalTracks(pc: RTCPeerConnection, stream: MediaStream) {
    if (tracksAddedRef.current) return
    stream.getTracks().forEach((track) => pc.addTrack(track, stream))
    tracksAddedRef.current = true
  }

  async function flushCandidates(pc: RTCPeerConnection) {
    const candidates = pendingCandidatesRef.current
    pendingCandidatesRef.current = []
    for (const candidate of candidates) {
      try {
        await pc.addIceCandidate(candidate)
      } catch {
        // ignore stale candidates
      }
    }
  }

  async function handleOffer(callId: string, sdp: RTCSessionDescriptionInit) {
    const current = callRef.current
    if (!current || current.callId !== callId) return
    try {
      const stream = await ensureLocalStream(current.kind)
      const pc = ensurePeer(callId)
      attachLocalTracks(pc, stream)
      await pc.setRemoteDescription(new RTCSessionDescription(sdp))
      remoteDescSetRef.current = true
      await flushCandidates(pc)
      const answer = await pc.createAnswer()
      await pc.setLocalDescription(answer)
      sendWs({
        type: 'webrtc:signal',
        callId,
        data: { type: 'answer', sdp: pc.localDescription },
      })
    } catch (error) {
      failCall(error)
    }
  }

  async function handleAnswer(callId: string, sdp: RTCSessionDescriptionInit) {
    const current = callRef.current
    if (!current || current.callId !== callId) return
    const pc = pcRef.current
    if (!pc) return
    try {
      await pc.setRemoteDescription(new RTCSessionDescription(sdp))
      remoteDescSetRef.current = true
      await flushCandidates(pc)
    } catch (error) {
      failCall(error)
    }
  }

  async function handleCandidate(callId: string, candidate: RTCIceCandidateInit) {
    const current = callRef.current
    if (!current || current.callId !== callId) return
    const pc = pcRef.current
    if (pc && remoteDescSetRef.current) {
      try {
        await pc.addIceCandidate(candidate)
      } catch {
        // ignore bad candidate
      }
    } else {
      pendingCandidatesRef.current.push(candidate)
    }
  }

  async function handleAccepted(msg: { callId: string }) {
    const current = callRef.current
    if (!current || current.callId !== msg.callId) return
    if (current.direction !== 'outgoing' || current.status !== 'outgoing') {
      return
    }
    setSession({ ...current, status: 'connecting' })
    try {
      const stream = await ensureLocalStream(current.kind)
      const fresh = callRef.current
      if (!fresh || fresh.callId !== current.callId) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      const pc = ensurePeer(current.callId)
      attachLocalTracks(pc, stream)
      const offer = await pc.createOffer()
      await pc.setLocalDescription(offer)
      sendWs({
        type: 'webrtc:signal',
        callId: current.callId,
        data: { type: 'offer', sdp: pc.localDescription },
      })
    } catch (error) {
      failCall(error)
    }
  }

  function handleWsMessage(msg: Record<string, unknown>) {
    const type = msg.type
    if (type === 'hello-ok') {
      const online = Array.isArray(msg.online) ? (msg.online as string[]) : []
      setOnlineUsers(new Set(online))
      return
    }
    if (type === 'presence') {
      const userId = typeof msg.userId === 'string' ? msg.userId : ''
      if (!userId) return
      setOnlineUsers((prev) => {
        const next = new Set(prev)
        if (msg.online) next.add(userId)
        else next.delete(userId)
        return next
      })
      return
    }
    if (type === 'call:incoming') {
      if (callRef.current) {
        sendWs({ type: 'call:decline', callId: msg.callId })
        return
      }
      setSession({
        callId: String(msg.callId),
        chatId: String(msg.chatId),
        kind: msg.kind === 'video' ? 'video' : 'audio',
        peerUserId: String(msg.fromUserId),
        peerName: String(msg.fromName || 'Пользователь'),
        direction: 'incoming',
        status: 'incoming',
      })
      return
    }
    if (type === 'call:accepted') {
      void handleAccepted({ callId: String(msg.callId) })
      return
    }
    if (type === 'call:declined') {
      if (callRef.current?.callId === msg.callId) {
        finishLocalCall('Звонок отклонён')
      }
      return
    }
    if (type === 'call:cancelled') {
      if (callRef.current?.callId === msg.callId) {
        finishLocalCall()
      }
      return
    }
    if (type === 'call:ended') {
      const current = callRef.current
      if (!current || current.callId !== msg.callId) return
      const wasActive = current.status === 'active'
      let text = ''
      if (msg.reason === 'timeout' || msg.reason === 'no-answer') {
        text = 'Нет ответа'
      } else if (msg.reason === 'cancelled') {
        text = 'Звонок отменён'
      } else if (msg.reason === 'disconnected') {
        text = 'Соединение прервано'
      } else if (!wasActive && current.direction === 'outgoing') {
        text = 'Звонок завершён'
      }
      finishLocalCall(text)
      return
    }
    if (type === 'call:unavailable') {
      if (callRef.current?.callId === msg.callId) {
        const text =
          msg.reason === 'offline'
            ? 'Абонент не в сети'
            : msg.reason === 'busy'
              ? 'Абонент сейчас занят'
              : 'Не удалось позвонить'
        finishLocalCall(text)
      }
      return
    }
    if (type === 'call:signal') {
      const current = callRef.current
      if (!current || current.callId !== msg.callId) return
      const data = (msg.data ?? {}) as Record<string, unknown>
      if (data.type === 'offer' && data.sdp) {
        void handleOffer(
          String(msg.callId),
          data.sdp as RTCSessionDescriptionInit,
        )
      } else if (data.type === 'answer' && data.sdp) {
        void handleAnswer(
          String(msg.callId),
          data.sdp as RTCSessionDescriptionInit,
        )
      } else if (data.type === 'candidate' && data.candidate) {
        void handleCandidate(
          String(msg.callId),
          data.candidate as RTCIceCandidateInit,
        )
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
          // ignore malformed signaling messages
        }
      }
      ws.onclose = () => {
        if (wsRef.current === ws) wsRef.current = null
        if (!disposed) {
          retryTimer = window.setTimeout(connect, 2000)
        }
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
      if (callRef.current) finishLocalCall()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, displayName])

  useEffect(() => {
    return () => {
      if (isRecordingRef.current) stopRecording()
      cleanupMedia()
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function startCall(target: CallTarget, kind: CallKind) {
    if (callRef.current) {
      showNotice('Вы уже в звонке')
      return
    }
    if (!userId) {
      showNotice('Сначала выберите профиль')
      return
    }
    const callId = crypto.randomUUID()
    const sent = sendWs({
      type: 'call:invite',
      callId,
      chatId: target.chatId,
      kind,
    })
    if (!sent) {
      showNotice('Нет соединения с сервером звонков')
      return
    }
    setSession({
      callId,
      chatId: target.chatId,
      kind,
      peerUserId: target.peerUserId,
      peerName: target.peerName,
      direction: 'outgoing',
      status: 'outgoing',
    })
  }

  function acceptCall() {
    const current = callRef.current
    if (!current || current.direction !== 'incoming' || current.status !== 'incoming') {
      return
    }
    setSession({ ...current, status: 'connecting' })
    sendWs({ type: 'call:accept', callId: current.callId })
    ensureLocalStream(current.kind).catch((error) => {
      sendWs({ type: 'call:end', callId: current.callId })
      failCall(error)
    })
  }

  function declineCall() {
    const current = callRef.current
    if (!current) return
    sendWs({ type: 'call:decline', callId: current.callId })
    finishLocalCall()
  }

  function endCall() {
    const current = callRef.current
    if (!current) return
    if (current.direction === 'outgoing' && current.status === 'outgoing') {
      sendWs({ type: 'call:cancel', callId: current.callId })
    } else {
      sendWs({ type: 'call:end', callId: current.callId })
    }
    finishLocalCall()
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
    call,
    localStream,
    remoteStream,
    isMuted,
    isCameraOff,
    isRecording,
    recordingStartedAt,
    notice,
    onlineUsers,
    startCall,
    acceptCall,
    declineCall,
    endCall,
    toggleMute,
    toggleCamera,
    toggleRecording,
  }
}
