import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  BadgeCheck,
  Briefcase,
  Check,
  Clock,
  Lock,
  MapPin,
  Phone,
  ShieldCheck,
  Star,
  TrendingUp,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react'
import {
  createChat,
  fetchWallet,
  submitTrainerReview,
  topUpWallet,
  type Trainer,
  type Wallet,
} from '../api'
import { TRAINER_SPECIALTIES } from '../data/trainerSpecialties'
import { formatMoney, getInitials } from '../utils/format'
import { pluralize } from '../utils/date'
import {
  FRIEND_DISCOUNT_PERCENT,
  getTrainingPlans,
  withFriendDiscount,
} from '../utils/pricing'
import { profileDisplayName, type UserProfile } from '../utils/profile'

interface TrainerModalProps {
  trainer: Trainer
  profile: UserProfile
  onClose: () => void
  onHired: (chatId: string) => void
  onOpenStudio?: (trainer: Trainer | null) => void
  onTrainerUpdated?: (trainer: Trainer) => void
}

const EMPLOYMENT_OPTIONS = [
  { id: 'full', label: 'Полная занятость', desc: '5 дней в неделю' },
  { id: 'part', label: 'Частичная занятость', desc: 'Гибкий график' },
  { id: 'contract', label: 'Контракт', desc: 'Проектная работа' },
  { id: 'single', label: 'Разовая подработка', desc: 'Смена или занятие' },
]

export function TrainerModal({
  trainer,
  profile,
  onClose,
  onHired,
  onOpenStudio,
  onTrainerUpdated,
}: TrainerModalProps) {
  const plans = useMemo(() => getTrainingPlans(trainer.price), [trainer.price])
  const [planId, setPlanId] = useState<'single' | 'pack4' | 'pack8'>('pack4')
  const [friend, setFriend] = useState(false)
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [position, setPosition] = useState(trainer.title)
  const [employment, setEmployment] = useState('full')
  const [amount, setAmount] = useState(() =>
    String(
      Math.max(Math.round((trainer.price * 16) / 1000) * 1000, 30000),
    ),
  )

  const [wallet, setWallet] = useState<Wallet | null>(null)
  const [walletLoading, setWalletLoading] = useState(false)
  const [toppingUp, setToppingUp] = useState(false)
  const [honestyConfirmed, setHonestyConfirmed] = useState(false)
  const [policyAccepted, setPolicyAccepted] = useState(false)
  const [declaration, setDeclaration] = useState('')

  const [reviewRating, setReviewRating] = useState(0)
  const [reviewText, setReviewText] = useState('')
  const [reviewConfirmed, setReviewConfirmed] = useState(false)
  const [reviewSubmitting, setReviewSubmitting] = useState(false)
  const [reviewError, setReviewError] = useState<string | null>(null)
  const [reviewThanks, setReviewThanks] = useState<string | null>(null)

  const isTrainerMode = profile.mode === 'trainer'
  const isCompany = profile.mode === 'company'
  const isOwnTrainer = isTrainerMode && profile.trainerId === trainer.id
  const walletOwnerId =
    profile.mode === 'student'
      ? `student:${profile.studentId}`
      : profile.mode === 'company' && profile.companyId
        ? `company:${profile.companyId}`
        : null
  const walletOwnerName = profileDisplayName(profile)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [onClose])

  useEffect(() => {
    if (!walletOwnerId) return
    let cancelled = false
    setWalletLoading(true)
    fetchWallet(walletOwnerId)
      .then((data) => {
        if (!cancelled) setWallet(data)
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setWalletLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [walletOwnerId])

  const selectedPlan = plans.find((plan) => plan.id === planId) ?? plans[0]
  const final = withFriendDiscount(selectedPlan, friend)
  const employmentMeta =
    EMPLOYMENT_OPTIONS.find((item) => item.id === employment) ??
    EMPLOYMENT_OPTIONS[0]
  const companyAmount = Math.max(0, Math.round(Number(amount) || 0))
  const escrowAmount = isCompany ? companyAmount : final.total
  const shortfall = wallet ? Math.max(0, escrowAmount - wallet.balance) : 0
  const canPay = Boolean(wallet) && shortfall === 0 && escrowAmount > 0
  const submitDisabled =
    submitting ||
    isTrainerMode ||
    !canPay ||
    (isCompany && !position.trim()) ||
    (isCompany &&
      (!honestyConfirmed ||
        !policyAccepted ||
        declaration.trim().length < 5))

  const handleReviewSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (reviewSubmitting) return
    if (reviewRating < 1) {
      setReviewError('Выберите оценку от 1 до 5')
      return
    }
    if (reviewText.trim().length < 5) {
      setReviewError('Напишите отзыв подробнее — минимум 5 символов')
      return
    }
    if (!reviewConfirmed) {
      setReviewError(
        'Подтвердите, что отзыв честный. За ложные отзывы предусмотрен штраф 500 000 ₽.',
      )
      return
    }
    const authorId =
      profile.mode === 'student'
        ? `student:${profile.studentId}`
        : profile.mode === 'company' && profile.companyId
          ? `company:${profile.companyId}`
          : ''
    if (!authorId) {
      setReviewError('Оставлять отзывы могут ученики и компании')
      return
    }
    setReviewSubmitting(true)
    setReviewError(null)
    try {
      const result = await submitTrainerReview(trainer.id, {
        authorId,
        authorName: profileDisplayName(profile),
        rating: reviewRating,
        text: reviewText.trim(),
        confirmedReal: true,
      })
      onTrainerUpdated?.(result.trainer)
      setReviewThanks('Спасибо! Отзыв опубликован.')
      setReviewText('')
      setReviewRating(0)
      setReviewConfirmed(false)
    } catch (err) {
      setReviewError(
        err instanceof Error ? err.message : 'Не удалось опубликовать отзыв',
      )
    } finally {
      setReviewSubmitting(false)
    }
  }

  const handleTopUp = async (value: number) => {
    if (!walletOwnerId || toppingUp) return
    setToppingUp(true)
    setError(null)
    try {
      const updated = await topUpWallet(
        walletOwnerId,
        walletOwnerName,
        Math.max(100, Math.ceil(value)),
      )
      setWallet(updated)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Не удалось пополнить кошелёк',
      )
    } finally {
      setToppingUp(false)
    }
  }

  const handleHire = async () => {
    if (isTrainerMode || submitting) return
    if (!canPay) {
      setError('Недостаточно средств на балансе эскроу. Пополните кошелёк.')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const details = isCompany
        ? await createChat({
            studentId: profile.companyId ?? '',
            studentName: profile.companyName || 'Компания',
            clientKind: 'company',
            trainerId: trainer.id,
            plan: `${employmentMeta.label} · ${position.trim() || trainer.title}`,
            price: escrowAmount,
            message: message.trim() || undefined,
            honestyConfirmed,
            policyAccepted,
            declaration: declaration.trim(),
          })
        : await createChat({
            studentId: profile.studentId,
            studentName: profile.studentName || 'Ученик',
            clientKind: 'student',
            trainerId: trainer.id,
            plan: `${selectedPlan.label}${friend ? ' · приведи друга' : ''}`,
            price: final.total,
            message: message.trim() || undefined,
          })
      onHired(details.chat.id)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Не удалось нанять тренера',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        className="market-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="trainer-modal-title"
      >
        <div className="guide-head">
          <div className="guide-heading">
            <div
              className="avatar avatar-sm"
              style={{
                background: `linear-gradient(135deg, ${trainer.color}, ${trainer.color2})`,
              }}
            >
              {getInitials(trainer.name)}
            </div>
            <div>
              <h2 id="trainer-modal-title">{trainer.name}</h2>
              <p>{trainer.title}</p>
            </div>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Закрыть"
          >
            <X size={18} />
          </button>
        </div>

        <div className="market-modal-body">
          <div className="trainer-profile-scroll">
            <div className="trainer-profile-top">
              <div
                className="avatar avatar-xl"
                style={{
                  background: `linear-gradient(135deg, ${trainer.color}, ${trainer.color2})`,
                }}
              >
                {getInitials(trainer.name)}
              </div>
              <div className="trainer-profile-info">
                <h3>
                  {trainer.name}
                  {trainer.verified && (
                    <BadgeCheck size={18} className="verified-icon" />
                  )}
                  {trainer.promoted && (
                    <span className="promo-badge">
                      <TrendingUp size={11} /> Продвигается
                    </span>
                  )}
                </h3>
                <p>{trainer.title}</p>
                <div className="trainer-rating-row">
                  {trainer.reviewsCount > 0 ? (
                    <>
                      <span className="rating-badge">
                        <Star size={14} />
                        {trainer.rating.toFixed(1)}
                      </span>
                      <span>· {trainer.reviewsCount} отзывов</span>
                    </>
                  ) : (
                    <span className="new-profile-badge">Новый профиль</span>
                  )}
                  <span className="dot-sep">·</span>
                  <span>
                    <Clock size={13} /> {trainer.experienceYears} лет опыта
                  </span>
                </div>
                <div className="trainer-city">
                  <MapPin size={14} />
                  {trainer.city || 'Онлайн'}
                </div>
              </div>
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

            <p className="trainer-bio">
              {trainer.bio || 'Тренер пока не добавил описание.'}
            </p>

            {trainer.tags.length > 0 && (
              <div className="trainer-tags">
                {trainer.tags.map((tag) => (
                  <span key={tag} className="tag-chip">
                    {tag}
                  </span>
                ))}
              </div>
            )}

            {trainer.portfolio.length > 0 && (
              <div className="trainer-portfolio">
                <h4>Портфолио</h4>
                {trainer.portfolio.map((item) => (
                  <div key={item.id} className="portfolio-card">
                    {item.image && (
                      <img
                        className="portfolio-image"
                        src={item.image}
                        alt={item.title}
                      />
                    )}
                    <div className="portfolio-head">
                      <strong>{item.title}</strong>
                      {item.result && (
                        <span className="portfolio-result">{item.result}</span>
                      )}
                    </div>
                    {item.description && <p>{item.description}</p>}
                  </div>
                ))}
              </div>
            )}

            <div className="trainer-reviews">
              <h4>Отзывы клиентов</h4>
              {trainer.reviews.length > 0 ? (
                trainer.reviews.map((review, index) => (
                  <div key={review.id ?? index} className="review-card">
                    <div className="review-head">
                      <strong>{review.author}</strong>
                      <span className="review-stars">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            size={12}
                            className={i < review.rating ? 'filled' : ''}
                          />
                        ))}
                      </span>
                    </div>
                    <p>{review.text}</p>
                  </div>
                ))
              ) : (
                <p className="studio-hint">
                  Пока нет отзывов — станьте первым клиентом и оставьте отзыв
                  после занятия.
                </p>
              )}

              <div className="review-form">
                <h4>Оставить отзыв</h4>
                {profile.mode === 'trainer' ? (
                  <p className="studio-hint">
                    Отзывы могут оставлять ученики и компании.
                  </p>
                ) : reviewThanks ? (
                  <p className="review-thanks">
                    <Check size={15} /> {reviewThanks}
                  </p>
                ) : (
                  <form onSubmit={(event) => void handleReviewSubmit(event)}>
                    <div className="review-stars-input">
                      {[1, 2, 3, 4, 5].map((value) => (
                        <button
                          key={value}
                          type="button"
                          className={`star-btn ${value <= reviewRating ? 'active' : ''}`}
                          onClick={() => setReviewRating(value)}
                          aria-label={`Оценка ${value}`}
                        >
                          <Star size={18} />
                        </button>
                      ))}
                    </div>
                    <textarea
                      value={reviewText}
                      onChange={(event) => setReviewText(event.target.value)}
                      placeholder="Расскажите о тренировках и результате..."
                      rows={3}
                      maxLength={1000}
                    />
                    <div className="review-penalty">
                      <AlertTriangle size={15} />
                      <div>
                        <b>Ответственность за ложный отзыв</b>
                        <p>
                          За ложные отзывы предусмотрен штраф{' '}
                          <b>500 000 ₽</b>. Оставить отзыв можно после найма
                          тренера.
                        </p>
                      </div>
                    </div>
                    <label className="friend-option honesty-check">
                      <input
                        type="checkbox"
                        checked={reviewConfirmed}
                        onChange={(event) =>
                          setReviewConfirmed(event.target.checked)
                        }
                      />
                      <span className="friend-box">
                        {reviewConfirmed && <Check size={12} />}
                      </span>
                      <span className="friend-text">
                        <b>Отзыв честный</b>
                        <small>
                          Подтверждаю, что отзыв основан на реальном опыте
                          тренировок.
                        </small>
                      </span>
                    </label>
                    {reviewError && (
                      <p className="hire-error">{reviewError}</p>
                    )}
                    <button
                      type="submit"
                      className="btn-primary review-submit"
                      disabled={reviewSubmitting}
                    >
                      <Star size={15} />
                      {reviewSubmitting ? 'Отправляем…' : 'Опубликовать отзыв'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>

          <aside className="hire-panel">
            {isTrainerMode ? (
              <div className="hire-notice">
                {isOwnTrainer ? (
                  <>
                    <TrendingUp size={22} />
                    <h4>Это ваша анкета</h4>
                    <p>
                      Добавьте портфолио, измените цену и включите продвижение в
                      кабинете тренера.
                    </p>
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => onOpenStudio?.(trainer)}
                    >
                      Открыть кабинет тренера
                    </button>
                  </>
                ) : (
                  <>
                    <Users size={22} />
                    <h4>Вы в профиле тренера</h4>
                    <p>
                      Чтобы нанять специалиста, переключитесь на роль ученика
                      или компании в профиле.
                    </p>
                  </>
                )}
              </div>
            ) : (
              <>
                <div className="hire-head">
                  <h4>{isCompany ? 'Нанять в штат' : 'Нанять тренера'}</h4>
                  <span className="hire-price">
                    {formatMoney(trainer.price)} <small>/ занятие</small>
                  </span>
                </div>

                {isCompany ? (
                  <>
                    <label className="hire-field">
                      <span>Должность</span>
                      <input
                        value={position}
                        onChange={(event) => setPosition(event.target.value)}
                        placeholder="Тренер по силовым тренировкам"
                        maxLength={80}
                      />
                    </label>

                    <div className="employment-options">
                      {EMPLOYMENT_OPTIONS.map((option) => {
                        const active = option.id === employment
                        return (
                          <button
                            key={option.id}
                            type="button"
                            className={`plan-option ${active ? 'active' : ''}`}
                            onClick={() => setEmployment(option.id)}
                          >
                            <span className="plan-radio">
                              {active && <Check size={12} />}
                            </span>
                            <span className="plan-text">
                              <b>{option.label}</b>
                              <small>{option.desc}</small>
                            </span>
                            <Briefcase size={15} className="plan-brief" />
                          </button>
                        )
                      })}
                    </div>

                    <label className="hire-field">
                      <span>
                        Сколько компания реально может заплатить, ₽ — чётко и
                        ясно (удерживается в эскроу)
                      </span>
                      <input
                        type="number"
                        min={1000}
                        step={1000}
                        value={amount}
                        onChange={(event) => setAmount(event.target.value)}
                        inputMode="numeric"
                      />
                    </label>

                    <label className="hire-field">
                      <span>Условия и сроки оплаты (чётко и ясно)</span>
                      <textarea
                        value={declaration}
                        onChange={(event) => setDeclaration(event.target.value)}
                        placeholder="Например: оплата 40 000 ₽ до 5 числа каждого месяца, официальный договор"
                        rows={2}
                        maxLength={300}
                      />
                    </label>

                    <div className="honesty-box">
                      <div className="honesty-box-head">
                        <AlertTriangle size={15} />
                        <b>Честная оплата труда</b>
                      </div>
                      <p>
                        Компания обязана указать сумму, которую реально может
                        заплатить. За сокрытие суммы или уклонение:{' '}
                        <b>бан компании</b>,{' '}
                        <b>штраф от 1 000 000 до 10 000 000 ₽</b> и{' '}
                        <b>
                          безотлагательное возмещение морального и физического
                          ущерба
                        </b>
                        .
                      </p>
                      <label className="friend-option honesty-check">
                        <input
                          type="checkbox"
                          checked={honestyConfirmed}
                          onChange={(event) =>
                            setHonestyConfirmed(event.target.checked)
                          }
                        />
                        <span className="friend-box">
                          {honestyConfirmed && <Check size={12} />}
                        </span>
                        <span className="friend-text">
                          <b>Подтверждаю реальную сумму</b>
                          <small>
                            Компания обязуется выплатить указанную сумму
                            полностью и сразу при найме.
                          </small>
                        </span>
                      </label>
                    </div>

                    <div className="legal-notice-box">
                      <div className="legal-notice-head">
                        <AlertTriangle size={15} />
                        <b>
                          Уведомление согласно ст. 5.2 Регламента платформы
                          «Денник»
                        </b>
                      </div>
                      <p>
                        Компания обязана выплатить указанные средства{' '}
                        <b>сразу</b>. Компания <b>не имеет права отказывать
                        или возражать</b> каким-либо иным образом. При отказе
                        или возражении штраф <b>удваивается 15 раз</b> — до{' '}
                        <b>150 000 000 ₽</b> — и взыскивается безотлагательно
                        вместе с возмещением морального и физического ущерба.
                      </p>
                      <label className="friend-option honesty-check">
                        <input
                          type="checkbox"
                          checked={policyAccepted}
                          onChange={(event) =>
                            setPolicyAccepted(event.target.checked)
                          }
                        />
                        <span className="friend-box">
                          {policyAccepted && <Check size={12} />}
                        </span>
                        <span className="friend-text">
                          <b>С уведомлением ознакомлен(а), согласен(на)</b>
                          <small>
                            Отказ и возражения компании не допускаются.
                          </small>
                        </span>
                      </label>
                    </div>

                    <div className="hire-summary">
                      <div>
                        <span>Сотрудник</span>
                        <b>{trainer.name}</b>
                      </div>
                      <div>
                        <span>Условия</span>
                        <b>{employmentMeta.label}</b>
                      </div>
                      <div className="total-line">
                        <span>В эскроу</span>
                        <b>{formatMoney(escrowAmount)}</b>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="plan-list">
                      {plans.map((plan) => {
                        const price = withFriendDiscount(plan, friend)
                        const active = plan.id === planId
                        return (
                          <button
                            key={plan.id}
                            type="button"
                            className={`plan-option ${active ? 'active' : ''}`}
                            onClick={() => setPlanId(plan.id)}
                          >
                            <span className="plan-radio">
                              {active && <Check size={12} />}
                            </span>
                            <span className="plan-text">
                              <b>{plan.title}</b>
                              <small>
                                {formatMoney(price.perSession)} / занятие
                                {price.discountPercent > 0 &&
                                  ` · −${price.discountPercent}%`}
                              </small>
                            </span>
                            <span className="plan-total">
                              {plan.discountPercent > 0 && (
                                <s>{formatMoney(plan.baseTotal)}</s>
                              )}
                              <b>{formatMoney(price.total)}</b>
                            </span>
                          </button>
                        )
                      })}
                    </div>

                    <label className="friend-option">
                      <input
                        type="checkbox"
                        checked={friend}
                        onChange={(event) => setFriend(event.target.checked)}
                      />
                      <span className="friend-box">
                        {friend && <Check size={12} />}
                      </span>
                      <span className="friend-text">
                        <b>
                          <UserPlus size={14} /> Приведи друга
                        </b>
                        <small>
                          дополнительная скидка {FRIEND_DISCOUNT_PERCENT}% на
                          любой пакет
                        </small>
                      </span>
                    </label>

                    <div className="hire-summary">
                      <div>
                        <span>Стоимость занятий</span>
                        <b>{formatMoney(selectedPlan.baseTotal)}</b>
                      </div>
                      {selectedPlan.discountPercent > 0 && (
                        <div className="discount-line">
                          <span>
                            Скидка пакета −{selectedPlan.discountPercent}%
                          </span>
                          <b>
                            −
                            {formatMoney(
                              selectedPlan.baseTotal - selectedPlan.total,
                            )}
                          </b>
                        </div>
                      )}
                      {friend && (
                        <div className="discount-line">
                          <span>
                            Скидка «Приведи друга» −{FRIEND_DISCOUNT_PERCENT}%
                          </span>
                          <b>
                            −{formatMoney(selectedPlan.total - final.total)}
                          </b>
                        </div>
                      )}
                      <div className="total-line">
                        <span>Итого</span>
                        <b>{formatMoney(final.total)}</b>
                      </div>
                      <small className="per-session-line">
                        {formatMoney(final.perSession)} за занятие ·{' '}
                        {selectedPlan.sessions}{' '}
                        {pluralize(
                          selectedPlan.sessions,
                          'занятие',
                          'занятия',
                          'занятий',
                        )}
                        {final.discountPercent > 0 &&
                          ` · выгода ${final.discountPercent}%`}
                      </small>
                    </div>
                  </>
                )}

                <div className="wallet-box">
                  <div className="wallet-info">
                    <span>
                      <Lock size={13} /> Кошелёк эскроу
                    </span>
                    <b>
                      {walletLoading
                        ? '…'
                        : wallet
                          ? formatMoney(wallet.balance)
                          : '—'}
                    </b>
                  </div>
                  {wallet && shortfall > 0 && (
                    <button
                      type="button"
                      className="wallet-topup-btn"
                      onClick={() => void handleTopUp(shortfall)}
                      disabled={toppingUp}
                    >
                      {toppingUp
                        ? 'Пополняем…'
                        : `Пополнить на ${formatMoney(shortfall)}`}
                    </button>
                  )}
                  {wallet && shortfall === 0 && escrowAmount > 0 && (
                    <span className="wallet-ok">
                      Средств достаточно для удержания
                    </span>
                  )}
                </div>

                <label className="hire-message">
                  <span>Первое сообщение</span>
                  <textarea
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    placeholder={
                      isCompany
                        ? 'Здравствуйте! Приглашаем вас в нашу команду…'
                        : 'Здравствуйте! Хочу начать тренировки с вами.'
                    }
                    rows={3}
                    maxLength={600}
                  />
                </label>

                {error && <p className="hire-error">{error}</p>}

                <button
                  type="button"
                  className="btn-primary hire-submit"
                  onClick={() => void handleHire()}
                  disabled={submitDisabled}
                >
                  <Check size={17} />
                  {submitting
                    ? 'Оформляем…'
                    : isCompany
                      ? 'Нанять сотрудника'
                      : 'Нанять и открыть чат'}
                </button>

                <p className="escrow-info-note">
                  <ShieldCheck size={14} />
                  Оплата удерживается в эскроу, пока работа не будет выполнена и
                  подтверждена. Запишите онлайн-тренировку в звонке как
                  подтверждение проведения занятия.
                </p>

                <div className="hire-contact-icons">
                  <span>
                    <Phone size={13} /> аудиозвонки
                  </span>
                  <span>
                    <Video size={13} /> видеозвонки с записью
                  </span>
                </div>
              </>
            )}
          </aside>
        </div>
      </div>
    </div>
  )
}
