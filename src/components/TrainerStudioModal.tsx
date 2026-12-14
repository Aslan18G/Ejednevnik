import { useEffect, useState } from 'react'
import {
  Check,
  Copy,
  ImagePlus,
  Link2,
  Megaphone,
  Pencil,
  Plus,
  Share2,
  Sparkles,
  TrendingUp,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import {
  createTrainer,
  fetchLoyalty,
  promoteTrainer,
  updateTrainer,
  uploadPortfolioImage,
  type Trainer,
  type TrainerLoyalty,
  type TrainerPortfolioItem,
} from '../api'
import { formatMoney } from '../utils/format'
import {
  TRAINER_SPECIALTIES,
  TRAINER_SPECIALTY_IDS,
} from '../data/trainerSpecialties'
import { getInitials } from '../utils/format'
import type { UserProfile } from '../utils/profile'

interface TrainerStudioModalProps {
  profile: UserProfile
  trainer: Trainer | null
  onClose: () => void
  onSaved: (trainer: Trainer, created: boolean) => void
  onPromoted: (trainer: Trainer) => void
}

const PALETTES: [string, string][] = [
  ['#7c6cff', '#39d4c4'],
  ['#ff7eb6', '#ffb36b'],
  ['#4cc9f0', '#7c6cff'],
  ['#39d4c4', '#6cb6ff'],
  ['#f5b942', '#ff7eb6'],
  ['#b07cff', '#6cb6ff'],
  ['#ff9f43', '#ff6b6b'],
  ['#8bd450', '#39d4c4'],
]

const PROMO_PLANS = [
  {
    id: 'boost',
    label: 'Быстрый старт',
    description: 'Карточка выше в каталоге на 7 дней',
    price: '990 ₽',
  },
  {
    id: 'top',
    label: 'Топ каталога',
    description: 'Верхние позиции и бейдж «Продвигается»',
    price: '1 990 ₽',
  },
  {
    id: 'premium',
    label: 'Премиум',
    description: 'Максимальный приоритет и выделение карточки',
    price: '2 990 ₽',
  },
]

type StudioTab = 'profile' | 'portfolio' | 'promotion'

export function TrainerStudioModal({
  profile,
  trainer,
  onClose,
  onSaved,
  onPromoted,
}: TrainerStudioModalProps) {
  const [currentTrainer, setCurrentTrainer] = useState<Trainer | null>(trainer)
  const [tab, setTab] = useState<StudioTab>('profile')

  const [name, setName] = useState(
    trainer?.name ??
      (profile.mode === 'trainer'
        ? profile.trainerName ?? ''
        : profile.mode === 'student' && profile.studentName !== 'Ученик'
          ? profile.studentName
          : ''),
  )
  const [title, setTitle] = useState(trainer?.title ?? '')
  const [city, setCity] = useState(trainer?.city ?? 'Онлайн')
  const [price, setPrice] = useState(String(trainer?.price ?? 2500))
  const [experience, setExperience] = useState(
    String(trainer?.experienceYears ?? 1),
  )
  const [bio, setBio] = useState(trainer?.bio ?? '')
  const [tagsInput, setTagsInput] = useState((trainer?.tags ?? []).join(', '))
  const [specialties, setSpecialties] = useState<string[]>(
    trainer?.specialties?.length ? trainer.specialties : ['strength'],
  )
  const [color1, setColor1] = useState(trainer?.color ?? '#7c6cff')
  const [color2, setColor2] = useState(trainer?.color2 ?? '#39d4c4')
  const [portfolio, setPortfolio] = useState<TrainerPortfolioItem[]>(() =>
    (trainer?.portfolio ?? []).map((item) => ({ ...item })),
  )

  const [saving, setSaving] = useState(false)
  const [promoting, setPromoting] = useState(false)
  const [uploadingImageId, setUploadingImageId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const [loyalty, setLoyalty] = useState<TrainerLoyalty | null>(null)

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
    if (!currentTrainer?.id) {
      setLoyalty(null)
      return
    }
    let cancelled = false
    fetchLoyalty(currentTrainer.id)
      .then((data) => {
        if (!cancelled) setLoyalty(data)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [currentTrainer?.id])

  const toggleSpecialty = (id: string) => {
    setSpecialties((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  const addPortfolioItem = () => {
    setPortfolio((prev) => [
      ...prev,
      { id: crypto.randomUUID(), title: '', description: '', result: '' },
    ])
  }

  const updatePortfolioItem = (
    id: string,
    patch: Partial<TrainerPortfolioItem>,
  ) => {
    setPortfolio((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    )
  }

  const removePortfolioItem = (id: string) => {
    setPortfolio((prev) => prev.filter((item) => item.id !== id))
  }

  const handlePortfolioImage = async (id: string, file: File | undefined) => {
    if (!file) return
    setUploadingImageId(id)
    setError(null)
    try {
      const result = await uploadPortfolioImage(file)
      updatePortfolioItem(id, { image: result.url })
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Не удалось загрузить фото кейса',
      )
    } finally {
      setUploadingImageId(null)
    }
  }

  const handleSave = async () => {
    if (saving) return
    if (!name.trim()) {
      setTab('profile')
      setError('Укажите имя тренера')
      return
    }
    if (!title.trim()) {
      setTab('profile')
      setError('Укажите специализацию или должность')
      return
    }
    if (specialties.length === 0) {
      setTab('profile')
      setError('Выберите хотя бы одно направление')
      return
    }
    const priceValue = Number(price)
    if (!Number.isFinite(priceValue) || priceValue < 300 || priceValue > 100000) {
      setTab('profile')
      setError('Цена за занятие должна быть от 300 до 100 000 ₽')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const ownerId =
        profile.mode === 'student'
          ? `student:${profile.studentId}`
          : profile.mode === 'company' && profile.companyId
            ? `company:${profile.companyId}`
            : currentTrainer?.ownerId ?? ''
      const input = {
        name: name.trim(),
        title: title.trim(),
        specialties,
        city: city.trim() || 'Онлайн',
        price: Math.round(priceValue),
        experienceYears: Math.max(
          0,
          Math.min(60, Math.round(Number(experience) || 0)),
        ),
        bio: bio.trim(),
        tags: tagsInput
          .split(',')
          .map((tag) => tag.trim())
          .filter(Boolean)
          .slice(0, 10),
        color: color1,
        color2,
        portfolio: portfolio
          .map((item) => ({
            ...item,
            title: item.title.trim(),
            description: item.description.trim(),
            result: item.result.trim(),
          }))
          .filter((item) => item.title),
        ownerId,
      }
      const saved = currentTrainer
        ? await updateTrainer(currentTrainer.id, input)
        : await createTrainer(input)
      setCurrentTrainer(saved)
      onSaved(saved, !currentTrainer)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Не удалось сохранить анкету',
      )
    } finally {
      setSaving(false)
    }
  }

  const handlePromote = async (plan: string) => {
    if (!currentTrainer || promoting) return
    setPromoting(true)
    setError(null)
    try {
      const updated = await promoteTrainer(currentTrainer.id, plan)
      setCurrentTrainer(updated)
      onPromoted(updated)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Не удалось изменить продвижение',
      )
    } finally {
      setPromoting(false)
    }
  }

  const copyText = async (text: string, key: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text)
      } else {
        const area = document.createElement('textarea')
        area.value = text
        document.body.appendChild(area)
        area.select()
        document.execCommand('copy')
        area.remove()
      }
      setCopied(key)
      window.setTimeout(() => setCopied((prev) => (prev === key ? null : prev)), 2000)
    } catch {
      setError('Не удалось скопировать ссылку')
    }
  }

  const shareApp = async (url: string) => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Денник — ежедневник и онлайн-тренировки',
          text: 'Планируй тренировки, находи тренера и занимайся онлайн',
          url,
        })
        return
      } catch {
        // fall back to copy
      }
    }
    await copyText(url, 'app')
  }

  const profileLink = currentTrainer
    ? `${window.location.origin}/?trainer=${currentTrainer.id}`
    : ''
  const appLink = currentTrainer
    ? `${window.location.origin}/?ref=${currentTrainer.id}`
    : ''

  const displayName = name.trim() || 'Новый тренер'

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        className="studio-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="studio-modal-title"
      >
        <div className="guide-head">
          <div className="guide-heading">
            <div
              className="avatar avatar-sm"
              style={{
                background: `linear-gradient(135deg, ${color1}, ${color2})`,
              }}
            >
              {getInitials(displayName)}
            </div>
            <div>
              <h2 id="studio-modal-title">
                {currentTrainer ? 'Кабинет тренера' : 'Стать тренером'}
              </h2>
              <p>
                {currentTrainer
                  ? 'Анкета, портфолио, цены и продвижение'
                  : 'Создайте анкету, портфолио и назначьте цену'}
              </p>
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

        <div className="studio-tabs" role="tablist" aria-label="Разделы кабинета">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'profile'}
            className={`studio-tab ${tab === 'profile' ? 'active' : ''}`}
            onClick={() => setTab('profile')}
          >
            <Pencil size={15} /> Профиль и цены
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'portfolio'}
            className={`studio-tab ${tab === 'portfolio' ? 'active' : ''}`}
            onClick={() => setTab('portfolio')}
          >
            <Link2 size={15} /> Портфолио
            {portfolio.filter((item) => item.title.trim()).length > 0 && (
              <span className="section-count">
                {portfolio.filter((item) => item.title.trim()).length}
              </span>
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'promotion'}
            className={`studio-tab ${tab === 'promotion' ? 'active' : ''}`}
            onClick={() => setTab('promotion')}
          >
            <Megaphone size={15} /> Продвижение
          </button>
        </div>

        <div className="studio-body">
          {error && <p className="hire-error studio-error">{error}</p>}

          {tab === 'profile' && (
            <div className="studio-section">
              <div className="studio-grid">
                <label className="hire-field">
                  <span>Имя и фамилия</span>
                  <input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Например, Иван Петров"
                    maxLength={80}
                  />
                </label>
                <label className="hire-field">
                  <span>Специализация / должность</span>
                  <input
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="Тренер по силовым тренировкам"
                    maxLength={100}
                  />
                </label>
                <label className="hire-field">
                  <span>Город / формат</span>
                  <input
                    value={city}
                    onChange={(event) => setCity(event.target.value)}
                    placeholder="Москва · онлайн"
                    maxLength={80}
                  />
                </label>
                <label className="hire-field">
                  <span>Цена за одно занятие, ₽</span>
                  <input
                    type="number"
                    min={300}
                    max={100000}
                    step={100}
                    value={price}
                    onChange={(event) => setPrice(event.target.value)}
                    inputMode="numeric"
                  />
                </label>
                <label className="hire-field">
                  <span>Опыт, лет</span>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={experience}
                    onChange={(event) => setExperience(event.target.value)}
                    inputMode="numeric"
                  />
                </label>
                <label className="hire-field">
                  <span>Теги через запятую</span>
                  <input
                    value={tagsInput}
                    onChange={(event) => setTagsInput(event.target.value)}
                    placeholder="Техника, Для новичков, Онлайн"
                    maxLength={240}
                  />
                </label>
              </div>

              <div className="studio-block">
                <span className="studio-label">Направления</span>
                <div className="specialty-chips">
                  {TRAINER_SPECIALTY_IDS.map((id) => {
                    const meta = TRAINER_SPECIALTIES[id]
                    const active = specialties.includes(id)
                    return (
                      <button
                        key={id}
                        type="button"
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
                        onClick={() => toggleSpecialty(id)}
                      >
                        <i
                          className="dot"
                          style={{ background: meta.color }}
                        />
                        {meta.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="studio-block">
                <span className="studio-label">Цвет карточки</span>
                <div className="palette-list">
                  {PALETTES.map(([first, second]) => {
                    const active = color1 === first && color2 === second
                    return (
                      <button
                        key={`${first}-${second}`}
                        type="button"
                        className={`palette-swatch ${active ? 'active' : ''}`}
                        style={{
                          background: `linear-gradient(135deg, ${first}, ${second})`,
                        }}
                        onClick={() => {
                          setColor1(first)
                          setColor2(second)
                        }}
                        aria-label={`Палитра ${first} — ${second}`}
                      >
                        {active && <Check size={14} />}
                      </button>
                    )
                  })}
                </div>
              </div>

              <label className="hire-field">
                <span>О себе</span>
                <textarea
                  value={bio}
                  onChange={(event) => setBio(event.target.value)}
                  placeholder="Расскажите о подходе, опыте и с какими задачами помогаете."
                  rows={4}
                  maxLength={1200}
                />
              </label>

              <p className="escrow-info-note">
                <TrendingUp size={14} />
                Цена автоматически используется для расчёта пакетов со скидками
                5% / 10% и скидки «Приведи друга».
              </p>
            </div>
          )}

          {tab === 'portfolio' && (
            <div className="studio-section">
              <p className="studio-hint">
                Добавьте кейсы, результаты учеников, сертификаты или ссылки на
                достижения. Портфолио показывается в вашей карточке и профиле.
              </p>
              {portfolio.length === 0 && (
                <div className="portfolio-empty">
                  <Link2 size={22} />
                  <p>Портфолио пока пустое. Добавьте первый кейс.</p>
                </div>
              )}
              <div className="portfolio-editor-list">
                {portfolio.map((item, index) => (
                  <div key={item.id} className="portfolio-editor">
                    <div className="portfolio-editor-head">
                      <strong>Кейс {index + 1}</strong>
                      <button
                        type="button"
                        className="icon-btn small danger"
                        onClick={() => removePortfolioItem(item.id)}
                        aria-label="Удалить кейс"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <div className="portfolio-image-row">
                      {item.image ? (
                        <div className="portfolio-image-preview">
                          <img src={item.image} alt={item.title || 'Кейс'} />
                          <button
                            type="button"
                            className="icon-btn small danger"
                            onClick={() =>
                              updatePortfolioItem(item.id, { image: '' })
                            }
                            aria-label="Удалить фото кейса"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ) : (
                        <div className="portfolio-image-empty">
                          <ImagePlus size={18} />
                          <span>Фото кейса</span>
                        </div>
                      )}
                      <label className="add-outline-btn portfolio-upload-btn">
                        <Upload size={14} />
                        {uploadingImageId === item.id
                          ? 'Загружаем…'
                          : item.image
                            ? 'Заменить фото'
                            : 'Загрузить фото'}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          hidden
                          disabled={uploadingImageId === item.id}
                          onChange={(event) => {
                            const file = event.target.files?.[0]
                            void handlePortfolioImage(item.id, file)
                            event.target.value = ''
                          }}
                        />
                      </label>
                    </div>
                    <div className="studio-grid two">
                      <label className="hire-field">
                        <span>Название</span>
                        <input
                          value={item.title}
                          onChange={(event) =>
                            updatePortfolioItem(item.id, {
                              title: event.target.value,
                            })
                          }
                          placeholder="Подготовка к первому забегу"
                          maxLength={100}
                        />
                      </label>
                      <label className="hire-field">
                        <span>Результат</span>
                        <input
                          value={item.result}
                          onChange={(event) =>
                            updatePortfolioItem(item.id, {
                              result: event.target.value,
                            })
                          }
                          placeholder="10 км за 55 минут"
                          maxLength={160}
                        />
                      </label>
                    </div>
                    <label className="hire-field">
                      <span>Описание</span>
                      <textarea
                        value={item.description}
                        onChange={(event) =>
                          updatePortfolioItem(item.id, {
                            description: event.target.value,
                          })
                        }
                        placeholder="Что делали, за какой срок и почему это сработало."
                        rows={2}
                        maxLength={600}
                      />
                    </label>
                  </div>
                ))}
              </div>
              <button
                type="button"
                className="add-outline-btn"
                onClick={addPortfolioItem}
              >
                <Plus size={15} />
                Добавить кейс в портфолио
              </button>
            </div>
          )}

          {tab === 'promotion' && (
            <div className="studio-section">
              {!currentTrainer ? (
                <div className="portfolio-empty">
                  <Megaphone size={22} />
                  <p>
                    Сначала сохраните анкету тренера — после этого станут
                    доступны продвижение и ссылки для приглашения учеников.
                  </p>
                </div>
              ) : (
                <>
                  <div className="studio-block">
                    <span className="studio-label">
                      Продвижение в каталоге
                    </span>
                    <div className="promo-plan-list">
                      {PROMO_PLANS.map((plan) => {
                        const active =
                          currentTrainer.promoted &&
                          currentTrainer.promotionPlan === plan.id
                        return (
                          <div
                            key={plan.id}
                            className={`promo-plan ${active ? 'active' : ''}`}
                          >
                            <div className="promo-plan-text">
                              <b>
                                {plan.label}
                                <span className="promo-plan-price">
                                  {plan.price}
                                </span>
                              </b>
                              <small>{plan.description}</small>
                            </div>
                            <button
                              type="button"
                              className={
                                active ? 'add-outline-btn' : 'btn-primary promo-btn'
                              }
                              onClick={() =>
                                void handlePromote(active ? '' : plan.id)
                              }
                              disabled={promoting}
                            >
                              {active ? (
                                <>
                                  <Check size={14} /> Активно · остановить
                                </>
                              ) : (
                                'Подключить'
                              )}
                            </button>
                          </div>
                        )
                      })}
                    </div>
                    {currentTrainer.promoted && (
                      <button
                        type="button"
                        className="text-btn studio-stop-promo"
                        onClick={() => void handlePromote('')}
                        disabled={promoting}
                      >
                        Остановить продвижение
                      </button>
                    )}
                    <p className="studio-hint">
                      Демо-режим: продвижение поднимает карточку выше в
                      каталоге и добавляет бейдж «Продвигается».
                    </p>
                  </div>

                  {loyalty && (
                    <div
                      className={`loyalty-card studio-loyalty ${loyalty.active ? 'active' : ''}`}
                    >
                      <span className="loyalty-icon">
                        <Sparkles size={18} />
                      </span>
                      <div className="loyalty-text">
                        <b>
                          {loyalty.active
                            ? `Лояльность активна: «Премиум», скидка ${loyalty.discountPercent}% и бонусы ${formatMoney(loyalty.bonusBalance)}`
                            : 'Повышенная оплата труда = максимум бонусов'}
                        </b>
                        <p>
                          {loyalty.active
                            ? `Компания платит выше тарифа: максимальное продвижение «Премиум» включено, скидка ${loyalty.discountPercent}% действует каждый месяц, раз в год — бонус ×2. Бонусами можно купить товар полностью бесплатно за счёт компании (например, пару гантелей).`
                            : `Если компания платит выше вашего тарифа (свыше ${formatMoney(loyalty.threshold)}), автоматически включается максимальное продвижение «Премиум», ежемесячная скидка 1,2–5% и начисляются бонусы для бесплатных покупок за счёт компании.`}
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="studio-block">
                    <span className="studio-label">Поделиться профилем</span>
                    <div className="share-row">
                      <input
                        readOnly
                        value={profileLink}
                        onFocus={(event) => event.target.select()}
                        aria-label="Ссылка на профиль"
                      />
                      <button
                        type="button"
                        className="add-outline-btn"
                        onClick={() => void copyText(profileLink, 'profile')}
                      >
                        {copied === 'profile' ? (
                          <>
                            <Check size={14} /> Скопировано
                          </>
                        ) : (
                          <>
                            <Copy size={14} /> Скопировать
                          </>
                        )}
                      </button>
                    </div>
                    <p className="studio-hint">
                      Ссылка открывает приложение сразу на вашей анкете — удобно
                      отправлять ученикам в мессенджерах.
                    </p>
                  </div>

                  <div className="studio-block">
                    <span className="studio-label">
                      Продвигать приложение
                    </span>
                    <div className="share-row">
                      <input
                        readOnly
                        value={appLink}
                        onFocus={(event) => event.target.select()}
                        aria-label="Ссылка на приложение"
                      />
                      <button
                        type="button"
                        className="add-outline-btn"
                        onClick={() => void copyText(appLink, 'app')}
                      >
                        {copied === 'app' ? (
                          <>
                            <Check size={14} /> Скопировано
                          </>
                        ) : (
                          <>
                            <Copy size={14} /> Скопировать
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        className="btn-primary promo-share-btn"
                        onClick={() => void shareApp(appLink)}
                      >
                        <Share2 size={15} /> Поделиться
                      </button>
                    </div>
                    <p className="studio-hint">
                      Приглашайте друзей и учеников в «Денник» — планировщик
                      тренировок, каталог тренеров, чат и онлайн-занятия с
                      записью.
                    </p>
                  </div>

                  <div className="studio-block promo-tips-block">
                    <span className="studio-label">
                      Как привлечь клиентов без сложностей
                    </span>
                    <div className="promo-checklist">
                      {[
                        {
                          label: 'Заполнена анкета и описание',
                          done:
                            Boolean(name.trim() && title.trim()) &&
                            bio.trim().length > 20 &&
                            specialties.length > 0,
                        },
                        {
                          label: 'Есть кейс с фото в портфолио',
                          done: portfolio.some(
                            (item) => item.title.trim() && Boolean(item.image),
                          ),
                        },
                        {
                          label: 'Включено продвижение в каталоге',
                          done: Boolean(currentTrainer.promoted),
                        },
                        {
                          label: 'Ссылка на профиль скопирована',
                          done: copied === 'profile',
                        },
                      ].map((item) => (
                        <span
                          key={item.label}
                          className={`promo-check ${item.done ? 'done' : ''}`}
                        >
                          <Check size={13} />
                          {item.label}
                        </span>
                      ))}
                    </div>
                    <ul className="promo-tips-list">
                      <li>
                        Поделитесь ссылкой на профиль в соцсетях и мессенджерах —
                        ученик сразу откроет вашу анкету.
                      </li>
                      <li>
                        Попросите первых клиентов оставить отзыв после
                        тренировки: рейтинг и отзывы повышают доверие.
                      </li>
                      <li>
                        Проведите короткую бесплатную диагностику или первую
                        тренировку со скидкой.
                      </li>
                      <li>
                        Добавьте 2–3 кейса с результатами и фото в портфолио.
                      </li>
                      <li>
                        Включите продвижение в каталоге и сравните количество
                        обращений за неделю.
                      </li>
                      <li>
                        Записывайте онлайн-тренировки — запись в чате служит
                        подтверждением результата.
                      </li>
                      <li>
                        Приглашайте друзей по ссылке приложения: новые ученики
                        увидят вас в каталоге.
                      </li>
                    </ul>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        <div className="studio-foot">
          {tab !== 'promotion' ? (
            <>
              <button type="button" className="btn-ghost" onClick={onClose}>
                Отмена
              </button>
              <button
                type="button"
                className="btn-primary studio-save"
                onClick={() => void handleSave()}
                disabled={saving}
              >
                <Check size={17} />
                {saving
                  ? 'Сохраняем…'
                  : currentTrainer
                    ? 'Сохранить изменения'
                    : 'Создать анкету тренера'}
              </button>
            </>
          ) : (
            <button type="button" className="btn-ghost" onClick={onClose}>
              Закрыть
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
