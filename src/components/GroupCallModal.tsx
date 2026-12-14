import { useEffect, useState } from 'react'
import { Check, Phone, Users, Video, X } from 'lucide-react'
import { getInitials } from '../utils/format'

export interface GroupCallEmployee {
  trainerId: string
  trainerName: string
  subtitle: string
}

interface GroupCallModalProps {
  employees: GroupCallEmployee[]
  onClose: () => void
  onStart: (payload: {
    title: string
    kind: 'audio' | 'video'
    invitees: string[]
  }) => void
}

export function GroupCallModal({
  employees,
  onClose,
  onStart,
}: GroupCallModalProps) {
  const [title, setTitle] = useState('Планёрка команды')
  const [kind, setKind] = useState<'audio' | 'video'>('video')
  const [selected, setSelected] = useState<string[]>(() =>
    employees.map((employee) => `trainer:${employee.trainerId}`),
  )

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

  const toggleEmployee = (userId: string) => {
    setSelected((prev) =>
      prev.includes(userId)
        ? prev.filter((item) => item !== userId)
        : [...prev, userId],
    )
  }

  const allSelected =
    employees.length > 0 &&
    employees.every((employee) =>
      selected.includes(`trainer:${employee.trainerId}`),
    )

  const toggleAll = () => {
    setSelected(
      allSelected
        ? []
        : employees.map((employee) => `trainer:${employee.trainerId}`),
    )
  }

  const handleStart = () => {
    if (selected.length === 0) return
    onStart({
      title: title.trim() || 'Групповой созвон',
      kind,
      invitees: selected,
    })
    onClose()
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        className="profile-modal group-call-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="group-call-modal-title"
      >
        <div className="guide-head">
          <div className="guide-heading">
            <span className="section-icon">
              <Users size={17} />
            </span>
            <div>
              <h2 id="group-call-modal-title">Групповой созвон</h2>
              <p>Пригласите сотрудников компании на аудио- или видеозвонок</p>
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
          <label className="profile-field">
            <span>Название созвона</span>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Например, планёрка команды"
              maxLength={80}
            />
          </label>

          <div className="studio-block">
            <span className="studio-label">Формат</span>
            <div className="role-switch group-kind-switch">
              <button
                type="button"
                className={`role-option ${kind === 'video' ? 'active' : ''}`}
                onClick={() => setKind('video')}
              >
                <Video size={18} />
                <span>
                  <b>Видеозвонок</b>
                  <small>Камера и микрофон для всех участников</small>
                </span>
              </button>
              <button
                type="button"
                className={`role-option ${kind === 'audio' ? 'active' : ''}`}
                onClick={() => setKind('audio')}
              >
                <Phone size={18} />
                <span>
                  <b>Аудиозвонок</b>
                  <small>Только голос, без камеры</small>
                </span>
              </button>
            </div>
          </div>

          <div className="studio-block">
            <div className="group-employees-head">
              <span className="studio-label">
                Сотрудники ({selected.length} из {employees.length})
              </span>
              <button
                type="button"
                className="text-btn"
                onClick={toggleAll}
              >
                {allSelected ? 'Снять всех' : 'Выбрать всех'}
              </button>
            </div>
            <div className="group-employee-list">
              {employees.map((employee) => {
                const userId = `trainer:${employee.trainerId}`
                const active = selected.includes(userId)
                return (
                  <button
                    key={employee.trainerId}
                    type="button"
                    className={`group-employee-item ${active ? 'active' : ''}`}
                    onClick={() => toggleEmployee(userId)}
                  >
                    <span
                      className="avatar avatar-sm"
                      style={{
                        background:
                          'linear-gradient(135deg, var(--accent), var(--accent-2))',
                      }}
                    >
                      {getInitials(employee.trainerName)}
                    </span>
                    <span className="group-employee-text">
                      <b>{employee.trainerName}</b>
                      <small>{employee.subtitle}</small>
                    </span>
                    <span className="friend-box">
                      {active && <Check size={12} />}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          <p className="profile-hint">
            Созвон откроется сразу после запуска. Приглашения получат только
            сотрудники, которые сейчас в сети — остальные увидят недоступность в
            уведомлении.
          </p>

          <button
            type="button"
            className="btn-primary profile-save"
            onClick={handleStart}
            disabled={selected.length === 0}
          >
            <Video size={17} />
            Начать групповой созвон
          </button>
        </div>
      </div>
    </div>
  )
}
