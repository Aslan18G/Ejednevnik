import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Bell,
  CheckCheck,
  Dumbbell,
  LifeBuoy,
  Loader2,
  MessageCircle,
  ShieldAlert,
  Store,
  Users,
  Wallet,
} from 'lucide-react'
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationItem,
} from '../api'
import { formatDayLabel, formatClockTime } from '../utils/format'

interface NotificationsBellProps {
  userKey: string | null
  onAction: (data: Record<string, unknown>) => void
}

function notificationIcon(type: string) {
  switch (type) {
    case 'message':
      return <MessageCircle size={15} />
    case 'chat':
      return <Users size={15} />
    case 'escrow':
      return <ShieldAlert size={15} />
    case 'order':
      return <Store size={15} />
    case 'workout':
      return <Dumbbell size={15} />
    case 'support':
      return <LifeBuoy size={15} />
    case 'wallet':
      return <Wallet size={15} />
    default:
      return <Bell size={15} />
  }
}

export function NotificationsBell({
  userKey,
  onAction,
}: NotificationsBellProps) {
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<NotificationItem[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)

  const load = useCallback(
    async (showLoading = false) => {
      if (!userKey) {
        setItems([])
        setUnreadCount(0)
        return
      }
      if (showLoading) setLoading(true)
      try {
        const data = await fetchNotifications(userKey)
        setItems(data.notifications)
        setUnreadCount(data.unreadCount)
        setError(null)
      } catch (err) {
        if (showLoading) {
          setError(
            err instanceof Error
              ? err.message
              : 'Не удалось загрузить уведомления',
          )
        }
      } finally {
        if (showLoading) setLoading(false)
      }
    },
    [userKey],
  )

  useEffect(() => {
    void load(false)
    if (!userKey) return
    const timer = window.setInterval(() => {
      void load(false)
    }, 5000)
    return () => window.clearInterval(timer)
  }, [load, userKey])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: MouseEvent) => {
      if (
        rootRef.current &&
        !rootRef.current.contains(event.target as Node)
      ) {
        setOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const handleToggle = () => {
    const next = !open
    setOpen(next)
    if (next) void load(true)
  }

  const handleItemClick = async (item: NotificationItem) => {
    if (userKey && !item.read) {
      setItems((current) =>
        current.map((entry) =>
          entry.id === item.id ? { ...entry, read: true } : entry,
        ),
      )
      setUnreadCount((count) => Math.max(0, count - 1))
      void markNotificationRead(item.id, userKey).catch(() => {})
    }
    setOpen(false)
    onAction(item.data ?? {})
  }

  const handleReadAll = async () => {
    if (!userKey) return
    setItems((current) =>
      current.map((entry) => ({ ...entry, read: true })),
    )
    setUnreadCount(0)
    try {
      await markAllNotificationsRead(userKey)
    } catch {
      // ignore and refresh
    }
  }

  const effectiveUnread = items.filter((item) => !item.read).length
  const badge = Math.max(unreadCount, effectiveUnread)

  return (
    <div className="notif-wrap" ref={rootRef}>
      <button
        type="button"
        className={`icon-btn notif-btn ${open ? 'active' : ''}`}
        onClick={handleToggle}
        aria-label={`Уведомления${badge > 0 ? `: ${badge} новых` : ''}`}
        title="Уведомления"
      >
        <Bell size={18} />
        {badge > 0 && (
          <span className="notif-badge">{badge > 99 ? '99+' : badge}</span>
        )}
      </button>

      {open && (
        <div className="notif-panel" role="dialog" aria-label="Уведомления">
          <div className="notif-head">
            <div>
              <b>Уведомления</b>
              <span>
                {badge > 0 ? `${badge} новых` : 'Все прочитано'}
              </span>
            </div>
            {badge > 0 && (
              <button
                type="button"
                className="text-btn notif-read-all"
                onClick={() => void handleReadAll()}
              >
                <CheckCheck size={14} />
                Прочитать все
              </button>
            )}
          </div>
          <div className="notif-list">
            {loading && items.length === 0 && (
              <div className="notif-empty">
                <Loader2 size={18} className="spin" />
                Загружаем…
              </div>
            )}
            {error && <div className="notif-empty error">{error}</div>}
            {!loading && !error && items.length === 0 && (
              <div className="notif-empty">
                <Bell size={20} />
                Пока нет уведомлений
              </div>
            )}
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`notif-item ${item.read ? 'read' : 'unread'}`}
                onClick={() => void handleItemClick(item)}
              >
                <span className={`notif-icon type-${item.type}`}>
                  {notificationIcon(item.type)}
                </span>
                <span className="notif-content">
                  <b>{item.title}</b>
                  {item.text && <span>{item.text}</span>}
                  <small>
                    {formatDayLabel(item.createdAt)} ·{' '}
                    {formatClockTime(item.createdAt)}
                  </small>
                </span>
                {!item.read && <i className="notif-dot" />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
