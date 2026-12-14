import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent,
} from 'react'
import {
  Bike,
  Check,
  ChevronDown,
  Clock,
  Dumbbell,
  Footprints,
  HeartPulse,
  ListPlus,
  Pencil,
  PersonStanding,
  PlayCircle,
  Plus,
  Share2,
  Trash2,
  Waves,
  X,
  type LucideIcon,
} from 'lucide-react'
import {
  GYM_EXERCISE_GROUPS,
  type GymExerciseOption,
} from '../data/exercises'
import { findCatalogExercise } from '../data/exerciseGuides'
import { ExerciseGuideModal } from './ExerciseGuideModal'
import {
  WORKOUT_TYPES,
  WORKOUT_TYPE_IDS,
  type Workout,
  type WorkoutExercise,
  type WorkoutInput,
  type WorkoutType,
} from '../types'
import { formatExerciseScheme, formatWeight } from '../utils/workout'

const WORKOUT_ICONS: Record<WorkoutType, LucideIcon> = {
  strength: Dumbbell,
  cardio: HeartPulse,
  running: Footprints,
  swimming: Waves,
  cycling: Bike,
  stretching: PersonStanding,
}

function defaultGroupFor(type: WorkoutType): string {
  if (type === 'swimming') return 'swimming'
  if (type === 'cardio' || type === 'running' || type === 'cycling') {
    return 'cardio'
  }
  if (type === 'stretching') return 'stretching'
  return 'chest'
}

interface WorkoutFormProps {
  initial?: Workout
  onCancel: () => void
  onSubmit: (input: WorkoutInput) => void
}

function WorkoutForm({ initial, onCancel, onSubmit }: WorkoutFormProps) {
  const [title, setTitle] = useState(initial?.title ?? '')
  const [type, setType] = useState<WorkoutType>(initial?.type ?? 'strength')
  const [duration, setDuration] = useState(
    initial && initial.duration > 0 ? String(initial.duration) : '',
  )
  const [items, setItems] = useState<WorkoutExercise[]>(() =>
    (initial?.items ?? []).map((item) => ({ ...item })),
  )
  const [activeGroup, setActiveGroup] = useState(() =>
    defaultGroupFor(initial?.type ?? 'strength'),
  )
  const [customName, setCustomName] = useState('')
  const [guideTarget, setGuideTarget] = useState<string | null | undefined>(
    undefined,
  )
  const titleRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    titleRef.current?.focus()
  }, [])

  const activeGroupData =
    GYM_EXERCISE_GROUPS.find((group) => group.id === activeGroup) ??
    GYM_EXERCISE_GROUPS[0]

  const addFromCatalog = (option: GymExerciseOption) => {
    setItems((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        name: option.name,
        sets: option.sets ?? '3',
        reps: option.reps ?? '10',
        weight: '',
      },
    ])
  }

  const addCustom = () => {
    const name = customName.trim()
    if (!name) return
    setItems((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        name,
        sets: '3',
        reps: '10',
        weight: '',
      },
    ])
    setCustomName('')
  }

  const addExerciseByName = (name: string) => {
    const found = findCatalogExercise(name)
    setItems((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        name,
        sets: found?.option.sets ?? '3',
        reps: found?.option.reps ?? '10',
        weight: '',
      },
    ])
  }

  const handleCustomKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      addCustom()
    }
  }

  const updateItem = (id: string, patch: Partial<WorkoutExercise>) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    )
  }

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id))
  }

  const handleTypeChange = (next: WorkoutType) => {
    setType(next)
    if (next === 'swimming') {
      setActiveGroup('swimming')
    } else if (
      next === 'cardio' ||
      next === 'running' ||
      next === 'cycling'
    ) {
      setActiveGroup('cardio')
    } else if (next === 'stretching') {
      setActiveGroup('stretching')
    }
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const minutes = Math.round(Number(duration))
    const cleanedItems = items
      .map((item) => ({
        ...item,
        name: item.name.trim(),
        sets: item.sets.trim(),
        reps: item.reps.trim(),
        weight: item.weight.trim(),
      }))
      .filter((item) => item.name.length > 0)

    onSubmit({
      title: title.trim() || WORKOUT_TYPES[type].label,
      type,
      duration: Number.isFinite(minutes)
        ? Math.max(0, Math.min(600, minutes))
        : 0,
      items: cleanedItems,
    })
  }

  return (
    <>
      <form className="workout-form" onSubmit={handleSubmit}>
      <div className="composer-title">
        <Dumbbell
          size={20}
          className="composer-plus"
          style={{ color: WORKOUT_TYPES[type].color }}
        />
        <input
          ref={titleRef}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={`Название тренировки, например «${WORKOUT_TYPES[type].label}»`}
          aria-label="Название тренировки"
          maxLength={100}
        />
      </div>

      <div className="workout-form-controls">
        <label className="field select-field">
          <span
            className="dot"
            style={{ background: WORKOUT_TYPES[type].color }}
          />
          <span className="select-wrap">
            <select
              value={type}
              onChange={(e) =>
                handleTypeChange(e.target.value as WorkoutType)
              }
              aria-label="Тип тренировки"
            >
              {WORKOUT_TYPE_IDS.map((id) => (
                <option key={id} value={id}>
                  {WORKOUT_TYPES[id].label}
                </option>
              ))}
            </select>
            <ChevronDown size={14} />
          </span>
        </label>

        <label className="field duration-field">
          <Clock size={15} />
          <input
            type="number"
            min={0}
            max={600}
            step={5}
            inputMode="numeric"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            placeholder="Длительность"
            aria-label="Длительность в минутах"
          />
          <span className="field-suffix">мин</span>
        </label>

        <div className="workout-form-actions">
          <button type="button" className="btn-ghost" onClick={onCancel}>
            Отмена
          </button>
          <button type="submit" className="btn-primary">
            <Check size={17} />
            <span>{initial ? 'Сохранить' : 'Добавить'}</span>
          </button>
        </div>
      </div>

      <div className="exercise-builder">
        <div className="exercise-builder-head">
          <span className="exercise-builder-title">
            <ListPlus size={15} />
            Упражнения
            {items.length > 0 && (
              <span className="section-count">{items.length}</span>
            )}
          </span>
          <button
            type="button"
            className="guide-link-btn"
            onClick={() => setGuideTarget(null)}
          >
            <PlayCircle size={14} />
            Как делать?
          </button>
        </div>

        <div className="exercise-library">
          <div
            className="exercise-groups"
            role="tablist"
            aria-label="Группы упражнений"
          >
            {GYM_EXERCISE_GROUPS.map((group) => (
              <button
                key={group.id}
                type="button"
                role="tab"
                aria-selected={activeGroup === group.id}
                className={`exercise-group-tab ${activeGroup === group.id ? 'active' : ''}`}
                onClick={() => setActiveGroup(group.id)}
              >
                {group.label}
              </button>
            ))}
          </div>
          <div className="exercise-chips">
            {activeGroupData.exercises.map((option) => (
              <button
                key={option.name}
                type="button"
                className="exercise-chip"
                onClick={() => addFromCatalog(option)}
              >
                <Plus size={12} />
                {option.name}
              </button>
            ))}
          </div>
        </div>

        {items.length > 0 && (
          <ul className="exercise-items">
            {items.map((item) => (
              <li key={item.id} className="exercise-item">
                <input
                  className="exercise-item-name"
                  value={item.name}
                  onChange={(e) =>
                    updateItem(item.id, { name: e.target.value })
                  }
                  placeholder="Упражнение"
                  aria-label="Название упражнения"
                  maxLength={70}
                />
                <label className="mini-field">
                  <span>Подх.</span>
                  <input
                    value={item.sets}
                    onChange={(e) =>
                      updateItem(item.id, { sets: e.target.value })
                    }
                    placeholder="3"
                    inputMode="numeric"
                    aria-label="Подходы"
                    maxLength={6}
                  />
                </label>
                <label className="mini-field">
                  <span>Повт.</span>
                  <input
                    value={item.reps}
                    onChange={(e) =>
                      updateItem(item.id, { reps: e.target.value })
                    }
                    placeholder="10"
                    aria-label="Повторения"
                    maxLength={10}
                  />
                </label>
                <label className="mini-field weight">
                  <span>Вес</span>
                  <input
                    value={item.weight}
                    onChange={(e) =>
                      updateItem(item.id, { weight: e.target.value })
                    }
                    placeholder="—"
                    inputMode="decimal"
                    aria-label="Вес"
                    maxLength={8}
                  />
                  <span className="mini-suffix">кг</span>
                </label>
                <button
                  type="button"
                  className="icon-btn small guide-row-btn"
                  onClick={() => setGuideTarget(item.name)}
                  aria-label={`Техника выполнения: ${item.name}`}
                  title="Как правильно делать"
                >
                  <PlayCircle size={15} />
                </button>
                <button
                  type="button"
                  className="icon-btn small danger remove-exercise"
                  onClick={() => removeItem(item.id)}
                  aria-label="Удалить упражнение"
                >
                  <X size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="custom-exercise">
          <input
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            onKeyDown={handleCustomKeyDown}
            placeholder="Своё упражнение..."
            aria-label="Своё упражнение"
            maxLength={70}
          />
          <button
            type="button"
            className="add-exercise-btn"
            onClick={addCustom}
            disabled={!customName.trim()}
          >
            <Plus size={14} />
            Добавить
          </button>
        </div>
      </div>
      </form>
      {guideTarget !== undefined && (
        <ExerciseGuideModal
          key={guideTarget ?? 'browse'}
          initialExercise={guideTarget ?? undefined}
          onClose={() => setGuideTarget(undefined)}
          onAddExercise={addExerciseByName}
        />
      )}
    </>
  )
}

interface WorkoutSectionProps {
  workouts: Workout[]
  onAdd: (input: WorkoutInput) => void
  onEdit: (id: string, input: WorkoutInput) => void
  onToggle: (id: string) => void
  onDelete: (id: string) => void
  onShareWorkout?: (workout: Workout) => void
}

export function WorkoutSection({
  workouts,
  onAdd,
  onEdit,
  onToggle,
  onDelete,
  onShareWorkout,
}: WorkoutSectionProps) {
  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [guideTarget, setGuideTarget] = useState<string | null | undefined>(
    undefined,
  )

  const editingWorkout = editingId
    ? workouts.find((w) => w.id === editingId)
    : undefined

  const openGuide = (name?: string) => setGuideTarget(name ?? null)

  const doneCount = workouts.filter((w) => w.done).length

  const openCreate = () => {
    if (formOpen && editingId === null) {
      setFormOpen(false)
      return
    }
    setEditingId(null)
    setFormOpen(true)
  }

  const startEdit = (workout: Workout) => {
    setEditingId(workout.id)
    setFormOpen(true)
  }

  const closeForm = () => {
    setFormOpen(false)
    setEditingId(null)
  }

  const handleSubmit = (input: WorkoutInput) => {
    if (editingId) {
      onEdit(editingId, input)
    } else {
      onAdd(input)
    }
    closeForm()
  }

  return (
    <section className="workouts-section">
      <div className="section-head">
        <div className="section-heading">
          <span className="section-icon">
            <Dumbbell size={17} />
          </span>
          <h2 className="section-title">Тренировки</h2>
          {workouts.length > 0 && (
            <span className="section-count">
              {doneCount}/{workouts.length}
            </span>
          )}
        </div>
        <div className="section-actions">
          <button
            type="button"
            className="add-outline-btn guide-open-btn"
            onClick={() => openGuide()}
          >
            <PlayCircle size={15} />
            Техника
          </button>
          {(workouts.length > 0 || formOpen) && (
            <button
              type="button"
              className="add-outline-btn"
              onClick={openCreate}
            >
              {formOpen && editingId === null ? (
                <>
                  <X size={15} />
                  Закрыть
                </>
              ) : (
                <>
                  <Plus size={15} />
                  Добавить тренировку
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {formOpen && (
        <WorkoutForm
          key={editingId ?? 'new'}
          initial={editingWorkout}
          onCancel={closeForm}
          onSubmit={handleSubmit}
        />
      )}

      {workouts.length > 0 ? (
        <ul className="workout-list">
          {workouts.map((workout) => {
            const meta = WORKOUT_TYPES[workout.type]
            const Icon = WORKOUT_ICONS[workout.type] ?? Dumbbell
            const style = { '--wtype': meta.color } as CSSProperties

            return (
              <li
                key={workout.id}
                className={`workout ${workout.done ? 'done' : ''}`}
                style={style}
              >
                <button
                  type="button"
                  className={`check ${workout.done ? 'checked' : ''}`}
                  onClick={() => onToggle(workout.id)}
                  aria-label={
                    workout.done
                      ? 'Снять отметку о выполнении'
                      : 'Отметить тренировку выполненной'
                  }
                  aria-pressed={workout.done}
                >
                  <Check size={14} strokeWidth={3} />
                </button>

                <div
                  className="workout-icon"
                  style={{
                    color: meta.color,
                    background: `${meta.color}1f`,
                    borderColor: `${meta.color}33`,
                  }}
                >
                  <Icon size={18} />
                </div>

                <div className="workout-body">
                  <p className="workout-title">{workout.title}</p>
                  <div className="task-meta">
                    <span className="meta category">
                      <i
                        className="dot"
                        style={{ background: meta.color }}
                      />
                      {meta.label}
                    </span>
                    {workout.duration > 0 && (
                      <span className="meta">
                        <Clock size={12} />
                        {workout.duration} мин
                      </span>
                    )}
                  </div>
                  {workout.items.length > 0 && (
                    <ul className="workout-exercises-list">
                      {workout.items.map((item) => {
                        const scheme = formatExerciseScheme(item)
                        const weight = formatWeight(item.weight)
                        return (
                          <li key={item.id}>
                            <span className="exercise-name-text">
                              {item.name}
                            </span>
                            {scheme && (
                              <span className="exercise-scheme">
                                {scheme}
                              </span>
                            )}
                            {weight && (
                              <span className="exercise-weight">
                                {weight}
                              </span>
                            )}
                            <button
                              type="button"
                              className="exercise-guide-btn"
                              onClick={() => openGuide(item.name)}
                              aria-label={`Как правильно делать: ${item.name}`}
                              title="Техника выполнения"
                            >
                              <PlayCircle size={13} />
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </div>

                <div className="task-actions workout-actions">
                  {onShareWorkout && (
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => onShareWorkout(workout)}
                      aria-label="Поделиться результатом с тренером"
                      title="Поделиться результатом с тренером"
                    >
                      <Share2 size={16} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => startEdit(workout)}
                    aria-label="Редактировать тренировку"
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn danger"
                    onClick={() => {
                      if (editingId === workout.id) closeForm()
                      onDelete(workout.id)
                    }}
                    aria-label="Удалить тренировку"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        !formOpen && (
          <div className="workout-empty">
            <span className="workout-empty-icon">
              <HeartPulse size={20} />
            </span>
            <div className="workout-empty-text">
              <h3>Тренировок пока нет</h3>
              <p>
                Запланируйте силовую, кардио или растяжку на этот день.
              </p>
            </div>
            <button
              type="button"
              className="add-outline-btn"
              onClick={openCreate}
            >
              <Plus size={15} />
              Запланировать
            </button>
          </div>
        )
      )}

      {guideTarget !== undefined && (
        <ExerciseGuideModal
          key={guideTarget ?? 'browse'}
          initialExercise={guideTarget ?? undefined}
          onClose={() => setGuideTarget(undefined)}
        />
      )}
    </section>
  )
}
