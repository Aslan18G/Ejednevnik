export interface TrainingPlan {
  id: 'single' | 'pack4' | 'pack8'
  title: string
  sessions: number
  discountPercent: number
  baseTotal: number
  total: number
  perSession: number
  label: string
}

export const FRIEND_DISCOUNT_PERCENT = 10

function roundTo100(value: number): number {
  return Math.round(value / 100) * 100
}

export function getTrainingPlans(price: number): TrainingPlan[] {
  const pack4Base = price * 4
  const pack4Total = roundTo100(pack4Base * 0.95)
  const pack8Base = price * 8
  const pack8Total = roundTo100(pack8Base * 0.9)

  return [
    {
      id: 'single',
      title: 'Разовая тренировка',
      sessions: 1,
      discountPercent: 0,
      baseTotal: price,
      total: price,
      perSession: price,
      label: '1 занятие',
    },
    {
      id: 'pack4',
      title: 'Пакет 4 занятия',
      sessions: 4,
      discountPercent: 5,
      baseTotal: pack4Base,
      total: pack4Total,
      perSession: Math.round(pack4Total / 4),
      label: '4 занятия · скидка 5%',
    },
    {
      id: 'pack8',
      title: 'Пакет 8 занятий',
      sessions: 8,
      discountPercent: 10,
      baseTotal: pack8Base,
      total: pack8Total,
      perSession: Math.round(pack8Total / 8),
      label: '8 занятий · скидка 10%',
    },
  ]
}

export function withFriendDiscount(
  plan: TrainingPlan,
  friend: boolean,
): { total: number; perSession: number; saved: number; discountPercent: number } {
  if (!friend) {
    return {
      total: plan.total,
      perSession: plan.perSession,
      saved: plan.baseTotal - plan.total,
      discountPercent: plan.discountPercent,
    }
  }
  const total = roundTo100(plan.total * (1 - FRIEND_DISCOUNT_PERCENT / 100))
  const saved = plan.baseTotal - total
  return {
    total,
    perSession: Math.round(total / plan.sessions),
    saved,
    discountPercent: Math.round((saved / plan.baseTotal) * 100),
  }
}
