export type CategoryId = 'work' | 'personal' | 'health' | 'study' | 'home'

export type Priority = 'low' | 'medium' | 'high'

export type Theme = 'dark' | 'light'

export interface Task {
  id: string
  title: string
  time: string
  category: CategoryId
  priority: Priority
  done: boolean
  createdAt: number
}

export type WorkoutType =
  | 'strength'
  | 'cardio'
  | 'running'
  | 'swimming'
  | 'cycling'
  | 'stretching'

export interface WorkoutExercise {
  id: string
  name: string
  sets: string
  reps: string
  weight: string
}

export interface Workout {
  id: string
  title: string
  type: WorkoutType
  duration: number
  items: WorkoutExercise[]
  done: boolean
  createdAt: number
}

export interface WorkoutInput {
  title: string
  type: WorkoutType
  duration: number
  items: WorkoutExercise[]
}

export interface DayData {
  tasks: Task[]
  workouts: Workout[]
  note: string
}

export type DaysMap = Record<string, DayData>

export interface PlannerState {
  days: DaysMap
  theme: Theme
}

export const CATEGORIES: Record<
  CategoryId,
  { label: string; color: string }
> = {
  work: { label: 'Работа', color: '#7c6cff' },
  personal: { label: 'Личное', color: '#ff7eb6' },
  health: { label: 'Здоровье', color: '#39d4c4' },
  study: { label: 'Учёба', color: '#f5b942' },
  home: { label: 'Дом', color: '#6cb6ff' },
}

export const PRIORITIES: Record<Priority, { label: string; color: string }> = {
  low: { label: 'Низкий', color: '#8b93a7' },
  medium: { label: 'Средний', color: '#f5b942' },
  high: { label: 'Высокий', color: '#ff6b6b' },
}

export const CATEGORY_IDS = Object.keys(CATEGORIES) as CategoryId[]

export const WORKOUT_TYPES: Record<
  WorkoutType,
  { label: string; color: string }
> = {
  strength: { label: 'Силовая', color: '#ff7eb6' },
  cardio: { label: 'Кардио', color: '#ff6b6b' },
  running: { label: 'Бег', color: '#39d4c4' },
  swimming: { label: 'Плавание', color: '#4cc9f0' },
  cycling: { label: 'Велосипед', color: '#6cb6ff' },
  stretching: { label: 'Растяжка', color: '#f5b942' },
}

export const WORKOUT_TYPE_IDS = Object.keys(WORKOUT_TYPES) as WorkoutType[]
