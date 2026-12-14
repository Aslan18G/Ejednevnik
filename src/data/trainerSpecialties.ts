export const TRAINER_SPECIALTIES: Record<
  string,
  { label: string; color: string }
> = {
  strength: { label: 'Силовые', color: '#ff7eb6' },
  swimming: { label: 'Плавание', color: '#4cc9f0' },
  running: { label: 'Бег', color: '#39d4c4' },
  cycling: { label: 'Велоспорт', color: '#6cb6ff' },
  stretching: { label: 'Растяжка', color: '#f5b942' },
  cardio: { label: 'Кардио', color: '#ff6b6b' },
  nutrition: { label: 'Питание', color: '#8bd450' },
  rehab: { label: 'Реабилитация', color: '#b07cff' },
}

export const TRAINER_SPECIALTY_IDS = Object.keys(TRAINER_SPECIALTIES)
