import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  BookOpen,
  Lightbulb,
  PlayCircle,
  Plus,
  X,
} from 'lucide-react'
import { GYM_EXERCISE_GROUPS } from '../data/exercises'
import {
  ANIMATION_MISTAKES,
  findCatalogExercise,
  resolveExerciseGuide,
} from '../data/exerciseGuides'
import { ExerciseAnimation } from './ExerciseAnimation'

interface ExerciseGuideModalProps {
  initialExercise?: string
  onClose: () => void
  onAddExercise?: (name: string) => void
}

function findInitialSelection(initialExercise?: string) {
  if (initialExercise) {
    const found = findCatalogExercise(initialExercise)
    if (found) {
      return { groupId: found.group.id, name: found.option.name }
    }
    return {
      groupId: GYM_EXERCISE_GROUPS[0].id,
      name: initialExercise,
    }
  }
  const first = GYM_EXERCISE_GROUPS[0]
  return { groupId: first.id, name: first.exercises[0].name }
}

export function ExerciseGuideModal({
  initialExercise,
  onClose,
  onAddExercise,
}: ExerciseGuideModalProps) {
  const initial = useMemo(
    () => findInitialSelection(initialExercise),
    [initialExercise],
  )
  const [groupId, setGroupId] = useState(initial.groupId)
  const [selectedName, setSelectedName] = useState(initial.name)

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

  const activeGroup =
    GYM_EXERCISE_GROUPS.find((group) => group.id === groupId) ??
    GYM_EXERCISE_GROUPS[0]
  const guide = resolveExerciseGuide(selectedName)
  const catalogInfo = findCatalogExercise(selectedName)
  const mistakes = ANIMATION_MISTAKES[guide.animation]

  const selectGroup = (id: string) => {
    setGroupId(id)
    const group = GYM_EXERCISE_GROUPS.find((item) => item.id === id)
    if (group?.exercises[0]) {
      setSelectedName(group.exercises[0].name)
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
        className="guide-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="guide-modal-title"
      >
        <div className="guide-head">
          <div className="guide-heading">
            <span className="section-icon guide-icon">
              <BookOpen size={17} />
            </span>
            <div>
              <h2 id="guide-modal-title">Техника упражнений</h2>
              <p>Анимации и пошаговые инструкции для всех тренировок</p>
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

        <div className="guide-body">
          <div className="guide-side">
            <div
              className="exercise-groups guide-groups"
              role="tablist"
              aria-label="Группы упражнений"
            >
              {GYM_EXERCISE_GROUPS.map((group) => (
                <button
                  key={group.id}
                  type="button"
                  role="tab"
                  aria-selected={group.id === activeGroup.id}
                  className={`exercise-group-tab ${group.id === activeGroup.id ? 'active' : ''}`}
                  onClick={() => selectGroup(group.id)}
                >
                  {group.label}
                </button>
              ))}
            </div>
            <div className="guide-exercise-list">
              {activeGroup.exercises.map((exercise) => (
                <button
                  key={exercise.name}
                  type="button"
                  className={`guide-exercise-item ${exercise.name === selectedName ? 'active' : ''}`}
                  onClick={() => setSelectedName(exercise.name)}
                >
                  <span>{exercise.name}</span>
                  <PlayCircle size={15} />
                </button>
              ))}
            </div>
          </div>

          <div className="guide-detail">
            <div className="guide-detail-head">
              <div>
                <h3>{selectedName}</h3>
                <div className="guide-tags">
                  <span className="meta category">
                    <i className="dot" style={{ background: '#ff7eb6' }} />
                    {catalogInfo?.group.label ?? 'Упражнение'}
                  </span>
                </div>
              </div>
              {onAddExercise && (
                <button
                  type="button"
                  className="btn-primary guide-add-btn"
                  onClick={() => {
                    onAddExercise(selectedName)
                    onClose()
                  }}
                >
                  <Plus size={16} />
                  <span>Добавить в тренировку</span>
                </button>
              )}
            </div>

            <div className="guide-animation" key={selectedName}>
              <ExerciseAnimation kind={guide.animation} />
            </div>

            <div className="guide-info-grid">
              <div className="guide-info-chip">
                <span>Мышцы</span>
                <b>{guide.muscles}</b>
              </div>
              <div className="guide-info-chip">
                <span>Инвентарь</span>
                <b>{guide.equipment}</b>
              </div>
            </div>

            <div className="guide-section">
              <h4>Как выполнять</h4>
              <ol className="guide-steps">
                {guide.steps.map((step, index) => (
                  <li key={index}>{step}</li>
                ))}
              </ol>
            </div>

            <div className="guide-section">
              <h4>Частые ошибки</h4>
              <ul className="guide-mistakes">
                {mistakes.map((mistake, index) => (
                  <li key={index}>
                    <AlertTriangle size={14} />
                    <span>{mistake}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="guide-tip">
              <Lightbulb size={16} />
              <span>{guide.tip}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
