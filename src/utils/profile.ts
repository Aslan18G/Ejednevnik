export type ProfileMode = 'student' | 'trainer' | 'company'

export interface UserProfile {
  mode: ProfileMode
  studentId: string
  studentName: string
  trainerId?: string
  trainerName?: string
  trainerColor?: string
  trainerColor2?: string
  companyId?: string
  companyName?: string
}

const PROFILE_KEY = 'dennik:profile'

export function createDefaultProfile(): UserProfile {
  return {
    mode: 'student',
    studentId: crypto.randomUUID(),
    studentName: 'Ученик',
  }
}

export function loadProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY)
    if (!raw) return createDefaultProfile()
    const parsed = JSON.parse(raw) as Partial<UserProfile>
    if (!parsed || typeof parsed !== 'object') return createDefaultProfile()
    const studentId =
      typeof parsed.studentId === 'string' && parsed.studentId
        ? parsed.studentId
        : crypto.randomUUID()
    const mode: ProfileMode =
      parsed.mode === 'trainer' || parsed.mode === 'company'
        ? parsed.mode
        : 'student'
    const base: UserProfile = {
      mode,
      studentId,
      studentName:
        typeof parsed.studentName === 'string' && parsed.studentName.trim()
          ? parsed.studentName.trim()
          : 'Ученик',
    }
    if (typeof parsed.trainerId === 'string') base.trainerId = parsed.trainerId
    if (typeof parsed.trainerName === 'string') base.trainerName = parsed.trainerName
    if (typeof parsed.trainerColor === 'string') base.trainerColor = parsed.trainerColor
    if (typeof parsed.trainerColor2 === 'string') base.trainerColor2 = parsed.trainerColor2
    if (typeof parsed.companyId === 'string') base.companyId = parsed.companyId
    if (typeof parsed.companyName === 'string') base.companyName = parsed.companyName
    if (base.mode === 'trainer' && !base.trainerId) {
      return { ...base, mode: 'student' }
    }
    if (base.mode === 'company' && !base.companyId) {
      base.companyId = crypto.randomUUID()
      base.companyName = base.companyName || 'Компания'
    }
    return base
  } catch {
    return createDefaultProfile()
  }
}

export function saveProfile(profile: UserProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile))
  } catch {
    // ignore storage errors
  }
}

export function profileDisplayName(profile: UserProfile): string {
  if (profile.mode === 'student') return profile.studentName || 'Ученик'
  if (profile.mode === 'company') return profile.companyName || 'Компания'
  return profile.trainerName || 'Тренер'
}

export function profileRoleLabel(profile: UserProfile): string {
  if (profile.mode === 'student') return 'Ученик'
  if (profile.mode === 'company') return 'Компания'
  return 'Тренер'
}

export function profileUserId(profile: UserProfile): string | null {
  if (profile.mode === 'student') return `student:${profile.studentId}`
  if (profile.mode === 'company') {
    return profile.companyId ? `company:${profile.companyId}` : null
  }
  return profile.trainerId ? `trainer:${profile.trainerId}` : null
}

export function profileWalletId(profile: UserProfile): string | null {
  if (profile.mode === 'student') return `student:${profile.studentId}`
  if (profile.mode === 'company') {
    return profile.companyId ? `company:${profile.companyId}` : null
  }
  return profile.trainerId ? `trainer:${profile.trainerId}` : null
}

export function profileColors(profile: UserProfile): [string, string] {
  if (profile.mode === 'trainer') {
    return [
      profile.trainerColor ?? '#7c6cff',
      profile.trainerColor2 ?? '#39d4c4',
    ]
  }
  if (profile.mode === 'company') return ['#39d4c4', '#7c6cff']
  return ['#7c6cff', '#39d4c4']
}
