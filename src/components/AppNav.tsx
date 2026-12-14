import {
  LifeBuoy,
  MessageCircle,
  NotebookPen,
  ShoppingBag,
  Users,
} from 'lucide-react'

export type AppView = 'planner' | 'trainers' | 'chats' | 'store' | 'support'

interface AppNavProps {
  view: AppView
  onChange: (view: AppView) => void
  unreadCount: number
  variant: 'sidebar' | 'mobile'
}

export function AppNav({ view, onChange, unreadCount, variant }: AppNavProps) {
  const items: {
    id: AppView
    label: string
    icon: typeof NotebookPen
  }[] = [
    { id: 'planner', label: 'Дневник', icon: NotebookPen },
    { id: 'trainers', label: 'Тренеры', icon: Users },
    { id: 'chats', label: 'Чаты', icon: MessageCircle },
    { id: 'store', label: 'Магазин', icon: ShoppingBag },
    { id: 'support', label: 'Помощь', icon: LifeBuoy },
  ]

  return (
    <nav className={`app-nav ${variant}`} aria-label="Разделы приложения">
      {items.map((item) => {
        const Icon = item.icon
        const active = view === item.id
        return (
          <button
            key={item.id}
            type="button"
            className={`nav-item ${active ? 'active' : ''}`}
            onClick={() => onChange(item.id)}
            aria-current={active ? 'page' : undefined}
          >
            <Icon size={18} />
            <span>{item.label}</span>
            {item.id === 'chats' && unreadCount > 0 && (
              <i className="nav-badge">{unreadCount > 9 ? '9+' : unreadCount}</i>
            )}
          </button>
        )
      })}
    </nav>
  )
}
