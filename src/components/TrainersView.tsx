import { useEffect, useMemo, useState } from 'react'
import {
  BadgeCheck,
  Building2,
  ChevronDown,
  Clock,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  SearchX,
  ShieldCheck,
  Star,
  TrendingUp,
  UserPlus,
  Users,
} from 'lucide-react'
import {
  fetchCompanySanctions,
  fetchEscrowForHirer,
  type CompanySanction,
  type EscrowDeal,
  type Trainer,
} from '../api'
import {
  TRAINER_SPECIALTIES,
  TRAINER_SPECIALTY_IDS,
} from '../data/trainerSpecialties'
import { formatMoney, getInitials } from '../utils/format'
import { FRIEND_DISCOUNT_PERCENT, getTrainingPlans } from '../utils/pricing'
import type { UserProfile } from '../utils/profile'
import { TrainerModal } from './TrainerModal'
import {
  GroupCallModal,
  type GroupCallEmployee,
} from './GroupCallModal'
import { AdSlot } from './AdSlot'

type SortMode = 'rating' | 'priceAsc' | 'priceDesc' | 'experience'

interface TrainersViewProps {
  profile: UserProfile
  trainers: Trainer[]
  loading: boolean
  error: string | null
  onRetry: () => void
  onHired: (chatId: string) => void
  onOpenStudio?: (trainer: Trainer | null) => void
  initialTrainerId?: string | null
  onInitialTrainerOpened?: () => void
  onStartGroupCall?: (payload: {
    title: string
    kind: 'audio' | 'video'
    invitees: string[]
  }) => void
  onOpenStore?: (target: { category?: string; productId?: string }) => void
  onTrainerUpdated?: (trainer: Trainer) => void
}

const PROMO_LABELS: Record<string, string> = {
  boost: 'Быстрый старт',
  top: 'Топ каталога',
  premium: 'Премиум',
}

const ESCROW_LABELS: Record<string, string> = {
  held: 'В эскроу',
  awaiting_confirmation: 'Ожидает подтверждения',
  released: 'Оплачено',
  refunded: 'Возврат',
}

export function TrainersView({
  profile,
  trainers,
  loading,
  error,
  onRetry,
  onHired,
  onOpenStudio,
  initialTrainerId,
  onInitialTrainerOpened,
  onStartGroupCall,
  onOpenStore,
  onTrainerUpdated,
}: TrainersViewProps) {
  const [query, setQuery] = useState('')
  const [specialty, setSpecialty] = useState('all')
  const [sort, setSort] = useState<SortMode>('rating')
  const [maxPrice, setMaxPrice] = useState(5000)
  const [selectedTrainer, setSelectedTrainer] = useState<Trainer | null>(null)
  const [companyDeals, setCompanyDeals] = useState<EscrowDeal[]>([])
  const [companyDealsLoading, setCompanyDealsLoading] = useState(false)
  const [groupCallModalOpen, setGroupCallModalOpen] = useState(false)
  const [companySanctions, setCompanySanctions] = useState<CompanySanction[]>([])
  const activeSanction = companySanctions.find((sanction) => sanction.banned)

  const employees = useMemo<GroupCallEmployee[]>(() => {
    const map = new Map<string, GroupCallEmployee>()
    for (const deal of companyDeals) {
      if (deal.status === 'refunded') continue
      if (!map.has(deal.trainerId)) {
        map.set(deal.trainerId, {
          trainerId: deal.trainerId,
          trainerName: deal.trainerName,
          subtitle: deal.title,
        })
      }
    }
    return [...map.values()]
  }, [companyDeals])

  useEffect(() => {
    if (!initialTrainerId || trainers.length === 0) return
    const found = trainers.find((trainer) => trainer.id === initialTrainerId)
    if (found) {
      setSelectedTrainer(found)
      onInitialTrainerOpened?.()
    }
  }, [initialTrainerId, trainers, onInitialTrainerOpened])

  useEffect(() => {
    if (profile.mode !== 'company' || !profile.companyId) {
      setCompanyDeals([])
      setCompanySanctions([])
      return
    }
    let cancelled = false
    setCompanyDealsLoading(true)
    fetchEscrowForHirer(`company:${profile.companyId}`)
      .then((deals) => {
        if (!cancelled) setCompanyDeals(deals)
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setCompanyDealsLoading(false)
      })
    fetchCompanySanctions(profile.companyId)
      .then((list) => {
        if (!cancelled) setCompanySanctions(list)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [profile.mode, profile.companyId])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const list = trainers.filter((trainer) => {
      if (specialty !== 'all' && !trainer.specialties.includes(specialty)) {
        return false
      }
      if (trainer.price > maxPrice) return false
      if (!needle) return true
      const specialtyLabels = trainer.specialties
        .map((id) => TRAINER_SPECIALTIES[id]?.label ?? '')
        .join(' ')
      const haystack = [
        trainer.name,
        trainer.title,
        trainer.bio,
        trainer.city,
        trainer.tags.join(' '),
        specialtyLabels,
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(needle)
    })

    return [...list].sort((a, b) => {
      if (a.promoted !== b.promoted) return a.promoted ? -1 : 1
      if (sort === 'priceAsc') return a.price - b.price
      if (sort === 'priceDesc') return b.price - a.price
      if (sort === 'experience') return b.experienceYears - a.experienceYears
      return b.rating - a.rating || b.reviewsCount - a.reviewsCount
    })
  }, [trainers, query, specialty, sort, maxPrice])

  const resetFilters = () => {
    setQuery('')
    setSpecialty('all')
    setSort('rating')
    setMaxPrice(5000)
  }

  return (
    <div className="market-view">
      <section className="market-hero">
        <div className="market-hero-text">
          <div className="hero-eyebrow">
            <span>Маркетплейс тренеров</span>
            <span className="today-badge">Профи.ру-стиль</span>
          </div>
          <h1>
            {profile.mode === 'company'
              ? 'Наймите тренеров в свою команду'
              : 'Найдите тренера под свои цели'}
          </h1>
          <p>
            {profile.mode === 'company'
              ? 'Подберите специалистов в штат: полная или частичная занятость, контракт. Оплата удерживается в эскроу, пока работа не выполнена и не подтверждена записью онлайн-тренировки.'
              : 'Сравните специалистов по направлению, цене и отзывам. Выберите подходящий пакет со скидкой, нажмите «Нанять» — оплата удерживается в эскроу, а общение и онлайн-тренировки с записью доступны в отдельном чате.'}
          </p>
          <div className="market-stats">
            <span>
              <b>{trainers.length || 12}</b> тренеров
            </span>
            <span>
              <b>{TRAINER_SPECIALTY_IDS.length}</b> направлений
            </span>
            <span>
              <b>−{FRIEND_DISCOUNT_PERCENT}%</b> за друга
            </span>
          </div>
        </div>
        <div className="market-hero-tile" aria-hidden="true">
          <Users size={34} />
        </div>
      </section>

      <AdSlot placement="trainers" onOpenStore={onOpenStore} />

      <section className="filters-card card">
        <div className="filters-row">
          <label className="filter-search">
            <Search size={16} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Имя тренера, направление или запрос"
              aria-label="Поиск тренера"
            />
          </label>

          <label className="filter-select">
            <span className="select-wrap">
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value as SortMode)}
                aria-label="Сортировка"
              >
                <option value="rating">По рейтингу</option>
                <option value="priceAsc">Сначала дешевле</option>
                <option value="priceDesc">Сначала дороже</option>
                <option value="experience">По опыту</option>
              </select>
              <ChevronDown size={14} />
            </span>
          </label>

          <label className="filter-price">
            <span>
              Бюджет: <b>до {formatMoney(maxPrice)}</b> / занятие
            </span>
            <input
              type="range"
              min={1500}
              max={5000}
              step={500}
              value={maxPrice}
              onChange={(event) => setMaxPrice(Number(event.target.value))}
              aria-label="Максимальная цена за занятие"
            />
          </label>
        </div>

        <div className="specialty-chips" role="tablist" aria-label="Направления">
          <button
            type="button"
            role="tab"
            aria-selected={specialty === 'all'}
            className={`filter-chip ${specialty === 'all' ? 'active' : ''}`}
            onClick={() => setSpecialty('all')}
          >
            Все направления
          </button>
          {TRAINER_SPECIALTY_IDS.map((id) => {
            const meta = TRAINER_SPECIALTIES[id]
            const active = specialty === id
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`filter-chip ${active ? 'active' : ''}`}
                style={
                  active
                    ? {
                        color: meta.color,
                        borderColor: `${meta.color}66`,
                        background: `${meta.color}1a`,
                      }
                    : undefined
                }
                onClick={() => setSpecialty(id)}
              >
                <i className="dot" style={{ background: meta.color }} />
                {meta.label}
              </button>
            )
          })}
        </div>
      </section>

      {profile.mode === 'company' && (
        <section className="card company-panel">
          <div className="company-panel-head">
            <div className="company-panel-title">
              <span className="section-icon">
                <Building2 size={17} />
              </span>
              <div>
                <h2 className="card-title">Сотрудники компании</h2>
                <p>Нанятые тренеры и статус удержания оплаты</p>
              </div>
            </div>
            <div className="company-panel-actions">
              <button
                type="button"
                className="btn-primary company-call-btn"
                onClick={() => setGroupCallModalOpen(true)}
                disabled={
                  employees.length === 0 ||
                  !onStartGroupCall ||
                  Boolean(activeSanction)
                }
                title={
                  employees.length === 0
                    ? 'Сначала наймите сотрудников в штат'
                    : undefined
                }
              >
                <Users size={15} />
                Групповой созвон
              </button>
              <span className="section-count">{companyDeals.length}</span>
            </div>
          </div>
          {activeSanction ? (
            <div className="company-sanction-banner">
              <ShieldCheck size={17} />
              <div>
                <b>
                  Компания заблокирована. Штраф:{' '}
                  {formatMoney(activeSanction.fine)}
                </b>
                <p>
                  Возмещение морального и физического ущерба:{' '}
                  <b>{formatMoney(activeSanction.damages)}</b> — безотлагательно.
                  Причина: {activeSanction.reason}
                </p>
              </div>
            </div>
          ) : (
            <p className="company-honesty-note">
              <ShieldCheck size={14} />
              Компании обязаны чётко и ясно указывать реальную сумму оплаты. За
              уклонение или обман — бан, штраф от 1 000 000 до 10 000 000 ₽ и
              безотлагательное возмещение морального и физического ущерба.
            </p>
          )}
          {companyDealsLoading && companyDeals.length === 0 ? (
            <p className="company-panel-empty">
              <Loader2 size={15} className="spin" /> Загружаем сотрудников…
            </p>
          ) : companyDeals.length === 0 ? (
            <p className="company-panel-empty">
              <ShieldCheck size={16} />
              Наймите первого тренера в штат — оплата будет удерживаться в
              эскроу, пока работа не выполнена и не подтверждена.
            </p>
          ) : (
            <div className="company-staff-list">
              {companyDeals.map((deal) => (
                <div key={deal.id} className="company-staff-item">
                  <span
                    className="avatar avatar-sm"
                    style={{
                      background:
                        'linear-gradient(135deg, var(--accent), var(--accent-2))',
                    }}
                  >
                    {getInitials(deal.trainerName)}
                  </span>
                  <div className="company-staff-info">
                    <b>{deal.trainerName}</b>
                    <small>
                      {deal.title} · {formatMoney(deal.amount)}
                    </small>
                  </div>
                  <span
                    className={`escrow-mini-status status-${deal.status}`}
                  >
                    {ESCROW_LABELS[deal.status] ?? deal.status}
                  </span>
                  <button
                    type="button"
                    className="add-outline-btn"
                    onClick={() => onHired(deal.chatId)}
                  >
                    Открыть чат
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <div className="results-head">
        <span>
          Найдено <b>{filtered.length}</b>{' '}
          {filtered.length === 1 ? 'тренер' : 'тренеров'}
        </span>
        {(query || specialty !== 'all' || maxPrice < 5000 || sort !== 'rating') && (
          <button type="button" className="text-btn" onClick={resetFilters}>
            Сбросить фильтры
          </button>
        )}
      </div>

      {loading && trainers.length === 0 && (
        <div className="market-state card">
          <Loader2 size={24} className="spin" />
          <p>Загружаем тренеров…</p>
        </div>
      )}

      {error && (
        <div className="market-state card">
          <h3>Не удалось загрузить каталог</h3>
          <p>{error}</p>
          <button type="button" className="btn-primary" onClick={onRetry}>
            <RefreshCw size={16} />
            Повторить
          </button>
        </div>
      )}

      {!loading && !error && filtered.length === 0 && (
        <div className="market-state card">
          <div className="empty-icon">
            <SearchX size={24} />
          </div>
          <h3>Ничего не найдено</h3>
          <p>Попробуйте изменить запрос, направление или увеличить бюджет.</p>
          <button type="button" className="add-outline-btn" onClick={resetFilters}>
            Сбросить фильтры
          </button>
        </div>
      )}

      {filtered.length > 0 && (
        <div className="trainer-grid">
          {filtered.map((trainer) => {
            const plans = getTrainingPlans(trainer.price)
            const isSelf =
              profile.mode === 'trainer' && profile.trainerId === trainer.id
            return (
              <article key={trainer.id} className="trainer-card">
                <div className="trainer-card-head">
                  <div
                    className="avatar avatar-lg"
                    style={{
                      background: `linear-gradient(135deg, ${trainer.color}, ${trainer.color2})`,
                    }}
                  >
                    {getInitials(trainer.name)}
                  </div>
                  <div className="trainer-card-title">
                    <h3>
                      {trainer.name}
                      {trainer.verified && (
                        <BadgeCheck size={17} className="verified-icon" />
                      )}
                      {trainer.promoted && (
                        <span className="promo-badge">
                          <TrendingUp size={11} />
                          {PROMO_LABELS[trainer.promotionPlan] ?? 'Продвигается'}
                        </span>
                      )}
                      {isSelf && <span className="self-badge">Это вы</span>}
                    </h3>
                    <p>{trainer.title}</p>
                    <div className="trainer-rating-row">
                      {trainer.reviewsCount > 0 ? (
                        <>
                          <span className="rating-badge">
                            <Star size={13} />
                            {trainer.rating.toFixed(1)}
                          </span>
                          <span>({trainer.reviewsCount} отзывов)</span>
                        </>
                      ) : (
                        <span className="new-profile-badge">Новый профиль</span>
                      )}
                      <span className="dot-sep">·</span>
                      <span>
                        <Clock size={12} /> {trainer.experienceYears} лет
                      </span>
                    </div>
                  </div>
                </div>

                <div className="trainer-city">
                  <MapPin size={13} />
                  {trainer.city}
                </div>

                <div className="trainer-specs">
                  {trainer.specialties.map((id) => {
                    const meta = TRAINER_SPECIALTIES[id]
                    if (!meta) return null
                    return (
                      <span
                        key={id}
                        className="spec-chip"
                        style={{
                          color: meta.color,
                          borderColor: `${meta.color}44`,
                          background: `${meta.color}14`,
                        }}
                      >
                        <i className="dot" style={{ background: meta.color }} />
                        {meta.label}
                      </span>
                    )
                  })}
                </div>

                <p className="trainer-card-bio">{trainer.bio}</p>

                <div className="trainer-cost">
                  <div className="trainer-cost-main">
                    <strong>{formatMoney(trainer.price)}</strong>
                    <span>/ занятие</span>
                  </div>
                  <div className="trainer-cost-discounts">
                    <span>
                      4 занятия — <b>{formatMoney(plans[1].perSession)}</b>/зан.
                      <i>−{plans[1].discountPercent}%</i>
                    </span>
                    <span>
                      8 занятий — <b>{formatMoney(plans[2].perSession)}</b>/зан.
                      <i>−{plans[2].discountPercent}%</i>
                    </span>
                    <span className="friend-price">
                      <UserPlus size={12} />
                      Приведи друга — ещё −{FRIEND_DISCOUNT_PERCENT}%
                    </span>
                  </div>
                </div>

                <div className="trainer-actions">
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setSelectedTrainer(trainer)}
                  >
                    Подробнее
                  </button>
                  {isSelf ? (
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => onOpenStudio?.(trainer)}
                    >
                      Кабинет тренера
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => setSelectedTrainer(trainer)}
                    >
                      {profile.mode === 'company'
                        ? 'Нанять в штат'
                        : 'Нанять тренера'}
                    </button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      {groupCallModalOpen && (
        <GroupCallModal
          employees={employees}
          onClose={() => setGroupCallModalOpen(false)}
          onStart={(payload) => onStartGroupCall?.(payload)}
        />
      )}

      {selectedTrainer && (
        <TrainerModal
          key={selectedTrainer.id}
          trainer={selectedTrainer}
          profile={profile}
          onClose={() => setSelectedTrainer(null)}
          onOpenStudio={onOpenStudio}
          onTrainerUpdated={(updated) => {
            setSelectedTrainer(updated)
            onTrainerUpdated?.(updated)
          }}
          onHired={(chatId) => {
            setSelectedTrainer(null)
            onHired(chatId)
          }}
        />
      )}
    </div>
  )
}
