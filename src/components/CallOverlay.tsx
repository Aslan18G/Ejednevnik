import { useEffect, useRef, useState } from 'react'
import {
  Circle,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Square,
  Video,
  VideoOff,
} from 'lucide-react'
import type { CallSession } from '../hooks/useCallManager'
import { formatSeconds, getInitials } from '../utils/format'

interface CallOverlayProps {
  call: CallSession
  localStream: MediaStream | null
  remoteStream: MediaStream | null
  isMuted: boolean
  isCameraOff: boolean
  isRecording: boolean
  recordingStartedAt: number | null
  onAccept: () => void
  onDecline: () => void
  onEnd: () => void
  onToggleMute: () => void
  onToggleCamera: () => void
  onToggleRecord: () => void
}

export function CallOverlay({
  call,
  localStream,
  remoteStream,
  isMuted,
  isCameraOff,
  isRecording,
  recordingStartedAt,
  onAccept,
  onDecline,
  onEnd,
  onToggleMute,
  onToggleCamera,
  onToggleRecord,
}: CallOverlayProps) {
  const localVideoRef = useRef<HTMLVideoElement>(null)
  const remoteVideoRef = useRef<HTMLVideoElement>(null)
  const remoteAudioRef = useRef<HTMLAudioElement>(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (call.status !== 'active') return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [call.status])

  useEffect(() => {
    const video = localVideoRef.current
    if (video) {
      video.srcObject = localStream
      if (localStream) void video.play().catch(() => {})
    }
  }, [localStream, call.kind, call.status])

  useEffect(() => {
    const video = remoteVideoRef.current
    if (video) {
      video.srcObject = remoteStream
      if (remoteStream) void video.play().catch(() => {})
    }
    const audio = remoteAudioRef.current
    if (audio) {
      audio.srcObject = remoteStream
      if (remoteStream) void audio.play().catch(() => {})
    }
  }, [remoteStream, call.kind, call.status])

  const isVideo = call.kind === 'video'
  const initials = getInitials(call.peerName)
  const elapsed =
    call.status === 'active' && call.startedAt
      ? Math.max(0, Math.floor((now - call.startedAt) / 1000))
      : 0
  const recordingElapsed =
    isRecording && recordingStartedAt
      ? Math.max(0, Math.floor((now - recordingStartedAt) / 1000))
      : 0

  if (call.status === 'incoming') {
    return (
      <div className="call-overlay" role="dialog" aria-modal="true" aria-label="Входящий звонок">
        <div className="call-card call-ring-card">
          <div className="call-avatar-wrap">
            <span className="call-pulse" />
            <span className="call-pulse delay" />
            <div className="avatar avatar-xl call-avatar">{initials}</div>
          </div>
          <span className="call-eyebrow">
            {isVideo ? 'Входящий видеозвонок' : 'Входящий аудиозвонок'}
          </span>
          <h2>{call.peerName}</h2>
          <p className="call-sub">Вас вызывают в чате</p>
          <div className="call-ring-actions">
            <button
              type="button"
              className="call-action decline"
              onClick={onDecline}
            >
              <span className="call-action-circle">
                <PhoneOff size={22} />
              </span>
              <span>Отклонить</span>
            </button>
            <button
              type="button"
              className="call-action accept"
              onClick={onAccept}
            >
              <span className="call-action-circle">
                {isVideo ? <Video size={22} /> : <Phone size={22} />}
              </span>
              <span>Принять</span>
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (call.status === 'outgoing' || call.status === 'connecting') {
    return (
      <div className="call-overlay" role="dialog" aria-modal="true" aria-label="Звонок">
        <div className="call-card call-ring-card">
          <div className="call-avatar-wrap">
            <span className="call-pulse" />
            <span className="call-pulse delay" />
            <div className="avatar avatar-xl call-avatar">{initials}</div>
          </div>
          <span className="call-eyebrow">
            {isVideo ? 'Видеозвонок' : 'Аудиозвонок'}
          </span>
          <h2>{call.peerName}</h2>
          <p className="call-sub">
            {call.status === 'outgoing'
              ? 'Ожидаем ответа…'
              : 'Соединение…'}
          </p>
          <button type="button" className="call-action decline" onClick={onEnd}>
            <span className="call-action-circle">
              <PhoneOff size={22} />
            </span>
            <span>Отменить</span>
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="call-overlay call-active-overlay" role="dialog" aria-modal="true" aria-label="Активный звонок">
      <div className={`call-card call-active-card ${isVideo ? 'is-video' : 'is-audio'}`}>
        <div className="call-active-head">
          <div className="call-active-peer">
            <div className="avatar avatar-sm">{initials}</div>
            <div>
              <strong>{call.peerName}</strong>
              <span>{isVideo ? 'Видеозвонок' : 'Аудиозвонок'}</span>
            </div>
          </div>
          <div className="call-active-status">
            {isRecording && (
              <span className="call-record-badge">
                <i />
                Запись {formatSeconds(recordingElapsed)}
              </span>
            )}
            <span className="call-timer">{formatSeconds(elapsed)}</span>
          </div>
        </div>

        {isVideo ? (
          <div className="call-video-stage">
            {remoteStream ? (
              <video
                ref={remoteVideoRef}
                className="call-remote-video"
                autoPlay
                playsInline
              />
            ) : (
              <div className="call-waiting">
                <div className="avatar avatar-xl call-avatar">{initials}</div>
                <span>Ожидание видео…</span>
              </div>
            )}
            {localStream && (
              <video
                ref={localVideoRef}
                className={`call-local-video ${isCameraOff ? 'camera-off' : ''}`}
                autoPlay
                playsInline
                muted
              />
            )}
          </div>
        ) : (
          <div className="call-audio-stage">
            <div className="call-avatar-wrap">
              <span className="call-pulse" />
              <span className="call-pulse delay" />
              <div className="avatar avatar-xl call-avatar">{initials}</div>
            </div>
            <h2>{call.peerName}</h2>
            <p className="call-sub">Разговор идёт</p>
            <audio ref={remoteAudioRef} autoPlay />
          </div>
        )}

        <div className="call-controls">
          <button
            type="button"
            className={`call-control ${isMuted ? 'is-off' : ''}`}
            onClick={onToggleMute}
            aria-label={isMuted ? 'Включить микрофон' : 'Выключить микрофон'}
            title={isMuted ? 'Включить микрофон' : 'Выключить микрофон'}
          >
            {isMuted ? <MicOff size={20} /> : <Mic size={20} />}
          </button>
          {isVideo && (
            <button
              type="button"
              className={`call-control ${isCameraOff ? 'is-off' : ''}`}
              onClick={onToggleCamera}
              aria-label={isCameraOff ? 'Включить камеру' : 'Выключить камеру'}
              title={isCameraOff ? 'Включить камеру' : 'Выключить камеру'}
            >
              {isCameraOff ? <VideoOff size={20} /> : <Video size={20} />}
            </button>
          )}
          <button
            type="button"
            className={`call-control record ${isRecording ? 'is-recording' : ''}`}
            onClick={onToggleRecord}
            aria-label={
              isRecording
                ? 'Остановить запись тренировки'
                : 'Начать запись тренировки'
            }
            title={
              isRecording
                ? 'Остановить запись тренировки'
                : 'Записать тренировку в чат'
            }
          >
            {isRecording ? (
              <Square size={18} fill="currentColor" />
            ) : (
              <Circle size={20} fill="currentColor" />
            )}
          </button>
          <button
            type="button"
            className="call-control hangup"
            onClick={onEnd}
            aria-label="Завершить звонок"
            title="Завершить звонок"
          >
            <PhoneOff size={20} />
          </button>
        </div>
      </div>
    </div>
  )
}
