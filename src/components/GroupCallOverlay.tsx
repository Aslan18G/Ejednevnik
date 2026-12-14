import { useEffect, useRef, useState } from 'react'
import {
  Camera,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Users,
  Video,
  VideoOff,
} from 'lucide-react'
import type { GroupCallSession } from '../hooks/useGroupCallManager'
import { formatSeconds, getInitials } from '../utils/format'

interface GroupCallOverlayProps {
  session: GroupCallSession
  localStream: MediaStream | null
  remoteStreams: Record<string, MediaStream>
  isMuted: boolean
  isCameraOff: boolean
  selfUserId: string | null
  selfName: string
  onAccept: () => void
  onDecline: () => void
  onLeave: () => void
  onToggleMute: () => void
  onToggleCamera: () => void
}

const AVATAR_PALETTES: [string, string][] = [
  ['#7c6cff', '#39d4c4'],
  ['#ff7eb6', '#ffb36b'],
  ['#4cc9f0', '#7c6cff'],
  ['#39d4c4', '#6cb6ff'],
  ['#f5b942', '#ff7eb6'],
  ['#b07cff', '#6cb6ff'],
  ['#ff9f43', '#ff6b6b'],
  ['#8bd450', '#39d4c4'],
]

function avatarBackground(id: string): string {
  let hash = 0
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0
  }
  const [first, second] = AVATAR_PALETTES[hash % AVATAR_PALETTES.length]
  return `linear-gradient(135deg, ${first}, ${second})`
}

function attachStream(
  element: HTMLVideoElement | HTMLAudioElement | null,
  stream: MediaStream | null | undefined,
) {
  if (!element) return
  if (element.srcObject !== (stream ?? null)) {
    element.srcObject = stream ?? null
  }
  if (stream) void element.play().catch(() => {})
}

function RemoteMedia({
  stream,
  kind,
}: {
  stream: MediaStream | undefined
  kind: 'video' | 'audio'
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const audioRef = useRef<HTMLAudioElement>(null)
  const hasVideo = Boolean(stream && stream.getVideoTracks().length > 0)

  useEffect(() => {
    attachStream(videoRef.current, stream)
    attachStream(audioRef.current, stream)
  }, [stream])

  if (kind === 'video' && hasVideo) {
    return (
      <video
        ref={videoRef}
        className="group-video"
        autoPlay
        playsInline
      />
    )
  }
  return <audio ref={audioRef} autoPlay className="group-audio-hidden" />
}

export function GroupCallOverlay({
  session,
  localStream,
  remoteStreams,
  isMuted,
  isCameraOff,
  selfUserId,
  selfName,
  onAccept,
  onDecline,
  onLeave,
  onToggleMute,
  onToggleCamera,
}: GroupCallOverlayProps) {
  const localVideoRef = useRef<HTMLVideoElement>(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (session.status !== 'active') return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [session.status])

  useEffect(() => {
    const video = localVideoRef.current
    if (!video) return
    attachStream(video, localStream)
  }, [localStream, session.kind, isCameraOff])

  const elapsed =
    session.status === 'active'
      ? Math.max(0, Math.floor((now - session.startedAt) / 1000))
      : 0
  const isVideo = session.kind === 'video'
  const others = session.participants.filter(
    (participant) => participant.userId !== selfUserId,
  )
  const totalCount = session.participants.length
  const hostInitials = getInitials(session.hostName)

  if (session.status === 'incoming') {
    return (
      <div
        className="call-overlay"
        role="dialog"
        aria-modal="true"
        aria-label="Входящий групповой звонок"
      >
        <div className="call-card call-ring-card group-incoming-card">
          <div className="call-avatar-wrap">
            <span className="call-pulse" />
            <span className="call-pulse delay" />
            <div
              className="avatar avatar-xl call-avatar"
              style={{
                background: avatarBackground(session.hostUserId),
              }}
            >
              {hostInitials}
            </div>
          </div>
          <span className="call-eyebrow">
            {isVideo
              ? 'Входящий групповой видеозвонок'
              : 'Входящий групповой аудиозвонок'}
          </span>
          <h2>{session.title}</h2>
          <p className="call-sub">
            Вас приглашает {session.hostName}
          </p>
          <div className="group-incoming-meta">
            <Users size={14} />
            Групповой формат · {session.hostName} организует созвон
          </div>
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
              <span>Присоединиться</span>
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div
      className="call-overlay group-call-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Групповой созвон"
    >
      <div className="group-call-card">
        <div className="group-call-head">
          <div className="group-call-title">
            <span className="group-call-icon">
              <Users size={18} />
            </span>
            <div>
              <h2>{session.title}</h2>
              <span>
                {isVideo ? 'Групповой видеозвонок' : 'Групповой аудиозвонок'} ·{' '}
                {totalCount}{' '}
                {totalCount === 1 ? 'участник' : 'участников'}
              </span>
            </div>
          </div>
          <span className="call-timer">{formatSeconds(elapsed)}</span>
        </div>

        <div className={`group-grid ${isVideo ? 'is-video' : 'is-audio'}`}>
          <div className="group-tile self-tile">
            {isVideo && !isCameraOff ? (
              <video
                ref={localVideoRef}
                className="group-video group-local-video"
                autoPlay
                playsInline
                muted
              />
            ) : (
              <div
                className="avatar avatar-xl group-avatar"
                style={{
                  background: avatarBackground(selfUserId ?? 'self'),
                }}
              >
                {getInitials(selfName)}
              </div>
            )}
            {isVideo && isCameraOff && (
              <span className="group-tile-placeholder">
                <VideoOff size={14} /> Камера выключена
              </span>
            )}
            <div className="group-tile-label">
              <span>{selfName || 'Вы'}</span>
              <em>Вы</em>
              {session.isHost && <i>Организатор</i>}
              {isMuted && <MicOff size={13} />}
            </div>
          </div>

          {others.map((participant) => {
            const stream = remoteStreams[participant.userId]
            const hasVideo = Boolean(
              isVideo && stream && stream.getVideoTracks().length > 0,
            )
            return (
              <div key={participant.userId} className="group-tile">
                {hasVideo ? (
                  <RemoteMedia stream={stream} kind="video" />
                ) : (
                  <>
                    <div
                      className="avatar avatar-xl group-avatar"
                      style={{
                        background: avatarBackground(participant.userId),
                      }}
                    >
                      {getInitials(participant.name)}
                    </div>
                    <RemoteMedia stream={stream} kind="audio" />
                    {!stream && (
                      <span className="group-tile-placeholder">
                        Подключение…
                      </span>
                    )}
                  </>
                )}
                <div className="group-tile-label">
                  <span>{participant.name}</span>
                  {participant.userId === session.hostUserId && (
                    <i>Организатор</i>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {others.length === 0 && (
          <p className="group-waiting-note">
            <Users size={15} /> Ожидаем участников — приглашения уже отправлены
            сотрудникам в сети.
          </p>
        )}

        <div className="call-controls group-controls">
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
            className="call-control hangup"
            onClick={onLeave}
            aria-label={
              session.isHost ? 'Завершить созвон для всех' : 'Покинуть созвон'
            }
            title={
              session.isHost ? 'Завершить созвон для всех' : 'Покинуть созвон'
            }
          >
            <PhoneOff size={20} />
          </button>
        </div>
        {isVideo && (
          <span className="group-camera-hint">
            <Camera size={12} /> Видеосозвон в групповом формате
          </span>
        )}
      </div>
    </div>
  )
}
