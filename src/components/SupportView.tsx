import { useEffect, useMemo, useRef, useState } from 'react'
import {
  LifeBuoy,
  Loader2,
  Plus,
  Send,
  ShieldCheck,
  Users,
} from 'lucide-react'
import {
  fetchSupportContacts,
  fetchSupportTicketForUser,
  fetchSupportTickets,
  sendSupportMessage,
  sendSupportOutbound,
  sendSupportReply,
  type SupportContact,
  type SupportMessage,
  type SupportTicket,
} from '../api'
import { formatChatListTime, formatClockTime, getInitials } from '../utils/format'
import { profileDisplayName, profileUserId, type UserProfile } from '../utils/profile'

interface SupportViewProps {
  profile: UserProfile
}

const ROLE_LABELS: Record<'client' | 'employee' | 'company', string> = {
  client: 'Клиент',
  employee: 'Сотрудник',
  company: 'Компания',
}

const ROLE_COLORS: Record<'client' | 'employee' | 'company', string> = {
  client: '#7c6cff',
  employee: '#39d4c4',
  company: '#ff7eb6',
}

const QUICK_TOPICS = [
  'Не проходит оплата или пополнение баланса',
  'Вопрос по тренеру или компании',
  'Проблема с записью тренировки или звонком',
  'Как стать тренером или компанией',
]

function SupportBubble({
  message,
  own,
}: {
  message: SupportMessage
  own: boolean
}) {
  return (
    <div className={`msg-row ${own ? 'own' : ''}`}>
      <div className="msg-bubble support-bubble">
        {!own && (
          <span className="support-bubble-label">
            <LifeBuoy size={12} /> Поддержка
          </span>
        )}
        <span>{message.text}</span>
        <time className="msg-time">{formatClockTime(message.createdAt)}</time>
      </div>
    </div>
  )
}

export function SupportView({ profile }: SupportViewProps) {
  const [tab, setTab] = useState<'my' | 'desk'>('my')
  const [myTicket, setMyTicket] = useState<SupportTicket | null>(null)
  const [myLoading, setMyLoading] = useState(true)
  const [myText, setMyText] = useState('')
  const [mySending, setMySending] = useState(false)
  const [myError, setMyError] = useState<string | null>(null)
  const myMessagesRef = useRef<HTMLDivElement>(null)
  const myInputRef = useRef<HTMLTextAreaElement>(null)

  const [tickets, setTickets] = useState<SupportTicket[]>([])
  const [contacts, setContacts] = useState<SupportContact[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [replyText, setReplyText] = useState('')
  const [replySending, setReplySending] = useState(false)
  const [deskError, setDeskError] = useState<string | null>(null)
  const [outboundOpen, setOutboundOpen] = useState(false)
  const [outboundKey, setOutboundKey] = useState('')
  const [outboundText, setOutboundText] = useState('')
  const [outboundSending, setOutboundSending] = useState(false)
  const [outboundError, setOutboundError] = useState<string | null>(null)
  const deskMessagesRef = useRef<HTMLDivElement>(null)

  const userRole: 'client' | 'employee' | 'company' =
    profile.mode === 'trainer'
      ? 'employee'
      : profile.mode === 'company'
        ? 'company'
        : 'client'
  const userKey = profileUserId(profile) ?? `guest:${profile.studentId}`
  const myName = profileDisplayName(profile)

  const activeTicket = useMemo(
    () => tickets.find((ticket) => ticket.id === activeId) ?? null,
    [tickets, activeId],
  )
  const activeContact = useMemo(
    () => contacts.find((contact) => contact.userKey === outboundKey) ?? null,
    [contacts, outboundKey],
  )

  useEffect(() => {
    setMyTicket(null)
    setMyText('')
    setMyError(null)
  }, [userKey])

  useEffect(() => {
    if (tab !== 'my') return
    let cancelled = false
    const load = async (initial: boolean) => {
      if (initial) setMyLoading(true)
      try {
        const ticket = await fetchSupportTicketForUser(userKey)
        if (!cancelled) {
          setMyTicket(ticket)
          setMyError(null)
        }
      } catch (error) {
        if (!cancelled && initial) {
          setMyError(
            error instanceof Error
              ? error.message
              : 'Не удалось загрузить обращения',
          )
        }
      } finally {
        if (!cancelled && initial) setMyLoading(false)
      }
    }
    void load(true)
    const timer = window.setInterval(() => {
      void load(false)
    }, 3000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [tab, userKey])

  useEffect(() => {
    if (tab !== 'desk') return
    let cancelled = false
    const load = async () => {
      try {
        const list = await fetchSupportTickets()
        if (!cancelled) {
          setTickets(list)
          setDeskError(null)
        }
      } catch (error) {
        if (!cancelled) {
          setDeskError(
            error instanceof Error
              ? error.message
              : 'Не удалось загрузить обращения',
          )
        }
      }
    }
    void load()
    fetchSupportContacts()
      .then((list) => {
        if (!cancelled) setContacts(list)
      })
      .catch(() => {})
    const timer = window.setInterval(() => {
      void load()
    }, 3000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [tab])

  const myCount = myTicket?.messages.length ?? 0
  useEffect(() => {
    const el = myMessagesRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [myCount, tab])

  const deskCount = activeTicket?.messages.length ?? 0
  useEffect(() => {
    const el = deskMessagesRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [deskCount, activeId, tab])

  const handleMySend = async () => {
    const value = myText.trim()
    if (!value || mySending) return
    setMySending(true)
    setMyError(null)
    try {
      const ticket = await sendSupportMessage({
        userKey,
        userRole,
        userName: myName,
        text: value,
      })
      setMyTicket(ticket)
      setMyText('')
      myInputRef.current?.focus()
    } catch (error) {
      setMyError(
        error instanceof Error ? error.message : 'Не удалось отправить сообщение',
      )
    } finally {
      setMySending(false)
    }
  }

  const handleDeskReply = async () => {
    const value = replyText.trim()
    if (!value || !activeId || replySending) return
    setReplySending(true)
    setDeskError(null)
    try {
      const updated = await sendSupportReply(activeId, 'support', value)
      setTickets((prev) =>
        prev
          .map((ticket) => (ticket.id === updated.id ? updated : ticket))
          .sort((a, b) => b.updatedAt - a.updatedAt),
      )
      setReplyText('')
    } catch (error) {
      setDeskError(
        error instanceof Error ? error.message : 'Не удалось отправить ответ',
      )
    } finally {
      setReplySending(false)
    }
  }

  const handleOutbound = async () => {
    if (!activeContact || !outboundText.trim() || outboundSending) return
    setOutboundSending(true)
    setOutboundError(null)
    try {
      const ticket = await sendSupportOutbound({
        userKey: activeContact.userKey,
        userRole: activeContact.userRole,
        userName: activeContact.userName,
        text: outboundText.trim(),
      })
      setTickets((prev) => {
        const exists = prev.some((item) => item.id === ticket.id)
        const next = exists
          ? prev.map((item) => (item.id === ticket.id ? ticket : item))
          : [ticket, ...prev]
        return next.sort((a, b) => b.updatedAt - a.updatedAt)
      })
      setActiveId(ticket.id)
      setReplyText('')
      setOutboundText('')
      setOutboundOpen(false)
      setOutboundKey('')
    } catch (error) {
      setOutboundError(
        error instanceof Error
          ? error.message
          : 'Не удалось связаться с пользователем',
      )
    } finally {
      setOutboundSending(false)
    }
  }

  const useTopic = (topic: string) => {
    setMyText(topic)
    myInputRef.current?.focus()
  }

  return (
    <div className="support-view">
      <section className="market-hero support-hero">
        <div className="market-hero-text">
          <div className="hero-eyebrow">
            <span>Поддержка «Денник»</span>
            <span className="today-badge">На связи</span>
          </div>
          <h1>Служба поддержки для клиентов, сотрудников и компаний</h1>
          <p>
            Напишите нам прямо из приложения — служба поддержки отвечает в чате
            и сама может связаться с клиентами, тренерами-сотрудниками и
            компаниями.
          </p>
          <div className="market-stats">
            <span>
              <b>Клиенты</b>
            </span>
            <span>
              <b>Сотрудники</b>
            </span>
            <span>
              <b>Компании</b>
            </span>
          </div>
        </div>
        <div className="market-hero-tile" aria-hidden="true">
          <LifeBuoy size={34} />
        </div>
      </section>

      <div className="tabs support-tabs" role="tablist" aria-label="Разделы поддержки">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'my'}
          className={`tab ${tab === 'my' ? 'active' : ''}`}
          onClick={() => setTab('my')}
        >
          <LifeBuoy size={14} />
          Мой чат
          <span className="tab-count">{myTicket?.messages.length ?? 0}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'desk'}
          className={`tab ${tab === 'desk' ? 'active' : ''}`}
          onClick={() => setTab('desk')}
        >
          <Users size={14} />
          Панель поддержки
          <span className="tab-count">{tickets.length}</span>
        </button>
      </div>

      {tab === 'my' && (
        <section className="card chat-pane support-chat-pane">
          <header className="chat-header">
            <div className="chat-peer">
              <span className="avatar avatar-md support-avatar">
                <LifeBuoy size={19} />
              </span>
              <div className="chat-peer-text">
                <h2>Служба поддержки</h2>
                <span className="chat-presence online">
                  <i className="presence-dot" />
                  на связи
                  <em>
                    {ROLE_LABELS[userRole]} · {myName}
                  </em>
                </span>
              </div>
            </div>
          </header>

          <div className="chat-messages" ref={myMessagesRef}>
            {myLoading && !myTicket ? (
              <div className="chat-pane-empty">
                <Loader2 size={20} className="spin" />
                <p>Загружаем чат поддержки…</p>
              </div>
            ) : myTicket && myTicket.messages.length > 0 ? (
              myTicket.messages.map((message) => (
                <SupportBubble
                  key={message.id}
                  message={message}
                  own={message.sender === 'user'}
                />
              ))
            ) : (
              <div className="chat-empty-dialog">
                <div className="empty-icon">
                  <LifeBuoy size={22} />
                </div>
                <h3>Чем помочь?</h3>
                <p>
                  Опишите вопрос — поддержка ответит здесь. Можно выбрать
                  готовую тему:
                </p>
                <div className="quick-replies">
                  {QUICK_TOPICS.map((topic) => (
                    <button
                      key={topic}
                      type="button"
                      className="quick-reply"
                      onClick={() => useTopic(topic)}
                    >
                      {topic}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {myError && <div className="chat-error">{myError}</div>}

          <form
            className="chat-composer"
            onSubmit={(event) => {
              event.preventDefault()
              void handleMySend()
            }}
          >
            <textarea
              ref={myInputRef}
              value={myText}
              onChange={(event) => setMyText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  void handleMySend()
                }
              }}
              placeholder="Напишите в поддержку…"
              rows={1}
              maxLength={1500}
              aria-label="Сообщение в поддержку"
            />
            <button
              type="submit"
              className="send-btn"
              disabled={!myText.trim() || mySending}
              aria-label="Отправить в поддержку"
            >
              {mySending ? (
                <Loader2 size={18} className="spin" />
              ) : (
                <Send size={18} />
              )}
            </button>
          </form>
        </section>
      )}

      {tab === 'desk' && (
        <div className="chats-layout support-layout">
          <aside className="card chat-list-panel">
            <div className="chat-list-head support-list-head">
              <div>
                <h2>Обращения</h2>
                <p>Клиенты, сотрудники и компании</p>
              </div>
              <button
                type="button"
                className="add-outline-btn support-outbound-toggle"
                onClick={() => setOutboundOpen((prev) => !prev)}
              >
                {outboundOpen ? 'Скрыть' : (
                  <>
                    <Plus size={14} /> Написать первым
                  </>
                )}
              </button>
            </div>

            {outboundOpen && (
              <form
                className="support-outbound"
                onSubmit={(event) => {
                  event.preventDefault()
                  void handleOutbound()
                }}
              >
                <label className="hire-field">
                  <span>Кому написать</span>
                  <select
                    value={outboundKey}
                    onChange={(event) => setOutboundKey(event.target.value)}
                  >
                    <option value="">Выберите пользователя…</option>
                    {contacts.map((contact) => (
                      <option key={contact.userKey} value={contact.userKey}>
                        {ROLE_LABELS[contact.userRole]} · {contact.userName}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="hire-field">
                  <span>Сообщение от поддержки</span>
                  <textarea
                    value={outboundText}
                    onChange={(event) => setOutboundText(event.target.value)}
                    placeholder="Напишите пользователю первым…"
                    rows={2}
                    maxLength={1500}
                  />
                </label>
                {outboundError && <p className="hire-error">{outboundError}</p>}
                <button
                  type="submit"
                  className="btn-primary support-outbound-submit"
                  disabled={
                    !outboundKey ||
                    !outboundText.trim() ||
                    outboundSending
                  }
                >
                  {outboundSending ? 'Отправляем…' : 'Связаться'}
                </button>
              </form>
            )}

            {deskError && tickets.length === 0 && (
              <div className="chat-list-empty">
                <p>{deskError}</p>
              </div>
            )}

            {!deskError && tickets.length === 0 && (
              <div className="chat-list-empty">
                <div className="empty-icon">
                  <ShieldCheck size={22} />
                </div>
                <h3>Обращений пока нет</h3>
                <p>
                  Когда клиент, сотрудник или компания напишет в поддержку,
                  обращение появится здесь.
                </p>
              </div>
            )}

            {tickets.length > 0 && (
              <div className="chat-list">
                {tickets.map((ticket) => (
                  <button
                    key={ticket.id}
                    type="button"
                    className={`chat-item ${ticket.id === activeId ? 'active' : ''}`}
                    onClick={() => {
                      setActiveId(ticket.id)
                      setReplyText('')
                      setDeskError(null)
                    }}
                  >
                    <span
                      className="avatar avatar-md"
                      style={{
                        background: `linear-gradient(135deg, ${ROLE_COLORS[ticket.userRole]}, var(--accent-2))`,
                      }}
                    >
                      {getInitials(ticket.userName)}
                    </span>
                    <span className="chat-item-text">
                      <span className="chat-item-top">
                        <strong>{ticket.userName}</strong>
                        <time>
                          {formatChatListTime(
                            ticket.lastMessageAt ?? ticket.updatedAt,
                          )}
                        </time>
                      </span>
                      <span className="chat-item-bottom">
                        <span
                          className={`chat-item-preview support-role-preview role-${ticket.userRole}`}
                        >
                          <i
                            className="dot"
                            style={{
                              background: ROLE_COLORS[ticket.userRole],
                            }}
                          />
                          {ROLE_LABELS[ticket.userRole]} ·{' '}
                          {ticket.lastMessage || 'Нет сообщений'}
                        </span>
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </aside>

          <section className="card chat-pane">
            {!activeTicket ? (
              <div className="chat-pane-empty">
                <div className="empty-icon">
                  <LifeBuoy size={24} />
                </div>
                <h3>Выберите обращение</h3>
                <p>
                  Поддержка может отвечать клиентам, сотрудникам и компаниям, а
                  также написать пользователю первой.
                </p>
              </div>
            ) : (
              <>
                <header className="chat-header">
                  <div className="chat-peer">
                    <span
                      className="avatar avatar-md"
                      style={{
                        background: `linear-gradient(135deg, ${ROLE_COLORS[activeTicket.userRole]}, var(--accent-2))`,
                      }}
                    >
                      {getInitials(activeTicket.userName)}
                    </span>
                    <div className="chat-peer-text">
                      <h2>{activeTicket.userName}</h2>
                      <span className="chat-presence">
                        <i
                          className="dot"
                          style={{
                            background: ROLE_COLORS[activeTicket.userRole],
                          }}
                        />
                        {ROLE_LABELS[activeTicket.userRole]} ·{' '}
                        {activeTicket.userKey}
                      </span>
                    </div>
                  </div>
                </header>

                <div className="chat-messages" ref={deskMessagesRef}>
                  {activeTicket.messages.map((message) => (
                    <SupportBubble
                      key={message.id}
                      message={message}
                      own={message.sender === 'support'}
                    />
                  ))}
                </div>

                {deskError && <div className="chat-error">{deskError}</div>}

                <form
                  className="chat-composer"
                  onSubmit={(event) => {
                    event.preventDefault()
                    void handleDeskReply()
                  }}
                >
                  <textarea
                    value={replyText}
                    onChange={(event) => setReplyText(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.shiftKey) {
                        event.preventDefault()
                        void handleDeskReply()
                      }
                    }}
                    placeholder={`Ответ для ${activeTicket.userName}…`}
                    rows={1}
                    maxLength={1500}
                    aria-label="Ответ поддержки"
                  />
                  <button
                    type="submit"
                    className="send-btn"
                    disabled={!replyText.trim() || replySending}
                    aria-label="Отправить ответ"
                  >
                    {replySending ? (
                      <Loader2 size={18} className="spin" />
                    ) : (
                      <Send size={18} />
                    )}
                  </button>
                </form>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
