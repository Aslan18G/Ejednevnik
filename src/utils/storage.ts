import type {
  CategoryId,
  DayData,
  DaysMap,
  PlannerState,
  Priority,
  Task,
  Workout,
  WorkoutExercise,
  WorkoutType,
} from '../types'
import { CATEGORY_IDS, PRIORITIES, WORKOUT_TYPE_IDS } from '../types'

const LEGACY_STORAGE_KEY = 'dennik:v1'

export const EMPTY_DAY: DayData = { tasks: [], workouts: [], note: '' }

function normalizeExercise(raw: unknown): WorkoutExercise | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const name = typeof r.name === 'string' ? r.name.trim() : ''
  if (!name) return null
  const asText = (v: unknown) =>
    typeof v === 'string' ? v : typeof v === 'number' ? String(v) : ''
  return {
    id: typeof r.id === 'string' ? r.id : crypto.randomUUID(),
    name,
    sets: asText(r.sets),
    reps: asText(r.reps),
    weight: asText(r.weight),
  }
}

function normalizeWorkout(raw: unknown): Workout | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>

  let items: WorkoutExercise[] = []
  if (Array.isArray(r.items)) {
    items = r.items
      .map(normalizeExercise)
      .filter((item): item is WorkoutExercise => item !== null)
  } else if (typeof r.exercises === 'string' && r.exercises.trim()) {
    items = r.exercises
      .split(/[,\n;]+/)
      .map((part) => part.trim())
      .filter(Boolean)
      .map((name) => ({
        id: crypto.randomUUID(),
        name,
        sets: '',
        reps: '',
        weight: '',
      }))
  }

  const type = WORKOUT_TYPE_IDS.includes(r.type as WorkoutType)
    ? (r.type as WorkoutType)
    : 'strength'

  return {
    id: typeof r.id === 'string' ? r.id : crypto.randomUUID(),
    title:
      typeof r.title === 'string' && r.title.trim()
        ? r.title
        : 'Тренировка',
    type,
    duration:
      typeof r.duration === 'number' && Number.isFinite(r.duration)
        ? Math.max(0, Math.min(600, r.duration))
        : 0,
    items,
    done: Boolean(r.done),
    createdAt: typeof r.createdAt === 'number' ? r.createdAt : Date.now(),
  }
}

function normalizeTask(raw: unknown): Task | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const title = typeof r.title === 'string' ? r.title.trim() : ''
  if (!title) return null
  return {
    id: typeof r.id === 'string' ? r.id : crypto.randomUUID(),
    title,
    time: typeof r.time === 'string' ? r.time : '',
    category: CATEGORY_IDS.includes(r.category as CategoryId)
      ? (r.category as CategoryId)
      : 'work',
    priority: Object.keys(PRIORITIES).includes(r.priority as Priority)
      ? (r.priority as Priority)
      : 'medium',
    done: Boolean(r.done),
    createdAt: typeof r.createdAt === 'number' ? r.createdAt : Date.now(),
  }
}

export function loadLegacyState(): PlannerState | null {
  try {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as {
      days?: unknown
      theme?: unknown
    } | null
    if (!parsed || typeof parsed !== 'object') return null

    const days: DaysMap = {}
    if (parsed.days && typeof parsed.days === 'object') {
      for (const [key, value] of Object.entries(
        parsed.days as Record<string, unknown>,
      )) {
        if (!value || typeof value !== 'object') continue
        const day = value as Record<string, unknown>
        days[key] = {
          note: typeof day.note === 'string' ? day.note : '',
          tasks: Array.isArray(day.tasks)
            ? day.tasks
                .map(normalizeTask)
                .filter((task): task is Task => task !== null)
            : [],
          workouts: Array.isArray(day.workouts)
            ? day.workouts
                .map(normalizeWorkout)
                .filter((workout): workout is Workout => workout !== null)
            : [],
        }
      }
    }

    return {
      days,
      theme: parsed.theme === 'light' ? 'light' : 'dark',
    }
  } catch {
    return null
  }
}

export function clearLegacyState(): void {
  try {
    localStorage.removeItem(LEGACY_STORAGE_KEY)
  } catch {
    // ignore storage errors
  }
}
