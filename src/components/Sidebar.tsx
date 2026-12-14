import { Dumbbell, NotebookPen, RefreshCw, Wallet } from 'lucide-react'
import type { DayData, DaysMap } from '../types'
import { CATEGORIES, CATEGORY_IDS } from '../types'
import { addDays, pluralize, toKey } from '../utils/date'
import { formatMoney, getInitials } from '../utils/format'
import {
  profileColors,
  profileDisplayName,
  profileRoleLabel,
  type UserProfile,
} from '../utils/profile'
import { ProgressRing } from './ProgressRing'
import { MiniCalendar } from './MiniCalendar'
import { AppNav, type AppView } from './AppNav'
import { AdSlot } from './AdSlot'

interface SidebarProps {
  selectedDate: Date
  days: DaysMap
  day: DayData
  onSelectDate: (date: Date) => void
  view: AppView
  onNavigate: (view: AppView) => void
  unreadCount: number
  profile: UserProfile
  onOpenProfile: () => void
  walletBalance: number | null
  walletLoading: boolean
  onOpenWallet: () => void
  onOpenStore?: (target: { category?: string; productId?: string }) => void
}

export function Sidebar({
  selectedDate,
  days,
  day,
  onSelectDate,
  view,
  onNavigate,
  unreadCount,
  profile,
  onOpenProfile,
  walletBalance,
  walletLoading,
  onOpenWallet,
  onOpenStore,
}: SidebarProps) {
  const total = day.tasks.length
  const done = day.tasks.filter((t) => t.done).length
  const progress = total > 0 ? (done / total) * 100 : 0

  const categoryCounts = CATEGORY_IDS.map((id) => ({
    id,
    count: day.tasks.filter((t) => t.category === id).length,
  })).filter((item) => item.count > 0)

  const mondayOffset = (selectedDate.getDay() + 6) % 7
  const weekStart = addDays(selectedDate, -mondayOffset)
  let weekWorkouts = 0
  let weekMinutes = 0
  for (let i = 0; i < 7; i++) {
    const key = toKey(addDays(weekStart, i))
    const workouts = days[key]?.workouts ?? []
    weekWorkouts += workouts.length
    weekMinutes += workouts.reduce((sum, w) => sum + (w.duration || 0), 0)
  }

  const [color1, color2] = profileColors(profile)
  const displayName = profileDisplayName(profile)

  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark">
          <NotebookPen size={22} />
        </div>
        <div>
          <span className="brand-name">Денник</span>
          <span className="brand-tagline">ежедневник нового формата</span>
        </div>
      </div>

      <AppNav
        view={view}
        onChange={onNavigate}
        unreadCount={unreadCount}
        variant="sidebar"
      />

      {view === 'planner' ? (
        <>
          <MiniCalendar
            selectedDate={selectedDate}
            days={days}
            onSelect={onSelectDate}
          />

          <section className="card summary-card">
            <div className="summary-top">
              <ProgressRing progress={progress} size={100} stroke={9} />
              <div className="summary-info">
                <h2 className="card-title">Прогресс дня</h2>
                <p className="summary-count">
                  <strong>{done}</strong> из {total} задач
                </p>
                <div className="summary-stats">
                  <span className="stat-pill">
                    <i className="dot accent" />
                    {total - done} активных
                  </span>
                </div>
              </div>
            </div>

            {categoryCounts.length > 0 && (
              <div className="category-list">
                {categoryCounts.map(({ id, count }) => (
                  <span key={id} className="category-chip">
                    <i
                      className="dot"
                      style={{ background: CATEGORIES[id].color }}
                    />
                    {CATEGORIES[id].label}
                    <b>{count}</b>
                  </span>
                ))}
              </div>
            )}

            <div className="workout-summary">
              <span className="workout-summary-icon">
                <Dumbbell size={16} />
              </span>
              <div className="workout-summary-text">
                <span className="workout-summary-label">
                  Тренировки за неделю
                </span>
                <span className="workout-summary-value">
                  {weekWorkouts > 0
                    ? `${weekWorkouts} ${pluralize(weekWorkouts, 'тренировка', 'тренировки', 'тренировок')} · ${weekMinutes} мин`
                    : 'Пока нет тренировок'}
                </span>
              </div>
            </div>

            <div className="workout-summary wallet-mini">
              <span className="workout-summary-icon wallet-mini-icon">
                <Wallet size={16} />
              </span>
              <div className="workout-summary-text">
                <span className="workout-summary-label">
                  {profile.mode === 'trainer' ? 'Заработано' : 'Баланс'}
                </span>
                <span className="workout-summary-value">
                  {walletLoading
                    ? 'Загружаем…'
                    : formatMoney(walletBalance ?? 0)}
                </span>
              </div>
              {profile.mode !== 'trainer' && (
                <button
                  type="button"
                  className="wallet-mini-btn"
                  onClick={onOpenWallet}
                  disabled={walletLoading}
                >
                  Пополнить
                </button>
              )}
            </div>
          </section>

          <AdSlot placement="planner_sidebar" onOpenStore={onOpenStore} />

          <div className="sidebar-tip">
            <span>
              <kbd>N</kbd> — новая задача
            </span>
            <span>
              <kbd>/</kbd> — поиск
            </span>
          </div>
        </>
      ) : (
        <>
          <section className="card sidebar-profile-card">
            <div className="sidebar-profile-main">
              <span
                className="avatar avatar-lg"
                style={{
                  background: `linear-gradient(135deg, ${color1}, ${color2})`,
                }}
              >
                {getInitials(displayName)}
              </span>
              <div>
                <h2 className="card-title">{displayName}</h2>
                <span className="role-pill">{profileRoleLabel(profile)}</span>
              </div>
            </div>
            <div className="wallet-mini-card">
              <div className="workout-summary-text">
                <span className="workout-summary-label">
                  {profile.mode === 'trainer' ? 'Заработано' : 'Баланс'}
                </span>
                <span className="workout-summary-value">
                  {walletLoading
                    ? 'Загружаем…'
                    : formatMoney(walletBalance ?? 0)}
                </span>
              </div>
              {profile.mode !== 'trainer' && (
                <button
                  type="button"
                  className="wallet-mini-btn"
                  onClick={onOpenWallet}
                  disabled={walletLoading}
                >
                  <Wallet size={13} /> Пополнить
                </button>
              )}
            </div>
            <button
              type="button"
              className="add-outline-btn sidebar-profile-btn"
              onClick={onOpenProfile}
            >
              <RefreshCw size={14} />
              Сменить профиль
            </button>
          </section>

          <div className="sidebar-note">
            {view === 'support' ? (
              <p>
                Служба поддержки на связи: пишите в чат как клиент, сотрудник
                или компания. Поддержка также может связаться с пользователями
                первой через панель поддержки.
              </p>
            ) : view === 'store' ? (
              <p>
                Рекламные предложения партнёров: спортпит, гантели, грифы, блины
                и аксессуары. Покупки оплачиваются с вашего баланса.
              </p>
            ) : view === 'trainers' ? (
              <p>
                {profile.mode === 'company'
                  ? 'Нанимайте тренеров в штат: оплата удерживается в эскроу, пока работа не выполнена и не подтверждена записью онлайн-тренировки.'
                  : 'Выберите специалиста, изучите отзывы, цены, скидки и продвижение и нажмите «Нанять» — откроется отдельный чат.'}
              </p>
            ) : profile.mode === 'student' ? (
              <p>
                Общайтесь с тренером в чате, звоните по аудио или видео и
                записывайте тренировки. Оплата удерживается в эскроу до
                подтверждения выполнения работ.
              </p>
            ) : profile.mode === 'company' ? (
              <p>
                Общайтесь с тренерами в чате и на видеозвонках, записывайте
                онлайн-тренировки и подтверждайте выполнение работ для
                разблокировки оплаты.
              </p>
            ) : (
              <p>
                Создайте анкету, портфолио и цену, продвигайте себя и
                приложение, принимайте сообщения и звонки с записью тренировок.
              </p>
            )}
          </div>
          <AdSlot placement="planner_sidebar" onOpenStore={onOpenStore} />
        </>
      )}
    </aside>
  )
}
