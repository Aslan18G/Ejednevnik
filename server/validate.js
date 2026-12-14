import crypto from 'node:crypto'

export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.name = 'HttpError'
    this.status = status
  }
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/

const CATEGORIES = new Set(['work', 'personal', 'health', 'study', 'home'])
const PRIORITIES = new Set(['low', 'medium', 'high'])
const WORKOUT_TYPES = new Set([
  'strength',
  'cardio',
  'running',
  'swimming',
  'cycling',
  'stretching',
])
const THEMES = new Set(['dark', 'light'])

const LIMITS = {
  maxTasks: 500,
  maxWorkouts: 100,
  maxExercises: 100,
  note: 20000,
  taskTitle: 140,
  workoutTitle: 100,
  exerciseName: 70,
  time: 10,
  short: 64,
  duration: 600,
}

function requireObject(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new HttpError(400, `${label}: ожидается объект`)
  }
  return value
}

function cleanText(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function cleanId(value, seen, label) {
  let id = cleanText(value, LIMITS.short)
  if (!id || seen.has(id)) {
    id = crypto.randomUUID()
  }
  seen.add(id)
  return { id, generated: id !== value }
}

function finiteNumber(value, fallback) {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.trunc(value)
    : fallback
}

export function validateDateKey(value) {
  if (typeof value !== 'string' || !DATE_RE.test(value)) {
    throw new HttpError(400, 'Дата должна быть в формате ГГГГ-ММ-ДД')
  }
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new HttpError(400, 'Некорректная дата')
  }
  return value
}

export function validateTheme(value) {
  const theme =
    value && typeof value === 'object' ? value.theme : undefined
  if (!THEMES.has(theme)) {
    throw new HttpError(400, 'Тема должна быть «dark» или «light»')
  }
  return theme
}

export function validateChatCreate(payload) {
  const body = requireObject(payload, 'Запрос')
  const studentId = cleanText(body.studentId, 64)
  const studentName = cleanText(body.studentName, 80)
  const trainerId = cleanText(body.trainerId, 80)
  if (!studentId) throw new HttpError(400, 'Не указан идентификатор ученика')
  if (!trainerId) throw new HttpError(400, 'Не указан тренер')

  let plan = ''
  if (body.plan != null) {
    plan = cleanText(body.plan, 60)
  }
  let price = 0
  if (body.price != null) {
    if (typeof body.price !== 'number' || !Number.isFinite(body.price) || body.price < 0) {
      throw new HttpError(400, 'Некорректная стоимость')
    }
    price = Math.round(body.price)
  }
  let message = ''
  if (body.message != null) {
    if (typeof body.message !== 'string') {
      throw new HttpError(400, 'Сообщение должно быть строкой')
    }
    message = body.message.trim().slice(0, 2000)
  }

  const clientKind = body.clientKind === 'company' ? 'company' : 'student'

  return {
    studentId,
    studentName: studentName || (clientKind === 'company' ? 'Компания' : 'Ученик'),
    trainerId,
    clientKind,
    plan,
    price,
    message,
    honestyConfirmed: body.honestyConfirmed === true,
    policyAccepted: body.policyAccepted === true,
    declaration: cleanText(body.declaration, 300),
  }
}

export function validateSanctionPayload(payload) {
  const body = requireObject(payload, 'Жалоба на компанию')
  const companyId = cleanText(body.companyId, 120)
  const companyName = cleanText(body.companyName, 80) || 'Компания'
  const reason =
    typeof body.reason === 'string' ? body.reason.trim().slice(0, 500) : ''
  if (!companyId) throw new HttpError(400, 'Не указана компания')
  if (reason.length < 5) {
    throw new HttpError(400, 'Опишите нарушение компании')
  }
  return {
    companyId,
    companyName,
    reason,
    violationType: body.violationType === 'refusal' ? 'refusal' : 'evasion',
  }
}

const TRAINER_SPECIALTIES = new Set([
  'strength',
  'swimming',
  'running',
  'cycling',
  'stretching',
  'cardio',
  'nutrition',
  'rehab',
])

const PROMOTION_PLANS = new Set(['boost', 'top', 'premium'])

export function validateTrainerPayload(payload) {
  const body = requireObject(payload, 'Анкета тренера')
  const name = cleanText(body.name, 80)
  const title = cleanText(body.title, 100)
  if (!name) throw new HttpError(400, 'Укажите имя тренера')
  if (!title) throw new HttpError(400, 'Укажите специализацию или должность')

  const specialtiesRaw = Array.isArray(body.specialties) ? body.specialties : []
  const specialties = [...new Set(specialtiesRaw.filter((item) => TRAINER_SPECIALTIES.has(item)))]
  if (specialties.length === 0) {
    throw new HttpError(400, 'Выберите хотя бы одно направление')
  }

  const priceValue = Number(body.price)
  if (!Number.isFinite(priceValue) || priceValue < 300 || priceValue > 100000) {
    throw new HttpError(400, 'Цена за занятие должна быть от 300 до 100 000 ₽')
  }
  const experienceValue = Number(body.experienceYears ?? 0)
  const experienceYears = Number.isFinite(experienceValue)
    ? Math.max(0, Math.min(60, Math.round(experienceValue)))
    : 0

  const rawTags = Array.isArray(body.tags) ? body.tags : []
  const tags = rawTags
    .filter((tag) => typeof tag === 'string')
    .map((tag) => tag.trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, 10)

  const rawPortfolio = Array.isArray(body.portfolio) ? body.portfolio : []
  const portfolio = rawPortfolio
    .map((item) => {
      if (!item || typeof item !== 'object') return null
      const itemTitle = cleanText(item.title, 100)
      if (!itemTitle) return null
      return {
        id: typeof item.id === 'string' && item.id ? item.id : crypto.randomUUID(),
        title: itemTitle,
        description: cleanText(item.description, 600),
        result: cleanText(item.result, 160),
        image: cleanText(item.image, 500),
      }
    })
    .filter(Boolean)
    .slice(0, 12)

  const color = /^#[0-9a-fA-F]{6}$/.test(body.color ?? '') ? body.color : '#7c6cff'
  const color2 = /^#[0-9a-fA-F]{6}$/.test(body.color2 ?? '') ? body.color2 : '#39d4c4'

  return {
    name,
    title,
    specialties,
    city: cleanText(body.city, 80),
    price: Math.round(priceValue),
    experienceYears,
    bio: cleanText(body.bio, 1200),
    tags,
    portfolio,
    color,
    color2,
    ownerId: cleanText(body.ownerId, 120),
  }
}

export function validatePromotePayload(payload) {
  const body = requireObject(payload, 'Запрос продвижения')
  if (body.plan !== null && body.plan !== '' && !PROMOTION_PLANS.has(body.plan)) {
    throw new HttpError(400, 'Неизвестный тариф продвижения')
  }
  return body.plan || ''
}

export function validateWalletTopup(payload) {
  const body = requireObject(payload, 'Пополнение')
  const ownerId = cleanText(body.ownerId, 120)
  const ownerName = cleanText(body.ownerName, 80)
  if (!ownerId) throw new HttpError(400, 'Не указан владелец кошелька')
  const amount = Number(body.amount)
  if (!Number.isFinite(amount) || amount < 100 || amount > 500000) {
    throw new HttpError(400, 'Сумма пополнения должна быть от 100 до 500 000 ₽')
  }
  return { ownerId, ownerName, amount: Math.round(amount) }
}

export function validateEscrowActor(payload, field = 'actorId') {
  const body = requireObject(payload, 'Запрос')
  const value = cleanText(body[field], 120)
  if (!value) throw new HttpError(400, 'Не указан участник сделки')
  return value
}

export function validateOrderPayload(payload) {
  const body = requireObject(payload, 'Заказ')
  const ownerId = cleanText(body.ownerId, 120)
  const ownerName = cleanText(body.ownerName, 80)
  const productId = cleanText(body.productId, 80)
  if (!ownerId) throw new HttpError(400, 'Не указан покупатель')
  if (!productId) throw new HttpError(400, 'Не указан товар')
  return { ownerId, ownerName, productId, useBonus: body.useBonus === true }
}

export function validateMessagePayload(payload) {
  const body = requireObject(payload, 'Сообщение')
  const sender = body.sender
  if (sender !== 'student' && sender !== 'trainer') {
    throw new HttpError(400, 'Неизвестный отправитель')
  }
  if (typeof body.text !== 'string') {
    throw new HttpError(400, 'Текст сообщения должен быть строкой')
  }
  const text = body.text.trim().slice(0, 2000)
  if (!text) throw new HttpError(400, 'Пустое сообщение')
  return { sender, text }
}

export function validateReadPayload(payload) {
  const body = requireObject(payload, 'Запрос')
  if (body.role !== 'student' && body.role !== 'trainer') {
    throw new HttpError(400, 'Неизвестная роль')
  }
  return body.role
}

export function validateSupportMessagePayload(payload) {
  const body = requireObject(payload, 'Сообщение в поддержку')
  const userKey = cleanText(body.userKey, 120)
  const userName = cleanText(body.userName, 80) || 'Пользователь'
  const userRole = ['client', 'employee', 'company'].includes(body.userRole)
    ? body.userRole
    : 'client'
  const text =
    typeof body.text === 'string' ? body.text.trim().slice(0, 1500) : ''
  if (!userKey) throw new HttpError(400, 'Не указан пользователь')
  if (!text) throw new HttpError(400, 'Введите сообщение')
  return { userKey, userRole, userName, text }
}

export function validateSupportReplyPayload(payload) {
  const body = requireObject(payload, 'Ответ поддержки')
  const sender = body.sender === 'support' ? 'support' : 'user'
  const text =
    typeof body.text === 'string' ? body.text.trim().slice(0, 1500) : ''
  if (!text) throw new HttpError(400, 'Введите сообщение')
  return { sender, text }
}

export function validateReviewPayload(payload) {
  const body = requireObject(payload, 'Отзыв')
  const authorId = cleanText(body.authorId, 120)
  if (!authorId) throw new HttpError(400, 'Не указан автор отзыва')
  const authorName = cleanText(body.authorName, 80) || 'Клиент'
  const rating = Number(body.rating)
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new HttpError(400, 'Оценка должна быть от 1 до 5')
  }
  const text =
    typeof body.text === 'string' ? body.text.trim().slice(0, 1000) : ''
  if (text.length < 5) {
    throw new HttpError(400, 'Напишите отзыв подробнее — минимум 5 символов')
  }
  if (body.confirmedReal !== true) {
    throw new HttpError(
      400,
      'Подтвердите, что отзыв честный. За ложные отзывы предусмотрен штраф 500 000 ₽.',
    )
  }
  return { authorId, authorName, rating, text, confirmedReal: true }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const AUTH_ROLES = new Set(['student', 'trainer', 'company'])

export function validateRegisterPayload(payload) {
  const body = requireObject(payload, 'Регистрация')
  const name = cleanText(body.name, 80)
  const emailRaw = cleanText(body.email, 120).toLowerCase()
  if (!name) throw new HttpError(400, 'Укажите имя')
  if (!EMAIL_RE.test(emailRaw)) throw new HttpError(400, 'Укажите корректный email')
  const password = typeof body.password === 'string' ? body.password : ''
  if (password.length < 6) {
    throw new HttpError(400, 'Пароль должен быть не короче 6 символов')
  }
  const role = AUTH_ROLES.has(body.role) ? body.role : 'student'
  const companyName = cleanText(body.companyName, 80)
  return {
    name,
    email: emailRaw,
    password: password.slice(0, 200),
    role,
    companyName: role === 'company' ? companyName || name : '',
  }
}

export function validateLoginPayload(payload) {
  const body = requireObject(payload, 'Вход')
  const email = cleanText(body.email, 120).toLowerCase()
  const password = typeof body.password === 'string' ? body.password : ''
  if (!email || !password) {
    throw new HttpError(400, 'Введите email и пароль')
  }
  return { email, password: password.slice(0, 200) }
}

export function validateWorkoutSharePayload(payload) {
  const body = requireObject(payload, 'Результат тренировки')
  const studentId = cleanText(body.studentId, 120)
  const studentName = cleanText(body.studentName, 80) || 'Ученик'
  const clientKind = body.clientKind === 'company' ? 'company' : 'student'
  const trainerId = cleanText(body.trainerId, 120)
  const title = cleanText(body.title, 120) || 'Тренировка'
  if (!studentId) throw new HttpError(400, 'Не указан ученик')
  if (!trainerId) throw new HttpError(400, 'Не указан тренер')
  const type = cleanText(body.type, 40) || 'strength'
  const durationValue = Number(body.duration)
  const duration = Number.isFinite(durationValue)
    ? Math.max(0, Math.min(600, Math.round(durationValue)))
    : 0
  const dayKey = cleanText(body.dayKey, 20)
  const comment = cleanText(body.comment, 600)
  const rawExercises = Array.isArray(body.exercises) ? body.exercises : []
  const exercises = rawExercises
    .slice(0, 40)
    .map((item) => {
      if (!item || typeof item !== 'object') return null
      const name = cleanText(item.name, 80)
      if (!name) return null
      return {
        name,
        sets: cleanText(item.sets, 20),
        reps: cleanText(item.reps, 20),
        weight: cleanText(item.weight, 20),
      }
    })
    .filter(Boolean)
  return {
    studentId,
    studentName,
    clientKind,
    trainerId,
    title,
    type,
    duration,
    dayKey,
    comment,
    exercises,
  }
}

export function validateProfileUpdatePayload(payload) {
  const body = requireObject(payload, 'Профиль')
  const mode = AUTH_ROLES.has(body.mode) ? body.mode : 'student'
  return {
    mode,
    studentName: cleanText(body.studentName, 80) || 'Ученик',
    trainerId: cleanText(body.trainerId, 120),
    trainerName: cleanText(body.trainerName, 80),
    trainerColor: /^#[0-9a-fA-F]{6}$/.test(body.trainerColor ?? '')
      ? body.trainerColor
      : '#7c6cff',
    trainerColor2: /^#[0-9a-fA-F]{6}$/.test(body.trainerColor2 ?? '')
      ? body.trainerColor2
      : '#39d4c4',
    companyName: cleanText(body.companyName, 80) || 'Компания',
  }
}

export function validateDayPayload(payload) {
  const body = requireObject(payload, 'День')

  const note = typeof body.note === 'string' ? body.note.slice(0, LIMITS.note) : ''

  const rawTasks = body.tasks ?? []
  const rawWorkouts = body.workouts ?? []
  if (!Array.isArray(rawTasks)) {
    throw new HttpError(400, 'Поле tasks должно быть массивом')
  }
  if (!Array.isArray(rawWorkouts)) {
    throw new HttpError(400, 'Поле workouts должно быть массивом')
  }
  if (rawTasks.length > LIMITS.maxTasks) {
    throw new HttpError(400, `Слишком много задач (максимум ${LIMITS.maxTasks})`)
  }
  if (rawWorkouts.length > LIMITS.maxWorkouts) {
    throw new HttpError(400, `Слишком много тренировок (максимум ${LIMITS.maxWorkouts})`)
  }

  const taskIds = new Set()
  const tasks = rawTasks.map((raw, index) => {
    const item = requireObject(raw, `Задача #${index + 1}`)
    const title = cleanText(item.title, LIMITS.taskTitle)
    if (!title) {
      throw new HttpError(400, `Задача #${index + 1}: пустое название`)
    }
    const { id } = cleanId(item.id, taskIds, 'задачи')
    const time = typeof item.time === 'string' ? item.time.trim() : ''
    if (time && !TIME_RE.test(time)) {
      throw new HttpError(400, `Задача #${index + 1}: некорректное время`)
    }
    const category = item.category ?? 'work'
    if (!CATEGORIES.has(category)) {
      throw new HttpError(400, `Задача #${index + 1}: неизвестная категория`)
    }
    const priority = item.priority ?? 'medium'
    if (!PRIORITIES.has(priority)) {
      throw new HttpError(400, `Задача #${index + 1}: неизвестный приоритет`)
    }
    return {
      id,
      title,
      time,
      category,
      priority,
      done: Boolean(item.done),
      createdAt: finiteNumber(item.createdAt, Date.now()),
      position: index,
    }
  })

  const workoutIds = new Set()
  const exerciseIds = new Set()
  const workouts = rawWorkouts.map((raw, index) => {
    const item = requireObject(raw, `Тренировка #${index + 1}`)
    const title = cleanText(item.title, LIMITS.workoutTitle)
    if (!title) {
      throw new HttpError(400, `Тренировка #${index + 1}: пустое название`)
    }
    const { id } = cleanId(item.id, workoutIds, 'тренировки')
    const type = item.type ?? 'strength'
    if (!WORKOUT_TYPES.has(type)) {
      throw new HttpError(400, `Тренировка #${index + 1}: неизвестный тип`)
    }
    const rawItems = item.items ?? []
    if (!Array.isArray(rawItems)) {
      throw new HttpError(400, `Тренировка #${index + 1}: items должен быть массивом`)
    }
    if (rawItems.length > LIMITS.maxExercises) {
      throw new HttpError(
        400,
        `Тренировка #${index + 1}: слишком много упражнений (максимум ${LIMITS.maxExercises})`,
      )
    }
    const exercises = rawItems.map((rawExercise, exIndex) => {
      const exercise = requireObject(
        rawExercise,
        `Упражнение #${exIndex + 1} в тренировке #${index + 1}`,
      )
      const name = cleanText(exercise.name, LIMITS.exerciseName)
      if (!name) {
        throw new HttpError(
          400,
          `Упражнение #${exIndex + 1} в тренировке #${index + 1}: пустое название`,
        )
      }
      const { id: exerciseId } = cleanId(exercise.id, exerciseIds, 'упражнения')
      return {
        id: exerciseId,
        name,
        sets: cleanText(exercise.sets, LIMITS.time),
        reps: cleanText(exercise.reps, LIMITS.time),
        weight: cleanText(exercise.weight, LIMITS.time),
        position: exIndex,
      }
    })
    const duration = finiteNumber(item.duration, 0)
    return {
      id,
      title,
      type,
      duration: Math.max(0, Math.min(LIMITS.duration, duration)),
      done: Boolean(item.done),
      createdAt: finiteNumber(item.createdAt, Date.now()),
      position: index,
      items: exercises,
    }
  })

  return { note, tasks, workouts }
}

export function validateCardPayload(payload) {
  const body = requireObject(payload, 'Реквизиты карты')
  const bankId = cleanText(body.bankId, 40)
  const bankName = cleanText(body.bankName, 80)
  const holder = cleanText(body.holder, 80)
  const number =
    typeof body.number === 'string' ? body.number.replace(/\s+/g, '') : ''
  const expiry = cleanText(body.expiry, 5)
  const label = cleanText(body.label, 40)
  if (!bankId) throw new HttpError(400, 'Выберите банк')
  if (!/^\d{13,19}$/.test(number)) {
    throw new HttpError(400, 'Номер карты должен содержать 13–19 цифр')
  }
  if (holder.length < 2) {
    throw new HttpError(400, 'Укажите имя держателя карты')
  }
  if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry)) {
    throw new HttpError(400, 'Срок действия укажите в формате ММ/ГГ')
  }
  return {
    bankId,
    bankName: bankName || bankId,
    holder,
    number,
    expiry,
    label,
  }
}

export function validateCardTopupPayload(payload) {
  const body = requireObject(payload, 'Пополнение картой')
  const ownerId = cleanText(body.ownerId, 120)
  const ownerName = cleanText(body.ownerName, 80)
  if (!ownerId) throw new HttpError(400, 'Не указан владелец кошелька')
  const amount = Number(body.amount)
  if (!Number.isFinite(amount) || amount < 100 || amount > 500000) {
    throw new HttpError(400, 'Сумма пополнения должна быть от 100 до 500 000 ₽')
  }
  const bankId = cleanText(body.bankId, 40)
  const bankName = cleanText(body.bankName, 80)
  const cardId = cleanText(body.cardId, 80)
  let card = null
  if (!cardId) {
    if (!bankId) {
      throw new HttpError(400, 'Выберите банк для тестового эквайринга')
    }
    card = validateCardPayload({
      bankId,
      bankName,
      holder: body.holder,
      number: body.number,
      expiry: body.expiry,
      label: body.label,
    })
    const cvv = cleanText(body.cvv, 4)
    if (!/^\d{3,4}$/.test(cvv)) {
      throw new HttpError(400, 'Укажите корректный CVV')
    }
  }
  return {
    ownerId,
    ownerName,
    amount: Math.round(amount),
    bankId,
    bankName,
    cardId,
    card,
    saveCard: body.saveCard === true,
  }
}
