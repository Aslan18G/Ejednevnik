import { useEffect, useState, type FormEvent } from 'react'
import {
  Building2,
  Check,
  CreditCard,
  Dumbbell,
  LogIn,
  LogOut,
  Pencil,
  UserPlus,
  UserRound,
  Wallet,
  X,
} from 'lucide-react'
import type { AuthUser, Trainer } from '../api'
import { formatMoney } from '../utils/format'
import {
  profileColors,
  profileDisplayName,
  type ProfileMode,
  type UserProfile,
} from '../utils/profile'
import { getInitials } from '../utils/format'

interface ProfileModalProps {
  profile: UserProfile
  trainers: Trainer[]
  onSave: (profile: UserProfile) => void
  onClose: () => void
  onOpenTrainerStudio: (trainer: Trainer | null) => void
  walletBalance: number | null
  walletBonus: number | null
  walletLoading: boolean
  onOpenWallet: () => void
  authUser: AuthUser | null
  onLogin: (email: string, password: string) => Promise<void>
  onRegister: (input: {
    name: string
    email: string
    password: string
    role: 'student' | 'trainer' | 'company'
    companyName?: string
  }) => Promise<void>
  onLogout: () => Promise<void>
}

export function ProfileModal({
  profile,
  trainers,
  onSave,
  onClose,
  onOpenTrainerStudio,
  walletBalance,
  walletBonus,
  walletLoading,
  onOpenWallet,
  authUser,
  onLogin,
  onRegister,
  onLogout,
}: ProfileModalProps) {
  const [authMode, setAuthMode] = useState<'login' | 'register' | null>(null)
  const [authName, setAuthName] = useState('')
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authRole, setAuthRole] = useState<'student' | 'trainer' | 'company'>(
    'student',
  )
  const [authCompanyName, setAuthCompanyName] = useState('')
  const [authError, setAuthError] = useState<string | null>(null)
  const [authBusy, setAuthBusy] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)

  useEffect(() => {
    if (authUser) {
      setAuthMode(null)
      setAuthError(null)
      setAuthPassword('')
    }
  }, [authUser])
  const [mode, setMode] = useState<ProfileMode>(profile.mode)
  const [studentName, setStudentName] = useState(profile.studentName)
  const [companyName, setCompanyName] = useState(
    profile.companyName ?? 'Моя компания',
  )
  const [trainerId, setTrainerId] = useState(
    profile.trainerId ?? trainers[0]?.id ?? '',
  )

  useEffect(() => {
    if (mode === 'trainer' && !trainerId && trainers[0]) {
      setTrainerId(trainers[0].id)
    }
  }, [mode, trainerId, trainers])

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

  const selectedTrainer = trainers.find((trainer) => trainer.id === trainerId)
  const previewProfile: UserProfile =
    mode === 'trainer' && selectedTrainer
      ? {
          ...profile,
          mode: 'trainer',
          studentName: studentName.trim() || 'Ученик',
          trainerId: selectedTrainer.id,
          trainerName: selectedTrainer.name,
          trainerColor: selectedTrainer.color,
          trainerColor2: selectedTrainer.color2,
        }
      : mode === 'company'
        ? {
            ...profile,
            mode: 'company',
            studentName: studentName.trim() || 'Ученик',
            companyId: profile.companyId ?? crypto.randomUUID(),
            companyName: companyName.trim() || 'Компания',
          }
        : {
            ...profile,
            mode: 'student',
            studentName: studentName.trim() || 'Ученик',
          }
  const [color1, color2] = profileColors(previewProfile)
  const displayName = profileDisplayName(previewProfile)

  const handleAuthSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (authBusy) return
    setAuthBusy(true)
    setAuthError(null)
    try {
      if (authMode === 'register') {
        if (!authName.trim()) throw new Error('Укажите имя')
        if (authPassword.length < 6) {
          throw new Error('Пароль должен быть не короче 6 символов')
        }
        await onRegister({
          name: authName.trim(),
          email: authEmail.trim(),
          password: authPassword,
          role: authRole,
          companyName:
            authRole === 'company'
              ? authCompanyName.trim() || authName.trim()
              : undefined,
        })
      } else {
        await onLogin(authEmail.trim(), authPassword)
      }
    } catch (error) {
      setAuthError(
        error instanceof Error ? error.message : 'Не удалось выполнить вход',
      )
    } finally {
      setAuthBusy(false)
    }
  }

  const handleLogoutClick = async () => {
    if (loggingOut) return
    setLoggingOut(true)
    try {
      await onLogout()
    } finally {
      setLoggingOut(false)
    }
  }

  const handleSave = () => {
    if (mode === 'trainer') {
      if (!selectedTrainer) return
      onSave({
        ...profile,
        mode: 'trainer',
        studentName: studentName.trim() || 'Ученик',
        trainerId: selectedTrainer.id,
        trainerName: selectedTrainer.name,
        trainerColor: selectedTrainer.color,
        trainerColor2: selectedTrainer.color2,
      })
    } else if (mode === 'company') {
      onSave({
        ...profile,
        mode: 'company',
        studentName: studentName.trim() || 'Ученик',
        companyId: profile.companyId ?? crypto.randomUUID(),
        companyName: companyName.trim() || 'Компания',
      })
    } else {
      onSave({
        ...profile,
        mode: 'student',
        studentName: studentName.trim() || 'Ученик',
      })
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
        className="profile-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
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
              <h2 id="profile-modal-title">Профиль</h2>
              <p>Выберите роль для чатов и звонков</p>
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

        <div className="profile-modal-body">
          <div className="account-card">
            <div className="account-head">
              <span className="account-icon">
                <UserRound size={16} />
              </span>
              <div className="account-head-text">
                <b>Личный кабинет</b>
                <small>
                  {authUser
                    ? `Вы вошли как ${authUser.email}`
                    : 'Создайте аккаунт, чтобы сохранять профиль, баланс, чаты и заказы'}
                </small>
              </div>
              {authUser && (
                <button
                  type="button"
                  className="text-btn account-logout"
                  onClick={() => void handleLogoutClick()}
                  disabled={loggingOut}
                >
                  <LogOut size={14} />
                  Выйти
                </button>
              )}
            </div>

            {authUser ? (
              <div className="account-user">
                <span>{authUser.name}</span>
                <span>{authUser.email}</span>
              </div>
            ) : authMode === null ? (
              <div className="account-actions">
                <button
                  type="button"
                  className="btn-primary account-btn"
                  onClick={() => {
                    setAuthMode('login')
                    setAuthError(null)
                  }}
                >
                  <LogIn size={16} />
                  Войти
                </button>
                <button
                  type="button"
                  className="add-outline-btn account-btn"
                  onClick={() => {
                    setAuthMode('register')
                    setAuthError(null)
                  }}
                >
                  <UserPlus size={15} />
                  Создать аккаунт
                </button>
              </div>
            ) : (
              <form className="auth-form" onSubmit={(e) => void handleAuthSubmit(e)}>
                {authMode === 'register' && (
                  <>
                    <label className="profile-field">
                      <span>Имя</span>
                      <input
                        value={authName}
                        onChange={(event) => setAuthName(event.target.value)}
                        placeholder="Как вас зовут"
                        maxLength={80}
                        required
                      />
                    </label>
                    <label className="profile-field">
                      <span>Роль в личном кабинете</span>
                      <select
                        value={authRole}
                        onChange={(event) =>
                          setAuthRole(
                            event.target.value as
                              | 'student'
                              | 'trainer'
                              | 'company',
                          )
                        }
                      >
                        <option value="student">Ученик</option>
                        <option value="trainer">Тренер</option>
                        <option value="company">Компания</option>
                      </select>
                    </label>
                    {authRole === 'company' && (
                      <label className="profile-field">
                        <span>Название компании</span>
                        <input
                          value={authCompanyName}
                          onChange={(event) =>
                            setAuthCompanyName(event.target.value)
                          }
                          placeholder="Например, FitLab"
                          maxLength={80}
                        />
                      </label>
                    )}
                  </>
                )}
                <label className="profile-field">
                  <span>Email</span>
                  <input
                    type="email"
                    value={authEmail}
                    onChange={(event) => setAuthEmail(event.target.value)}
                    placeholder="name@example.com"
                    required
                  />
                </label>
                <label className="profile-field">
                  <span>Пароль</span>
                  <input
                    type="password"
                    value={authPassword}
                    onChange={(event) => setAuthPassword(event.target.value)}
                    placeholder="Минимум 6 символов"
                    required
                  />
                </label>
                {authError && <p className="hire-error">{authError}</p>}
                <div className="auth-form-actions">
                  <button
                    type="button"
                    className="text-btn"
                    onClick={() => {
                      setAuthMode(null)
                      setAuthError(null)
                    }}
                  >
                    Назад
                  </button>
                  <button
                    type="submit"
                    className="btn-primary account-btn"
                    disabled={authBusy}
                  >
                    {authBusy
                      ? 'Подождите…'
                      : authMode === 'login'
                        ? 'Войти'
                        : 'Создать кабинет'}
                  </button>
                </div>
                {authMode === 'register' && (
                  <p className="profile-wallet-note">
                    После регистрации откроется личный кабинет: профиль, баланс,
                    заказы, чаты, а для тренеров — портфолио, отзывы и
                    продвижение.
                  </p>
                )}
              </form>
            )}
          </div>

          <div className="role-switch" role="tablist" aria-label="Роль">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'student'}
              className={`role-option ${mode === 'student' ? 'active' : ''}`}
              onClick={() => setMode('student')}
            >
              <UserRound size={18} />
              <span>
                <b>Я ученик</b>
                <small>Ищу тренера и общаюсь</small>
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'trainer'}
              className={`role-option ${mode === 'trainer' ? 'active' : ''}`}
              onClick={() => setMode('trainer')}
            >
              <Dumbbell size={18} />
              <span>
                <b>Я тренер</b>
                <small>Веду анкету, портфолио и продвижение</small>
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'company'}
              className={`role-option ${mode === 'company' ? 'active' : ''}`}
              onClick={() => setMode('company')}
            >
              <Building2 size={18} />
              <span>
                <b>Компания</b>
                <small>Нанимаю тренеров в штат</small>
              </span>
            </button>
          </div>

          {mode !== 'company' && (
            <label className="profile-field">
              <span>Имя ученика</span>
              <input
                value={studentName}
                onChange={(event) => setStudentName(event.target.value)}
                placeholder="Как к вам обращаться"
                maxLength={80}
              />
            </label>
          )}

          {mode === 'company' && (
            <label className="profile-field">
              <span>Название компании</span>
              <input
                value={companyName}
                onChange={(event) => setCompanyName(event.target.value)}
                placeholder="Например, FitLab"
                maxLength={80}
              />
            </label>
          )}

          {mode === 'trainer' && (
            <div className="profile-field">
              <span>Профиль тренера</span>
              {trainers.length > 0 ? (
                <span className="select-wrap profile-select">
                  <select
                    value={trainerId}
                    onChange={(event) => setTrainerId(event.target.value)}
                  >
                    {trainers.map((trainer) => (
                      <option key={trainer.id} value={trainer.id}>
                        {trainer.name} — {trainer.title}
                      </option>
                    ))}
                  </select>
                </span>
              ) : (
                <p className="profile-loading">Загружаем список тренеров…</p>
              )}

              <div className="profile-trainer-actions">
                <button
                  type="button"
                  className="add-outline-btn"
                  onClick={() => onOpenTrainerStudio(null)}
                >
                  <Pencil size={14} />
                  Стать тренером — создать свою анкету
                </button>
                {selectedTrainer &&
                  profile.trainerId === selectedTrainer.id && (
                    <button
                      type="button"
                      className="add-outline-btn"
                      onClick={() => onOpenTrainerStudio(selectedTrainer)}
                    >
                      <Pencil size={14} />
                      Редактировать мою анкету
                    </button>
                  )}
              </div>
            </div>
          )}

          <div className="profile-wallet-card">
            <div className="profile-wallet-info">
              <span>
                <Wallet size={14} />
                {profile.mode === 'trainer'
                  ? 'Заработано (баланс тренера)'
                  : 'Баланс кошелька'}
              </span>
              <b>
                {walletLoading ? '…' : formatMoney(walletBalance ?? 0)}
              </b>
            </div>
            {profile.mode !== 'trainer' ? (
              <div className="profile-wallet-actions">
                <button
                  type="button"
                  className="btn-primary profile-wallet-topup"
                  onClick={onOpenWallet}
                >
                  <CreditCard size={15} />
                  Пополнить с карты
                </button>
              </div>
            ) : (
              <p className="profile-wallet-note">
                Оплата учеников и компаний поступает на баланс после
                подтверждения выполненных работ.
              </p>
            )}
            {profile.mode !== 'trainer' && (
              <p className="profile-wallet-note">
                Средства используются для найма тренеров, оплаты сотрудников и
                покупок в магазине.
              </p>
            )}
            {profile.mode === 'trainer' && (
              <p className="profile-wallet-note">
                Бонусные баллы: <b>{formatMoney(walletBonus ?? 0)}</b> — ими
                можно оплатить товар в магазине полностью бесплатно за счёт
                компании.
              </p>
            )}
          </div>

          <p className="profile-hint">
            Профиль хранится в этом браузере. Чтобы проверить чат и звонки,
            откройте приложение во втором браузере или окне и выберите другую
            роль.
          </p>

          <button
            type="button"
            className="btn-primary profile-save"
            onClick={handleSave}
            disabled={mode === 'trainer' && !selectedTrainer}
          >
            <Check size={17} />
            Сохранить профиль
          </button>
        </div>
      </div>
    </div>
  )
}
