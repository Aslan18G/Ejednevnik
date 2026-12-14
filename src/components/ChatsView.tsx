import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  Download,
  Dumbbell,
  Film,
  Loader2,
  Lock,
  MessageCircle,
  Phone,
  Send,
  ShieldCheck,
  Users,
  Video,
} from 'lucide-react'
import {
  fetchChatDetails,
  fetchChatsForStudent,
  fetchChatsForTrainer,
  markChatRead,
  refundEscrow,
  releaseEscrow,
  reportCompanyViolation,
  sendChatMessage,
  submitEscrow,
  type ChatDetails,
  type ChatMessage,
  type ChatSummary,
  type EscrowDeal,
  type Trainer,
} from '../api'
import { WORKOUT_TYPES } from '../types'
import type { CallKind, CallTarget } from '../hooks/useCallManager'
import {
  formatMoney,
  formatSeconds,
  getInitials,
  formatChatListTime,
  formatClockTime,
  formatDayLabel,
} from '../utils/format'
import { profileWalletId, type UserProfile } from '../utils/profile'

interface ChatsViewProps {
  profile: UserProfile
  trainers: Trainer[]
  onlineUsers: Set<string>
  callBusy: boolean
  onStartCall: (target: CallTarget, kind: CallKind) => void
  onGoTrainers: () => void
  onOpenProfile: () => void
  initialChatId?: string | null
  onInitialChatOpened?: () => void
  onChatsChanged?: () => void
}

const STUDENT_SUGGESTIONS = [
  'Здравствуйте! Хочу записаться на первую тренировку.',
  'Подскажите, какие упражнения подойдут для старта?',
]

const TRAINER_SUGGESTIONS = [
  'Здравствуйте! Расскажите о ваших целях и уровне подготовки.',
  'Давайте согласуем удобное время для первой тренировки.',
]

const COMPANY_SUGGESTIONS = [
  'Здравствуйте! Рассматриваем вас на позицию тренера в нашей команде.',
  'Расскажите о вашем опыте и портфолио — обсудим условия сотрудничества.',
]

const ESCROW_STATUS_LABEL: Record<EscrowDeal['status'], string> = {
  held: 'Средства удерживаются',
  awaiting_confirmation: 'Ожидает подтверждения',
  released: 'Оплата переведена',
  refunded: 'Средства возвращены',
}

export function ChatsView({
  profile,
  trainers,
  onlineUsers,
  callBusy,
  onStartCall,
  onGoTrainers,
  onOpenProfile,
  initialChatId,
  onInitialChatOpened,
  onChatsChanged,
}: ChatsViewProps) {
  const [chats, setChats] = useState<ChatSummary[]>([])
  const [chatsLoading, setChatsLoading] = useState(true)
  const [chatsError, setChatsError] = useState<string | null>(null)
  const [activeChatId, setActiveChatId] = useState<string | null>(
    initialChatId ?? null,
  )
  const [details, setDetails] = useState<ChatDetails | null>(null)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [messagesError, setMessagesError] = useState<string | null>(null)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [escrowBusy, setEscrowBusy] = useState<string | null>(null)
  const [violationReporting, setViolationReporting] = useState(false)
  const [sanctionNotice, setSanctionNotice] = useState<string | null>(null)
  const messagesRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  const isTrainer = profile.mode === 'trainer'
  const isCompany = profile.mode === 'company'
  const senderRole = isTrainer ? ('trainer' as const) : ('student' as const)
  const canChat =
    profile.mode === 'student' ||
    (isCompany && Boolean(profile.companyId)) ||
    (isTrainer && Boolean(profile.trainerId))

  const loadChats = useCallback(
    async (silent: boolean) => {
      if (profile.mode === 'trainer' && !profile.trainerId) {
        setChats([])
        setChatsLoading(false)
        return
      }
      if (profile.mode === 'company' && !profile.companyId) {
        setChats([])
        setChatsLoading(false)
        return
      }
      if (!silent) setChatsLoading(true)
      try {
        const list =
          profile.mode === 'trainer'
            ? await fetchChatsForTrainer(profile.trainerId as string)
            : await fetchChatsForStudent(
                profile.mode === 'company'
                  ? (profile.companyId as string)
                  : profile.studentId,
              )
        setChats(list)
        setChatsError(null)
      } catch (error) {
        if (!silent) {
          setChatsError(
            error instanceof Error ? error.message : 'Не удалось загрузить чаты',
          )
        }
      } finally {
        if (!silent) setChatsLoading(false)
      }
    },
    [profile.mode, profile.studentId, profile.trainerId, profile.companyId],
  )

  useEffect(() => {
    void loadChats(false)
    const timer = window.setInterval(() => {
      void loadChats(true)
    }, 3000)
    return () => window.clearInterval(timer)
  }, [loadChats])

  useEffect(() => {
    if (initialChatId) {
      setActiveChatId(initialChatId)
      onInitialChatOpened?.()
    }
  }, [initialChatId, onInitialChatOpened])

  useEffect(() => {
    setSanctionNotice(null)
    if (!activeChatId) {
      setDetails(null)
      setDetailsLoading(false)
      return
    }
    let cancelled = false
    let lastCount = -1

    const load = async (initial: boolean) => {
      if (initial) {
        setDetailsLoading(true)
        setMessagesError(null)
      }
      try {
        const data = await fetchChatDetails(activeChatId)
        if (cancelled || data.chat.id !== activeChatId) return
        setDetails(data)
        if (initial) setDetailsLoading(false)
        const count = data.messages.length
        if (count !== lastCount) {
          lastCount = count
          setChats((prev) =>
            prev.map((chat) =>
              chat.id === activeChatId
                ? {
                    ...chat,
                    unread: 0,
                    lastMessage: data.chat.lastMessage,
                    lastMessageKind: data.chat.lastMessageKind,
                    lastMessageSender: data.chat.lastMessageSender,
                    lastMessageAt: data.chat.lastMessageAt,
                    updatedAt: data.chat.updatedAt,
                  }
                : chat,
            ),
          )
          try {
            await markChatRead(activeChatId, senderRole)
            onChatsChanged?.()
          } catch {
            // ignore read errors
          }
        }
      } catch (error) {
        if (!cancelled && initial) {
          setDetailsLoading(false)
          setMessagesError(
            error instanceof Error
              ? error.message
              : 'Не удалось загрузить сообщения',
          )
        }
      }
    }

    void load(true)
    const timer = window.setInterval(() => {
      void load(false)
    }, 2500)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [activeChatId, senderRole, onChatsChanged])

  const messageCount = details?.messages.length ?? 0
  useEffect(() => {
    const container = messagesRef.current
    if (container) container.scrollTop = container.scrollHeight
  }, [messageCount, activeChatId])

  const activeChat =
    details?.chat ?? chats.find((chat) => chat.id === activeChatId) ?? null
  const trainer =
    details?.trainer ??
    trainers.find((item) => item.id === activeChat?.trainerId) ??
    null

  const peerInfo = activeChat
    ? !isTrainer
      ? {
          userId: `trainer:${activeChat.trainerId}`,
          name: trainer?.name ?? activeChat.trainerName,
          subtitle: trainer?.title ?? activeChat.trainerTitle,
          color: trainer?.color ?? activeChat.trainerColor,
          color2: trainer?.color2 ?? activeChat.trainerColor2,
        }
      : activeChat.clientKind === 'company'
        ? {
            userId: `company:${activeChat.studentId}`,
            name: activeChat.studentName,
            subtitle: profile.trainerName
              ? `Компания · ${profile.trainerName}`
              : 'Компания',
            color: '#39d4c4',
            color2: '#7c6cff',
          }
        : {
            userId: `student:${activeChat.studentId}`,
            name: activeChat.studentName,
            subtitle: profile.trainerName
              ? `Ученик · ${profile.trainerName}`
              : 'Ученик',
            color: '#7c6cff',
            color2: '#39d4c4',
          }
    : null
  const peerOnline = peerInfo ? onlineUsers.has(peerInfo.userId) : false

  const startCall = (kind: CallKind) => {
    if (!activeChat || !peerInfo || callBusy) return
    onStartCall(
      {
        chatId: activeChat.id,
        peerUserId: peerInfo.userId,
        peerName: peerInfo.name,
      },
      kind,
    )
  }

  const handleSend = async () => {
    const value = text.trim()
    if (!value || !activeChatId || sending) return
    setSending(true)
    setMessagesError(null)
    try {
      const message = await sendChatMessage(activeChatId, senderRole, value)
      setText('')
      setDetails((prev) => {
        if (!prev || prev.chat.id !== activeChatId) return prev
        return {
          ...prev,
          chat: {
            ...prev.chat,
            lastMessage: message.text,
            lastMessageKind: message.kind,
            lastMessageSender: message.sender,
            lastMessageAt: message.createdAt,
            updatedAt: message.createdAt,
          },
          messages: [...prev.messages, message],
        }
      })
      setChats((prev) =>
        prev
          .map((chat) =>
            chat.id === activeChatId
              ? {
                  ...chat,
                  lastMessage: message.text,
                  lastMessageKind: message.kind,
                  lastMessageSender: message.sender,
                  lastMessageAt: message.createdAt,
                  updatedAt: message.createdAt,
                  unread: 0,
                }
              : chat,
          )
          .sort((a, b) => b.updatedAt - a.updatedAt),
      )
      onChatsChanged?.()
      inputRef.current?.focus()
    } catch (error) {
      setMessagesError(
        error instanceof Error
          ? error.message
          : 'Не удалось отправить сообщение',
      )
    } finally {
      setSending(false)
    }
  }

  const useSuggestion = (value: string) => {
    setText(value)
    inputRef.current?.focus()
  }

  const handleReportCompany = async (
    violationType: 'evasion' | 'refusal' = 'evasion',
  ) => {
    if (
      !activeChat ||
      activeChat.clientKind !== 'company' ||
      violationReporting
    ) {
      return
    }
    const confirmed = window.confirm(
      violationType === 'refusal'
        ? 'Зафиксировать отказ или возражение компании против выплаты? Согласно ст. 5.2 Регламента штраф увеличивается в 15 раз (до 150 000 000 ₽), компания блокируется, ущерб возмещается безотлагательно.'
        : 'Сообщить о нарушении компанией условий оплаты? Компании грозит бан, штраф от 1 000 000 до 10 000 000 ₽ и безотлагательное возмещение ущерба.',
    )
    if (!confirmed) return
    setViolationReporting(true)
    try {
      const sanction = await reportCompanyViolation({
        companyId: activeChat.studentId,
        companyName: activeChat.studentName,
        reason:
          violationType === 'refusal'
            ? 'Компания отказалась выплатить средства или возражает против выплаты'
            : 'Компания уклоняется от оплаты или скрывает реальную сумму оплаты',
        violationType,
      })
      setSanctionNotice(
        `Компания заблокирована. Штраф ${formatMoney(sanction.fine)}${sanction.multiplier > 1 ? ` (×${sanction.multiplier})` : ''} · возмещение морального и физического ущерба ${formatMoney(sanction.damages)} ₽ — безотлагательно.`,
      )
    } catch (error) {
      setMessagesError(
        error instanceof Error
          ? error.message
          : 'Не удалось отправить жалобу на компанию',
      )
    } finally {
      setViolationReporting(false)
    }
  }

  const handleEscrowAction = async (
    action: 'submit' | 'release' | 'refund',
    deal: EscrowDeal,
  ) => {
    if (escrowBusy) return
    setEscrowBusy(`${deal.id}:${action}`)
    setMessagesError(null)
    try {
      if (action === 'submit') {
        if (!profile.trainerId) return
        await submitEscrow(deal.id, profile.trainerId)
      } else {
        const actorId = profileWalletId(profile)
        if (!actorId) return
        if (action === 'release') await releaseEscrow(deal.id, actorId)
        else await refundEscrow(deal.id, actorId)
      }
      if (activeChatId) {
        const data = await fetchChatDetails(activeChatId)
        setDetails(data)
      }
    } catch (error) {
      setMessagesError(
        error instanceof Error
          ? error.message
          : 'Не удалось выполнить действие по сделке',
      )
    } finally {
      setEscrowBusy(null)
    }
  }

  const renderMessages = (): ReactNode[] => {
    if (!details) return []
    const items: ReactNode[] = []
    details.messages.forEach((message: ChatMessage, index: number) => {
      const previous = details.messages[index - 1]
      const showDay =
        !previous ||
        new Date(previous.createdAt).toDateString() !==
          new Date(message.createdAt).toDateString()
      if (showDay) {
        items.push(
          <div key={`day-${message.id}`} className="day-divider">
            {formatDayLabel(message.createdAt)}
          </div>,
        )
      }
      if (message.kind === 'workout_result') {
        let payload: {
          title?: string
          type?: string
          duration?: number
          dayKey?: string
          comment?: string
          exercises?: {
            name: string
            sets: string
            reps: string
            weight: string
          }[]
        } | null = null
        try {
          payload = message.payload ? JSON.parse(message.payload) : null
        } catch {
          payload = null
        }
        if (payload) {
          const typeMeta =
            WORKOUT_TYPES[payload.type as keyof typeof WORKOUT_TYPES] ??
            WORKOUT_TYPES.strength
          const exercises = Array.isArray(payload.exercises)
            ? payload.exercises
            : []
          items.push(
            <div key={message.id} className="workout-result-row">
              <div
                className="workout-result-card"
                style={{ '--wtype': typeMeta.color } as CSSProperties}
              >
                <div className="wr-head">
                  <span className="wr-icon">
                    <Dumbbell size={16} />
                  </span>
                  <div className="wr-title">
                    <b>{payload.title || message.text}</b>
                    <small>
                      {typeMeta.label}
                      {payload.duration && payload.duration > 0
                        ? ` · ${payload.duration} мин`
                        : ''}
                    </small>
                  </div>
                  <time>{formatClockTime(message.createdAt)}</time>
                </div>
                {exercises.length > 0 && (
                  <ul className="wr-exercises">
                    {exercises.map((exercise, idx) => {
                      const scheme =
                        exercise.sets && exercise.reps
                          ? exercise.sets === '1'
                            ? exercise.reps
                            : `${exercise.sets}×${exercise.reps}`
                          : exercise.sets || exercise.reps || ''
                      const weight = exercise.weight
                        ? /^\d+([.,]\d+)?$/.test(exercise.weight.trim())
                          ? `${exercise.weight.trim()} кг`
                          : exercise.weight.trim()
                        : ''
                      return (
                        <li key={idx}>
                          <span>{exercise.name}</span>
                          {scheme && <i>{scheme}</i>}
                          {weight && <i>{weight}</i>}
                        </li>
                      )
                    })}
                  </ul>
                )}
                {payload.comment && (
                  <p className="wr-comment">{payload.comment}</p>
                )}
                <span className="wr-tag">Результат тренировки</span>
              </div>
            </div>,
          )
        }
        return
      }
      if (message.kind === 'system') {
        items.push(
          <div key={message.id} className="msg-system-row">
            <div className="msg-system-bubble">
              <ShieldCheck size={14} />
              <span>{message.text}</span>
              <time>{formatClockTime(message.createdAt)}</time>
            </div>
          </div>,
        )
        return
      }
      if (message.kind === 'recording') {
        const recording = details.recordings.find(
          (item) => item.id === message.recordingId,
        )
        if (recording) {
          const uploaderLabel =
            recording.uploader === 'trainer'
              ? 'Тренер'
              : isTrainer
                ? isCompany
                  ? 'Компания'
                  : 'Ученик'
                : 'Вы'
          items.push(
            <div key={message.id} className="recording-row">
              <div className="recording-card">
                <div className="recording-head">
                  <span className="recording-icon">
                    <Film size={16} />
                  </span>
                  <div className="recording-title">
                    <b>{recording.title || message.text}</b>
                    <small>
                      {formatSeconds(Math.round(recording.durationMs / 1000))} ·{' '}
                      {formatClockTime(recording.createdAt)} · {uploaderLabel}
                    </small>
                  </div>
                  <a
                    className="icon-btn small"
                    href={recording.url}
                    download
                    aria-label="Скачать запись"
                    title="Скачать запись"
                  >
                    <Download size={15} />
                  </a>
                </div>
                {recording.mimeType.startsWith('video/') ? (
                  <video
                    className="recording-media"
                    controls
                    src={recording.url}
                    preload="metadata"
                  />
                ) : (
                  <audio
                    className="recording-audio"
                    controls
                    src={recording.url}
                    preload="metadata"
                  />
                )}
              </div>
            </div>,
          )
        }
        return
      }
      if (message.kind === 'call_audio' || message.kind === 'call_video') {
        const missed = /Пропущенный|отклонён|отменён/.test(message.text)
        items.push(
          <div key={message.id} className="msg-call-row">
            <div className={`msg-call-bubble ${missed ? 'missed' : ''}`}>
              {message.kind === 'call_video' ? (
                <Video size={14} />
              ) : (
                <Phone size={14} />
              )}
              <span>{message.text}</span>
              <time>{formatClockTime(message.createdAt)}</time>
            </div>
          </div>,
        )
        return
      }
      const own = message.sender === senderRole
      items.push(
        <div key={message.id} className={`msg-row ${own ? 'own' : ''}`}>
          <div className="msg-bubble">
            <span>{message.text}</span>
            <time className="msg-time">{formatClockTime(message.createdAt)}</time>
          </div>
        </div>,
      )
    })
    return items
  }

  if (!canChat) {
    return (
      <div className="chats-view">
        <div className="market-state card">
          <div className="empty-icon">
            <Users size={24} />
          </div>
          <h3>Выберите профиль для чатов</h3>
          <p>
            {isCompany
              ? 'Укажите название компании в профиле, чтобы нанимать тренеров и общаться с ними.'
              : 'Чтобы принимать сообщения и звонки от учеников, выберите себя в списке тренеров или создайте свою анкету.'}
          </p>
          <button type="button" className="btn-primary" onClick={onOpenProfile}>
            Открыть профиль
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="chats-view">
      <div className={`chats-layout ${activeChatId ? 'chat-open' : ''}`}>
        <aside className="chat-list-panel card">
          <div className="chat-list-head">
            <div>
              <h2>Сообщения</h2>
              <p>
                {profile.mode === 'student'
                  ? 'Ваши диалоги с тренерами'
                  : isCompany
                    ? 'Диалоги компании с тренерами'
                    : `Вы отвечаете как ${profile.trainerName ?? 'тренер'}`}
              </p>
            </div>
            {profile.mode === 'trainer' && (
              <button
                type="button"
                className="text-btn"
                onClick={onOpenProfile}
              >
                Сменить
              </button>
            )}
          </div>

          {chatsError && chats.length === 0 && (
            <div className="chat-list-empty">
              <p>{chatsError}</p>
              <button
                type="button"
                className="add-outline-btn"
                onClick={() => void loadChats(false)}
              >
                Повторить
              </button>
            </div>
          )}

          {chatsLoading && chats.length === 0 && !chatsError && (
            <div className="chat-list-empty">
              <Loader2 size={20} className="spin" />
              <p>Загружаем чаты…</p>
            </div>
          )}

          {!chatsLoading && !chatsError && chats.length === 0 && (
            <div className="chat-list-empty">
              <div className="empty-icon">
                <MessageCircle size={22} />
              </div>
              <h3>
                {!isTrainer
                  ? 'Пока нет диалогов'
                  : 'Пока нет учеников'}
              </h3>
              <p>
                {!isTrainer
                  ? isCompany
                    ? 'Наймите тренера в штат — и чат с сотрудником появится здесь.'
                    : 'Найдите тренера в каталоге, наймите его — и чат появится здесь.'
                  : 'Когда ученик или компания наймёт вас и напишет сообщение, диалог появится здесь.'}
              </p>
              {!isTrainer && (
                <button
                  type="button"
                  className="btn-primary"
                  onClick={onGoTrainers}
                >
                  <Users size={16} />
                  {isCompany ? 'Найти сотрудников' : 'Найти тренера'}
                </button>
              )}
            </div>
          )}

          {chats.length > 0 && (
            <div className="chat-list">
              {chats.map((chat) => {
                const isStudent = !isTrainer
                const name = isStudent ? chat.trainerName : chat.studentName
                const color1 = isStudent ? chat.trainerColor : '#7c6cff'
                const color2 = isStudent ? chat.trainerColor2 : '#39d4c4'
                const active = chat.id === activeChatId
                const hasCallPreview =
                  chat.lastMessageKind === 'call_audio' ||
                  chat.lastMessageKind === 'call_video' ||
                  chat.lastMessageKind === 'recording' ||
                  chat.lastMessageKind === 'system' ||
                  chat.lastMessageKind === 'workout_result'
                return (
                  <button
                    key={chat.id}
                    type="button"
                    className={`chat-item ${active ? 'active' : ''}`}
                    onClick={() => setActiveChatId(chat.id)}
                  >
                    <span
                      className="avatar avatar-md"
                      style={{
                        background: `linear-gradient(135deg, ${color1}, ${color2})`,
                      }}
                    >
                      {getInitials(name)}
                    </span>
                    <span className="chat-item-text">
                      <span className="chat-item-top">
                        <strong>{name}</strong>
                        <time>{formatChatListTime(chat.lastMessageAt)}</time>
                      </span>
                      <span className="chat-item-bottom">
                        <span
                          className={`chat-item-preview ${hasCallPreview ? 'is-call' : ''}`}
                        >
                          {hasCallPreview &&
                            (chat.lastMessageKind === 'call_video' ? (
                              <Video size={11} />
                            ) : chat.lastMessageKind === 'call_audio' ? (
                              <Phone size={11} />
                            ) : chat.lastMessageKind === 'recording' ? (
                              <Film size={11} />
                            ) : chat.lastMessageKind === 'workout_result' ? (
                              <Dumbbell size={11} />
                            ) : (
                              <ShieldCheck size={11} />
                            ))}
                          {chat.lastMessage || 'Нет сообщений'}
                        </span>
                        {chat.unread > 0 && (
                          <i className="unread-badge">
                            {chat.unread > 9 ? '9+' : chat.unread}
                          </i>
                        )}
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </aside>

        <section className="chat-pane card">
          {!activeChatId ? (
            <div className="chat-pane-empty">
              <div className="empty-icon">
                <MessageCircle size={24} />
              </div>
              <h3>Выберите диалог</h3>
              <p>
                Здесь появятся сообщения, аудио- и видеозвонки с вашим
                собеседником.
              </p>
            </div>
          ) : !activeChat && detailsLoading ? (
            <div className="chat-pane-empty">
              <Loader2 size={22} className="spin" />
              <p>Загружаем переписку…</p>
            </div>
          ) : activeChat && peerInfo ? (
            <>
              <header className="chat-header">
                <div className="chat-peer">
                  <button
                    type="button"
                    className="icon-btn small chat-back-btn"
                    onClick={() => setActiveChatId(null)}
                    aria-label="Назад к чатам"
                  >
                    <ArrowLeft size={16} />
                  </button>
                  <span
                    className="avatar avatar-md"
                    style={{
                      background: `linear-gradient(135deg, ${peerInfo.color}, ${peerInfo.color2})`,
                    }}
                  >
                    {getInitials(peerInfo.name)}
                  </span>
                  <div className="chat-peer-text">
                    <h2>{peerInfo.name}</h2>
                    <span
                      className={`chat-presence ${peerOnline ? 'online' : ''}`}
                    >
                      <i className="presence-dot" />
                      {peerOnline ? 'в сети' : 'не в сети'}
                      <em>{peerInfo.subtitle}</em>
                    </span>
                  </div>
                </div>
                <div className="chat-call-actions">
                  <button
                    type="button"
                    className="call-icon-btn audio"
                    onClick={() => startCall('audio')}
                    disabled={callBusy}
                    aria-label="Аудиозвонок"
                    title="Аудиозвонок"
                  >
                    <Phone size={18} />
                  </button>
                  <button
                    type="button"
                    className="call-icon-btn video"
                    onClick={() => startCall('video')}
                    disabled={callBusy}
                    aria-label="Видеозвонок"
                    title="Видеозвонок"
                  >
                    <Video size={18} />
                  </button>
                </div>
              </header>

              {sanctionNotice && (
                <div className="sanction-notice" role="status">
                  <ShieldCheck size={15} />
                  <span>{sanctionNotice}</span>
                </div>
              )}

              {details && details.escrow.length > 0 && (
                <div className="escrow-panel">
                  {details.escrow.map((deal) => {
                    const recordingsCount = details.recordings.filter(
                      (item) => item.kind !== 'voice',
                    ).length
                    const busy = Boolean(escrowBusy)
                    return (
                      <div
                        key={deal.id}
                        className={`escrow-card status-${deal.status}`}
                      >
                        <div className="escrow-top">
                          <div className="escrow-title">
                            <span className="escrow-icon">
                              <Lock size={15} />
                            </span>
                            <div>
                              <b>{deal.title}</b>
                              <small>
                                Эскроу · {formatMoney(deal.amount)}
                              </small>
                            </div>
                          </div>
                          <span className="escrow-status">
                            {ESCROW_STATUS_LABEL[deal.status]}
                          </span>
                        </div>
                        <div className="escrow-proof">
                          <Film size={13} />
                          <span>
                            Записей тренировки в чате:{' '}
                            <b>{recordingsCount}</b>
                            {recordingsCount === 0 &&
                              ' — запишите онлайн-тренировку во время звонка как подтверждение проведения занятия.'}
                          </span>
                        </div>
                        <div className="escrow-actions">
                          {isTrainer && activeChat?.clientKind === 'company' && (
                            <>
                              <button
                                type="button"
                                className="violation-btn"
                                onClick={() => void handleReportCompany('evasion')}
                                disabled={violationReporting}
                                title="Бан компании и штраф от 1 000 000 до 10 000 000 ₽ с возмещением ущерба"
                              >
                                <ShieldCheck size={13} />
                                {violationReporting
                                  ? 'Отправляем…'
                                  : 'Сообщить о нарушении компанией'}
                              </button>
                              <button
                                type="button"
                                className="violation-btn refusal"
                                onClick={() => void handleReportCompany('refusal')}
                                disabled={violationReporting}
                                title="Отказ или возражение компании: штраф ×15 до 150 000 000 ₽"
                              >
                                <AlertTriangle size={13} />
                                Отказ/возражение — штраф ×15
                              </button>
                            </>
                          )}
                          {isTrainer ? (
                            deal.status === 'held' ? (
                              <button
                                type="button"
                                className="btn-primary escrow-btn"
                                disabled={busy || recordingsCount === 0}
                                title={
                                  recordingsCount === 0
                                    ? 'Сначала запишите тренировку во время звонка'
                                    : undefined
                                }
                                onClick={() =>
                                  void handleEscrowAction('submit', deal)
                                }
                              >
                                {escrowBusy === `${deal.id}:submit`
                                  ? 'Отправляем…'
                                  : 'Работа выполнена'}
                              </button>
                            ) : deal.status === 'awaiting_confirmation' ? (
                              <span className="escrow-note">
                                Ожидает подтверждения заказчика
                              </span>
                            ) : deal.status === 'released' ? (
                              <span className="escrow-note success">
                                Оплата получена
                              </span>
                            ) : (
                              <span className="escrow-note">
                                Средства возвращены заказчику
                              </span>
                            )
                          ) : deal.status === 'held' ||
                            deal.status === 'awaiting_confirmation' ? (
                            <>
                              <button
                                type="button"
                                className="btn-primary escrow-btn"
                                disabled={busy}
                                onClick={() =>
                                  void handleEscrowAction('release', deal)
                                }
                              >
                                {escrowBusy === `${deal.id}:release`
                                  ? 'Подтверждаем…'
                                  : 'Подтвердить и оплатить'}
                              </button>
                              <button
                                type="button"
                                className="btn-ghost escrow-btn"
                                disabled={busy}
                                onClick={() =>
                                  void handleEscrowAction('refund', deal)
                                }
                              >
                                {escrowBusy === `${deal.id}:refund`
                                  ? 'Возвращаем…'
                                  : 'Вернуть средства'}
                              </button>
                            </>
                          ) : deal.status === 'released' ? (
                            <span className="escrow-note success">
                              Оплата переведена тренеру
                            </span>
                          ) : (
                            <span className="escrow-note">
                              Средства возвращены вам
                            </span>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              <div className="chat-messages" ref={messagesRef}>
                {details && details.messages.length > 0 ? (
                  renderMessages()
                ) : (
                  <div className="chat-empty-dialog">
                    <div className="empty-icon">
                      <MessageCircle size={22} />
                    </div>
                    <h3>Начните диалог</h3>
                    <p>
                      Напишите первое сообщение или позвоните — аудио- и
                      видеозвонки с записью тренировки доступны прямо в чате.
                      Запись сохраняется в переписке как подтверждение
                      проведённого занятия.
                    </p>
                    <div className="quick-replies">
                      {(isTrainer
                        ? TRAINER_SUGGESTIONS
                        : isCompany
                          ? COMPANY_SUGGESTIONS
                          : STUDENT_SUGGESTIONS
                      ).map((suggestion) => (
                        <button
                          key={suggestion}
                          type="button"
                          className="quick-reply"
                          onClick={() => useSuggestion(suggestion)}
                        >
                          {suggestion}
                        </button>
                      ))}
                    </div>
                    <div className="chat-empty-calls">
                      <button
                        type="button"
                        className="add-outline-btn"
                        onClick={() => startCall('audio')}
                        disabled={callBusy}
                      >
                        <Phone size={15} />
                        Аудиозвонок
                      </button>
                      <button
                        type="button"
                        className="add-outline-btn"
                        onClick={() => startCall('video')}
                        disabled={callBusy}
                      >
                        <Video size={15} />
                        Видеозвонок
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {messagesError && (
                <div className="chat-error">{messagesError}</div>
              )}

              <form
                className="chat-composer"
                onSubmit={(event) => {
                  event.preventDefault()
                  void handleSend()
                }}
              >
                <textarea
                  ref={inputRef}
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault()
                      void handleSend()
                    }
                  }}
                  placeholder="Напишите сообщение…"
                  rows={1}
                  maxLength={2000}
                  aria-label="Сообщение"
                />
                <button
                  type="submit"
                  className="send-btn"
                  disabled={!text.trim() || sending}
                  aria-label="Отправить сообщение"
                >
                  {sending ? (
                    <Loader2 size={18} className="spin" />
                  ) : (
                    <Send size={18} />
                  )}
                </button>
              </form>
            </>
          ) : (
            <div className="chat-pane-empty">
              <div className="empty-icon">
                <MessageCircle size={24} />
              </div>
              <h3>Чат недоступен</h3>
              <p>Попробуйте выбрать другой диалог.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
