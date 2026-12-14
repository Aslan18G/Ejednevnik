import type { WorkoutExercise } from '../types'

export function formatExerciseScheme(exercise: WorkoutExercise): string {
  const sets = exercise.sets.trim()
  const reps = exercise.reps.trim()
  if (sets && reps) return sets === '1' ? reps : `${sets}×${reps}`
  if (sets) return `${sets} подх.`
  if (reps) return reps
  return ''
}

export function formatWeight(weight: string): string {
  const trimmed = weight.trim()
  if (!trimmed) return ''
  return /^\d+([.,]\d+)?$/.test(trimmed) ? `${trimmed} кг` : trimmed
}
