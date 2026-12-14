import { useEffect, useState, type CSSProperties } from 'react'
import {
  Check,
  Dumbbell,
  Send,
  Share2,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react'
import { fetchEscrowForHirer, shareWorkoutResult } from '../api'
import { WORKOUT_TYPES, type Workout } from '../types'
import { getInitials } from '../utils/format'
import {
  profileDisplayName,
  type UserProfile,
} from '../utils/profile'

interface ShareWorkoutModalProps {
  profile: UserProfile
  workout: Workout
  dayKey: string
  onClose: () => void
  onShared: (chatId: string) => void
}

interface HiredTrainer {
  id: string
  name: string
  title: string
  amount: number
}

export function ShareWorkoutModal({
  profile,
  workout,
  dayKey,
  onClose,
  onShared,
}: ShareWorkoutModalProps) {
  const [trainers, setTrainers] = useState<HiredTrainer[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedId, setSelectedId] = useState('')
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isTrainerMode = profile.mode === 'trainer'
  const clientKind = profile.mode === 'company' ? 'company' : 'student'
  const clientId =
    profile.mode === 'company'
      ? profile.companyId ?? ''
      : profile.studentId
  const hirerId = `${clientKind}:${clientId}`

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
    if (isTrainerMode || !clientId) {
      setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    fetchEscrowForHirer(hirerId)
      .then((deals) => {
        if (cancelled) return
        const map = new Map<string, HiredTrainer>()
        for (const deal of deals) {
          if (deal.status === 'refunded') continue
          if (!map.has(deal.trainerId)) {
            map.set(deal.trainerId, {
              id: deal.trainerId,
              name: deal.trainerName,
              title: deal.trainerTitle,
              amount: deal.amount,
            })
          }
        }
        const list = [...map.values()]
        setTrainers(list)
        if (list[0]) setSelectedId(list[0].id)
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [hirerId, clientId, isTrainerMode])

  const typeMeta = WORKOUT_TYPES[workout.type] ?? WORKOUT_TYPES.strength

  const handleSubmit = async () => {
    if (submitting) return
    if (!selectedId) {
      setError('Выберите тренера, которому хотите отправить результат')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const result = await shareWorkoutResult({
        studentId: clientId,
        studentName: profileDisplayName(profile),
        clientKind,
        trainerId: selectedId,
        title: workout.title,
        type: workout.type,
        duration: workout.duration,
        dayKey,
        comment: comment.trim(),
        exercises: workout.items.map((item) => ({
          name: item.name,
          sets: item.sets,
          reps: item.reps,
          weight: item.weight,
        })),
      })
      onShared(result.chatId)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Не удалось отправить результат тренеру',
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
        className="profile-modal share-workout-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-workout-title"
      >
        <div className="guide-head">
          <div className="guide-heading">
            <span className="section-icon">
              <Share2 size={17} />
            </span>
            <div>
              <h2 id="share-workout-title">Поделиться тренировкой</h2>
              <p>Отправьте результат своему тренеру в чат</p>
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
          <div
            className="share-workout-preview"
            style={{ '--wtype': typeMeta.color } as CSSProperties}
          >
            <span className="workout-icon">
              <Dumbbell size={18} />
            </span>
            <div>
              <b>{workout.title}</b>
              <small>
                {typeMeta.label}
                {workout.duration > 0 ? ` · ${workout.duration} мин` : ''} ·{' '}
                {workout.items.length} упражнений
              </small>
            </div>
          </div>

          {isTrainerMode ? (
            <p className="profile-hint">
              Делиться результатами тренировок могут ученики и компании.
            </p>
          ) : loading ? (
            <p className="profile-hint">Загружаем ваших тренеров…</p>
          ) : trainers.length === 0 ? (
            <div className="portfolio-empty">
              <Users size={22} />
              <p>
                У вас пока нет нанятого тренера. Найдите тренера в разделе
                «Тренеры» и наймите его — после этого результатами можно будет
                делиться в чате.
              </p>
            </div>
          ) : (
            <>
              <div className="studio-block">
                <span className="studio-label">Кому отправить</span>
                <div className="group-employee-list">
                  {trainers.map((trainer) => {
                    const active = trainer.id === selectedId
                    return (
                      <button
                        key={trainer.id}
                        type="button"
                        className={`group-employee-item ${active ? 'active' : ''}`}
                        onClick={() => setSelectedId(trainer.id)}
                      >
                        <span
                          className="avatar avatar-sm"
                          style={{
                            background:
                              'linear-gradient(135deg, var(--accent), var(--accent-2))',
                          }}
                        >
                          {getInitials(trainer.name)}
                        </span>
                        <span className="group-employee-text">
                          <b>{trainer.name}</b>
                          <small>{trainer.title}</small>
                        </span>
                        <span className="friend-box">
                          {active && <Check size={12} />}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <label className="hire-field">
                <span>Комментарий тренеру (необязательно)</span>
                <textarea
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  placeholder="Как прошла тренировка, какие ощущения, что обсудить на следующем занятии"
                  rows={3}
                  maxLength={600}
                />
              </label>

              <p className="escrow-info-note">
                <ShieldCheck size={14} />
                Тренер увидит результат в чате: название, длительность и список
                упражнений с подходами, повторениями и весом.
              </p>

              {error && <p className="hire-error">{error}</p>}

              <button
                type="button"
                className="btn-primary profile-save"
                onClick={() => void handleSubmit()}
                disabled={submitting || !selectedId}
              >
                <Send size={16} />
                {submitting ? 'Отправляем…' : 'Отправить тренеру'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
