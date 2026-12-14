import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import {
  addBonus,
  addMessage,
  addSupportMessage,
  addTrainerReview,
  addUserCard,
  authenticateUser,
  countRecordingsForChat,
  createCompanySanction,
  createSession,
  deleteSession,
  ensureSupportTicket,
  getActiveCompanySanction,
  getSessionUser,
  getSupportTicketById,
  getSupportTicketForUser,
  getTrainerLoyalty,
  getUserPayload,
  listCompanySanctions,
  listSupportContacts,
  listSupportTickets,
  registerUser,
  updateUserProfile,
  createEscrowDeal,
  createHire,
  createNotification,
  createOrder,
  createRecording,
  createTrainer,
  deleteDay,
  deleteUserCard,
  ensureChat,
  getChatDetails,
  getChatRow,
  getDay,
  getEscrowDeal,
  getOwnedCardRow,
  getProduct,
  getRecording,
  getSettings,
  getState,
  getTrainer,
  getWallet,
  listCardTopups,
  listChatsForStudent,
  listChatsForTrainer,
  listEscrowForHirer,
  listAds,
  listNotifications,
  listOrdersForOwner,
  listProducts,
  listTrainers,
  listUserCards,
  markAllNotificationsRead,
  markChatRead,
  markNotificationRead,
  openDatabase,
  promoteTrainer,
  revealCardNumber,
  refundEscrowDeal,
  releaseEscrowDeal,
  saveDay,
  saveTheme,
  submitEscrowDeal,
  topUpWallet,
  topUpWithCard,
  updateTrainer,
} from './db.js'
import {
  HttpError,
  validateCardPayload,
  validateCardTopupPayload,
  validateChatCreate,
  validateDateKey,
  validateDayPayload,
  validateEscrowActor,
  validateLoginPayload,
  validateMessagePayload,
  validateOrderPayload,
  validateProfileUpdatePayload,
  validatePromotePayload,
  validateReadPayload,
  validateRegisterPayload,
  validateReviewPayload,
  validateSanctionPayload,
  validateSupportMessagePayload,
  validateSupportReplyPayload,
  validateTheme,
  validateTrainerPayload,
  validateWalletTopup,
  validateWorkoutSharePayload,
} from './validate.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export const DEFAULT_DB_PATH =
  process.env.DB_PATH || path.join(__dirname, 'data', 'planner.db')
export const DEFAULT_DIST_DIR = path.join(__dirname, '..', 'dist')

export const TEST_BANKS = [
  { id: 'vtb', name: 'ВТБ', color: '#0a4ea3', short: 'ВТБ' },
  { id: 'tbank', name: 'ТБанк (Тинькофф)', color: '#ffd600', short: 'Т' },
  { id: 'alfa', name: 'Альфа-Банк', color: '#ef3124', short: 'А' },
  { id: 'tochka', name: 'Точка Банк', color: '#ffdd00', short: 'ТЧ' },
  { id: 'halva', name: 'Халва Банк', color: '#7c3aed', short: 'Х' },
  { id: 'sber', name: 'СберБанк', color: '#21a038', short: 'С' },
  { id: 'gazprom', name: 'Газпромбанк', color: '#1f4e9c', short: 'ГП' },
  { id: 'raiffeisen', name: 'Райффайзенбанк', color: '#f7d117', short: 'Р' },
  { id: 'rosbank', name: 'Росбанк', color: '#7b1fa2', short: 'РОС' },
  { id: 'sovcom', name: 'Совкомбанк', color: '#00a651', short: 'СК' },
  { id: 'otkritie', name: 'Банк Открытие', color: '#00b3e3', short: 'ОТК' },
  { id: 'pochtabank', name: 'Почта Банк', color: '#0055a5', short: 'ПБ' },
  { id: 'mts', name: 'МТС Банк', color: '#e30611', short: 'МТС' },
  { id: 'ozon', name: 'Ozon Банк', color: '#005bff', short: 'OZ' },
  { id: 'yandex', name: 'Яндекс Банк', color: '#fc3f1d', short: 'Я' },
  { id: 'akbars', name: 'Ак Барс Банк', color: '#00843d', short: 'АБ' },
  { id: 'uralsib', name: 'Уралсиб', color: '#005a9c', short: 'УС' },
  { id: 'rnkb', name: 'РНКБ', color: '#1f6f43', short: 'РН' },
  { id: 'mkb', name: 'МКБ', color: '#c8102e', short: 'МКБ' },
  { id: 'loko', name: 'Локо-Банк', color: '#e2231a', short: 'ЛБ' },
  { id: 'homecredit', name: 'Хоум Банк', color: '#8dc63f', short: 'ХБ' },
  { id: 'renaissance', name: 'Ренессанс Кредит', color: '#6f2c91', short: 'РК' },
  { id: 'unicredit', name: 'ЮниКредит Банк', color: '#e30613', short: 'ЮК' },
  { id: 'russianstandard', name: 'Русский Стандарт', color: '#004b8d', short: 'РС' },
  { id: 'other', name: 'Другой банк', color: '#64748b', short: 'ДБ' },
]

export function createApiApp({
  dbPath = DEFAULT_DB_PATH,
  serveStatic = false,
  staticDir = DEFAULT_DIST_DIR,
} = {}) {
  const db = openDatabase(dbPath)
  const dbDir =
    dbPath === ':memory:'
      ? path.join(process.cwd(), 'server', 'data')
      : path.dirname(path.resolve(dbPath))
  const recordingsDir = path.join(dbDir, 'recordings')
  const portfolioDir = path.join(dbDir, 'portfolio')
  const app = express()

  function getBearerToken(req) {
    const header = typeof req.headers.authorization === 'string'
      ? req.headers.authorization
      : ''
    return header.startsWith('Bearer ') ? header.slice(7).trim() : ''
  }

  function requireAuthUser(req) {
    const token = getBearerToken(req)
    const user = getSessionUser(db, token)
    if (!user) throw new HttpError(401, 'Требуется вход в личный кабинет')
    return user
  }

  function clientUserKey(chat) {
    return `${chat.client_kind === 'company' ? 'company' : 'student'}:${chat.student_id}`
  }

  function notifyPeer(chat, sender, title, text, data = {}) {
    const target =
      sender === 'student'
        ? `trainer:${chat.trainer_id}`
        : clientUserKey(chat)
    createNotification(db, target, 'message', title, text, {
      action: 'chat',
      chatId: chat.id,
      ...data,
    })
  }

  app.disable('x-powered-by')
  app.use(express.json({ limit: '1mb' }))

  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', req.headers.origin || '*')
    res.header('Vary', 'Origin')
    res.header('Access-Control-Allow-Headers', 'Content-Type')
    res.header('Access-Control-Allow-Methods', 'GET, PUT, DELETE, OPTIONS')
    if (req.method === 'OPTIONS') {
      res.sendStatus(204)
      return
    }
    next()
  })

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true })
  })

  app.get('/api/state', (_req, res) => {
    res.json(getState(db))
  })

  app.get('/api/days/:date', (req, res) => {
    const date = validateDateKey(req.params.date)
    const day = getDay(db, date)
    if (!day) {
      throw new HttpError(404, 'День не найден')
    }
    res.json({ date, ...day })
  })

  app.put('/api/days/:date', (req, res) => {
    const date = validateDateKey(req.params.date)
    const day = validateDayPayload(req.body)
    res.json({ date, ...saveDay(db, date, day) })
  })

  app.delete('/api/days/:date', (req, res) => {
    const date = validateDateKey(req.params.date)
    const removed = deleteDay(db, date)
    if (!removed) {
      throw new HttpError(404, 'День не найден')
    }
    res.status(204).end()
  })

  app.get('/api/settings', (_req, res) => {
    res.json(getSettings(db))
  })

  app.put('/api/settings', (req, res) => {
    const theme = validateTheme(req.body)
    res.json(saveTheme(db, theme))
  })

  app.get('/api/trainers', (_req, res) => {
    res.json(listTrainers(db))
  })

  app.post('/api/trainers', (req, res) => {
    const data = validateTrainerPayload(req.body)
    const trainer = createTrainer(db, data)
    res.status(201).json(trainer)
  })

  app.get('/api/trainers/:id', (req, res) => {
    const trainer = getTrainer(db, req.params.id)
    if (!trainer) throw new HttpError(404, 'Тренер не найден')
    res.json(trainer)
  })

  app.put('/api/trainers/:id', (req, res) => {
    const existing = getTrainer(db, req.params.id)
    if (!existing) throw new HttpError(404, 'Тренер не найден')
    const data = validateTrainerPayload(req.body)
    const trainer = updateTrainer(db, req.params.id, {
      ...data,
      ownerId: data.ownerId || existing.ownerId,
    })
    res.json(trainer)
  })

  app.post('/api/trainers/:id/promote', (req, res) => {
    const existing = getTrainer(db, req.params.id)
    if (!existing) throw new HttpError(404, 'Тренер не найден')
    const plan = validatePromotePayload(req.body)
    const trainer = promoteTrainer(db, req.params.id, plan)
    res.json(trainer)
  })

  app.post('/api/trainers/:id/reviews', (req, res) => {
    const existing = getTrainer(db, req.params.id)
    if (!existing) throw new HttpError(404, 'Тренер не найден')
    const data = validateReviewPayload(req.body)
    const hire = db
      .prepare(
        "SELECT id FROM escrow_deals WHERE hirer_id = ? AND trainer_id = ? AND status <> 'refunded' LIMIT 1",
      )
      .get(data.authorId, req.params.id)
    if (!hire) {
      throw new HttpError(
        403,
        'Оставлять отзыв могут только клиенты, которые наняли этого тренера',
      )
    }
    const result = addTrainerReview(db, req.params.id, data)
    if (result.error === 'duplicate') {
      throw new HttpError(409, 'Вы уже оставляли отзыв этому тренеру')
    }
    if (result.error === 'not_found' || !result.trainer) {
      throw new HttpError(404, 'Тренер не найден')
    }
    res.status(201).json(result)
  })

  app.post('/api/auth/register', (req, res) => {
    const data = validateRegisterPayload(req.body)
    const result = registerUser(db, data)
    if (result.error === 'email_exists') {
      throw new HttpError(409, 'Пользователь с таким email уже существует')
    }
    if (!result.user) throw new HttpError(500, 'Не удалось создать аккаунт')
    const token = createSession(db, result.user.user.id)
    res.status(201).json({ token, ...result.user })
  })

  app.post('/api/auth/login', (req, res) => {
    const data = validateLoginPayload(req.body)
    const result = authenticateUser(db, data.email, data.password)
    if (result.error === 'invalid_credentials' || !result.user) {
      throw new HttpError(401, 'Неверный email или пароль')
    }
    const token = createSession(db, result.user.user.id)
    res.json({ token, ...result.user })
  })

  app.post('/api/auth/logout', (req, res) => {
    deleteSession(db, getBearerToken(req))
    res.json({ ok: true })
  })

  app.get('/api/auth/me', (req, res) => {
    const user = requireAuthUser(req)
    res.json(getUserPayload(db, user.id))
  })

  app.put('/api/auth/me', (req, res) => {
    const user = requireAuthUser(req)
    const data = validateProfileUpdatePayload(req.body)
    if (data.trainerId) {
      const trainer = getTrainer(db, data.trainerId)
      if (trainer) {
        data.trainerName = trainer.name
        data.trainerColor = trainer.color
        data.trainerColor2 = trainer.color2
      } else {
        data.trainerId = ''
      }
    }
    const payload = updateUserProfile(db, user.id, data)
    if (!payload) throw new HttpError(404, 'Пользователь не найден')
    res.json(payload)
  })

  app.post(
    '/api/portfolio-images',
    express.raw({ type: () => true, limit: '12mb' }),
    (req, res) => {
      const mimeType = String(req.headers['content-type'] ?? '')
        .split(';')[0]
        .trim()
        .toLowerCase()
      const extMap = {
        'image/png': '.png',
        'image/jpeg': '.jpg',
        'image/jpg': '.jpg',
        'image/webp': '.webp',
        'image/gif': '.gif',
      }
      const ext = extMap[mimeType]
      if (!ext) throw new HttpError(400, 'Поддерживаются изображения PNG, JPG, WEBP или GIF')
      const buffer = req.body
      if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
        throw new HttpError(400, 'Пустой файл изображения')
      }
      fs.mkdirSync(portfolioDir, { recursive: true })
      const fileName = `${crypto.randomUUID()}${ext}`
      fs.writeFileSync(path.join(portfolioDir, fileName), buffer)
      res.status(201).json({ url: `/api/portfolio-images/${fileName}` })
    },
  )

  app.get('/api/portfolio-images/:name', (req, res) => {
    const name = String(req.params.name || '')
    if (!/^[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp|gif)$/i.test(name)) {
      throw new HttpError(400, 'Некорректное имя файла')
    }
    const filePath = path.join(portfolioDir, name)
    if (!fs.existsSync(filePath)) throw new HttpError(404, 'Файл не найден')
    res.sendFile(path.resolve(filePath))
  })

  app.get('/api/support/ticket', (req, res) => {
    const userKey =
      typeof req.query.userKey === 'string' ? req.query.userKey : ''
    if (!userKey) throw new HttpError(400, 'Укажите userKey')
    res.json(getSupportTicketForUser(db, userKey))
  })

  app.post('/api/support/messages', (req, res) => {
    const data = validateSupportMessagePayload(req.body)
    const ticket = ensureSupportTicket(db, data)
    if (!ticket) throw new HttpError(500, 'Не удалось создать обращение')
    addSupportMessage(db, ticket.id, 'user', data.text)
    res.status(201).json(getSupportTicketById(db, ticket.id))
  })

  app.get('/api/support/tickets', (_req, res) => {
    res.json(listSupportTickets(db))
  })

  app.get('/api/support/tickets/:id', (req, res) => {
    const ticket = getSupportTicketById(db, req.params.id)
    if (!ticket) throw new HttpError(404, 'Обращение не найдено')
    res.json(ticket)
  })

  app.post('/api/support/tickets/:id/messages', (req, res) => {
    const ticket = getSupportTicketById(db, req.params.id)
    if (!ticket) throw new HttpError(404, 'Обращение не найдено')
    const data = validateSupportReplyPayload(req.body)
    addSupportMessage(db, ticket.id, data.sender, data.text)
    if (data.sender === 'support') {
      createNotification(db, ticket.userKey, 'support', 'Ответ поддержки', data.text.slice(0, 140), {
        action: 'support',
      })
    }
    res.status(201).json(getSupportTicketById(db, ticket.id))
  })

  app.get('/api/support/contacts', (_req, res) => {
    res.json(listSupportContacts(db))
  })

  app.post('/api/support/outbound', (req, res) => {
    const data = validateSupportMessagePayload(req.body)
    const ticket = ensureSupportTicket(db, data)
    if (!ticket) throw new HttpError(500, 'Не удалось создать обращение')
    addSupportMessage(db, ticket.id, 'support', data.text)
    res.status(201).json(getSupportTicketById(db, ticket.id))
  })

  app.get('/api/loyalty', (req, res) => {
    const trainerId =
      typeof req.query.trainerId === 'string' ? req.query.trainerId : ''
    if (!trainerId) throw new HttpError(400, 'Укажите trainerId')
    const loyalty = getTrainerLoyalty(db, trainerId)
    if (!loyalty) throw new HttpError(404, 'Тренер не найден')
    res.json(loyalty)
  })

  app.get('/api/sanctions', (req, res) => {
    const companyId =
      typeof req.query.companyId === 'string' ? req.query.companyId : ''
    if (!companyId) throw new HttpError(400, 'Укажите companyId')
    res.json(listCompanySanctions(db, companyId))
  })

  app.post('/api/sanctions/company', (req, res) => {
    const data = validateSanctionPayload(req.body)
    const sanction = createCompanySanction(db, data)
    res.status(201).json(sanction)
  })

  app.post('/api/workouts/share', (req, res) => {
    const data = validateWorkoutSharePayload(req.body)
    const trainer = getTrainer(db, data.trainerId)
    if (!trainer) throw new HttpError(404, 'Тренер не найден')
    const hirerId = `${
      data.clientKind === 'company' ? 'company' : 'student'
    }:${data.studentId}`
    const hire = db
      .prepare(
        "SELECT id FROM escrow_deals WHERE hirer_id = ? AND trainer_id = ? AND status <> 'refunded' LIMIT 1",
      )
      .get(hirerId, data.trainerId)
    if (!hire) {
      throw new HttpError(
        400,
        'Сначала наймите этого тренера, чтобы делиться с ним результатами тренировок',
      )
    }
    const chat = ensureChat(db, {
      studentId: data.studentId,
      studentName: data.studentName,
      trainerId: data.trainerId,
      clientKind: data.clientKind,
    })
    if (!chat) throw new HttpError(500, 'Не удалось открыть чат')
    const payload = JSON.stringify({
      title: data.title,
      type: data.type,
      duration: data.duration,
      dayKey: data.dayKey,
      exercises: data.exercises,
      comment: data.comment,
    })
    const summary = `Результат тренировки: ${data.title}${
      data.duration > 0 ? ` · ${data.duration} мин` : ''
    }`
    const message = addMessage(
      db,
      chat.id,
      'student',
      summary,
      'workout_result',
      '',
      payload,
    )
    createNotification(
      db,
      `trainer:${trainer.id}`,
      'workout',
      'Ученик поделился тренировкой',
      `${data.studentName}: ${summary}`,
      { action: 'chat', chatId: chat.id },
    )
    res.status(201).json({ chatId: chat.id, message })
  })

  app.get('/api/wallet', (req, res) => {
    const ownerId = typeof req.query.ownerId === 'string' ? req.query.ownerId : ''
    if (!ownerId) throw new HttpError(400, 'Укажите ownerId')
    res.json(getWallet(db, ownerId))
  })

  app.post('/api/wallet/topup', (req, res) => {
    const { ownerId, ownerName, amount } = validateWalletTopup(req.body)
    res.json(topUpWallet(db, ownerId, ownerName, amount))
  })

  app.get('/api/escrow', (req, res) => {
    const hirerId = typeof req.query.hirerId === 'string' ? req.query.hirerId : ''
    if (!hirerId) throw new HttpError(400, 'Укажите hirerId')
    res.json(listEscrowForHirer(db, hirerId))
  })

  app.post('/api/escrow/:id/submit', (req, res) => {
    const deal = getEscrowDeal(db, req.params.id)
    if (!deal) throw new HttpError(404, 'Сделка не найдена')
    const trainerId = validateEscrowActor(req.body, 'trainerId')
    if (deal.trainerId !== trainerId) {
      throw new HttpError(403, 'Только тренер может отметить работу выполненной')
    }
    if (countRecordingsForChat(db, deal.chatId) === 0) {
      throw new HttpError(
        400,
        'Запишите онлайн-тренировку во время звонка — запись нужна как подтверждение проведённого занятия.',
      )
    }
    const result = submitEscrowDeal(db, deal.id)
    if (result.error === 'invalid_state') {
      throw new HttpError(400, 'Сделка уже завершена')
    }
    if (!result.deal) throw new HttpError(404, 'Сделка не найдена')
    addMessage(
      db,
      deal.chatId,
      'trainer',
      'Тренер отметил работу выполненной. Заказчику нужно подтвердить выполнение, чтобы разблокировать оплату.',
      'system',
    )
    createNotification(
      db,
      deal.hirerId,
      'escrow',
      'Работа отмечена выполненной',
      'Подтвердите выполнение в чате, чтобы разблокировать оплату.',
      { action: 'chat', chatId: deal.chatId },
    )
    res.json(result.deal)
  })

  app.post('/api/escrow/:id/release', (req, res) => {
    const deal = getEscrowDeal(db, req.params.id)
    if (!deal) throw new HttpError(404, 'Сделка не найдена')
    const actorId = validateEscrowActor(req.body)
    if (deal.hirerId !== actorId) {
      throw new HttpError(403, 'Только заказчик может подтвердить выполнение')
    }
    const result = releaseEscrowDeal(db, deal.id)
    if (result.error === 'invalid_state') {
      throw new HttpError(400, 'Средства уже возвращены')
    }
    if (!result.deal) throw new HttpError(404, 'Сделка не найдена')
    const amountText = new Intl.NumberFormat('ru-RU').format(deal.amount)
    addMessage(
      db,
      deal.chatId,
      'student',
      `Работа подтверждена. Оплата ${amountText} ₽ разблокирована и переведена тренеру.`,
      'system',
    )
    createNotification(
      db,
      `trainer:${deal.trainerId}`,
      'escrow',
      'Оплата разблокирована',
      `Заказчик подтвердил работу. Начислено ${amountText} ₽.`,
      { action: 'chat', chatId: deal.chatId },
    )
    res.json(result.deal)
  })

  app.post('/api/escrow/:id/refund', (req, res) => {
    const deal = getEscrowDeal(db, req.params.id)
    if (!deal) throw new HttpError(404, 'Сделка не найдена')
    const actorId = validateEscrowActor(req.body)
    if (deal.hirerId !== actorId) {
      throw new HttpError(403, 'Только заказчик может вернуть средства')
    }
    const result = refundEscrowDeal(db, deal.id)
    if (result.error === 'invalid_state') {
      throw new HttpError(400, 'Оплата уже переведена тренеру')
    }
    if (!result.deal) throw new HttpError(404, 'Сделка не найдена')
    const amountText = new Intl.NumberFormat('ru-RU').format(deal.amount)
    addMessage(
      db,
      deal.chatId,
      'student',
      `Средства ${amountText} ₽ возвращены заказчику. Сделка отменена.`,
      'system',
    )
    createNotification(
      db,
      `trainer:${deal.trainerId}`,
      'escrow',
      'Сделка отменена',
      `Заказчик вернул ${amountText} ₽.`,
      { action: 'chat', chatId: deal.chatId },
    )
    res.json(result.deal)
  })

  app.get('/api/chats', (req, res) => {
    const studentId = typeof req.query.studentId === 'string' ? req.query.studentId : ''
    const trainerId = typeof req.query.trainerId === 'string' ? req.query.trainerId : ''
    if (studentId) {
      res.json(listChatsForStudent(db, studentId))
      return
    }
    if (trainerId) {
      res.json(listChatsForTrainer(db, trainerId))
      return
    }
    throw new HttpError(400, 'Укажите studentId или trainerId')
  })

  app.get('/api/chats/:id', (req, res) => {
    const details = getChatDetails(db, req.params.id)
    if (!details) throw new HttpError(404, 'Чат не найден')
    res.json(details)
  })

  app.post('/api/chats', (req, res) => {
    const data = validateChatCreate(req.body)
    const trainer = getTrainer(db, data.trainerId)
    if (!trainer) throw new HttpError(404, 'Тренер не найден')
    const isCompany = data.clientKind === 'company'
    const hirerId = `${isCompany ? 'company' : 'student'}:${data.studentId}`
    if (isCompany) {
      const sanction = getActiveCompanySanction(db, data.studentId)
      if (sanction) {
        throw new HttpError(
          403,
          `Компания заблокирована. Штраф: ${new Intl.NumberFormat('ru-RU').format(sanction.fine)} ₽, возмещение морального и физического ущерба: ${new Intl.NumberFormat('ru-RU').format(sanction.damages)} ₽ — безотлагательно.`,
        )
      }
      if (data.price > 0) {
        if (data.price < 1000) {
          throw new HttpError(
            400,
            'Компания должна указать реальную сумму оплаты не менее 1 000 ₽ — чётко и ясно.',
          )
        }
        if (!data.honestyConfirmed) {
          throw new HttpError(
            400,
            'Подтвердите реальную сумму оплаты. За сокрытие или обман — бан компании и штраф от 1 000 000 до 10 000 000 ₽ с безотлагательным возмещением ущерба.',
          )
        }
        if (data.declaration.length < 5) {
          throw new HttpError(
            400,
            'Опишите условия и сроки оплаты чётко и ясно (минимум 5 символов).',
          )
        }
        if (!data.policyAccepted) {
          throw new HttpError(
            400,
            'Компания обязана ознакомиться с уведомлением по ст. 5.2 Регламента «Денник»: выплата производится сразу, отказ и возражения не допускаются, иначе штраф увеличивается в 15 раз.',
          )
        }
      }
    }
    if (data.price > 0) {
      const wallet = getWallet(db, hirerId, data.studentName)
      if (wallet.balance < data.price) {
        throw new HttpError(
          400,
          'Недостаточно средств на балансе. Пополните кошелёк, чтобы средства удерживались в эскроу.',
        )
      }
    }
    const chat = ensureChat(db, {
      studentId: data.studentId,
      studentName: data.studentName,
      trainerId: data.trainerId,
      clientKind: data.clientKind,
    })
    if (!chat) throw new HttpError(500, 'Не удалось создать чат')
    if (data.plan && data.price > 0) {
      createHire(db, {
        chatId: chat.id,
        studentId: data.studentId,
        trainerId: data.trainerId,
        plan: data.plan,
        price: data.price,
      })
    }
    if (data.message) {
      addMessage(db, chat.id, 'student', data.message, 'text')
    }
    if (data.price > 0) {
      const escrowTitle =
        data.plan ||
        (isCompany ? 'Найм сотрудника' : 'Онлайн-тренировка')
      try {
        createEscrowDeal(db, {
          chatId: chat.id,
          hirerId,
          hirerName: data.studentName,
          hirerKind: data.clientKind,
          trainerId: trainer.id,
          title: escrowTitle,
          amount: data.price,
          honestyConfirmed: data.honestyConfirmed,
          declaration: data.declaration,
        })
      } catch (error) {
        if (error?.code === 'INSUFFICIENT_FUNDS') {
          throw new HttpError(
            400,
            'Недостаточно средств на балансе. Пополните кошелёк.',
          )
        }
        throw error
      }
      const amountText = new Intl.NumberFormat('ru-RU').format(data.price)
      addMessage(
        db,
        chat.id,
        'student',
        `Оплата ${amountText} ₽ удерживается в эскроу до подтверждения выполнения работ.`,
        'system',
      )
      if (isCompany && data.price > trainer.price * 10) {
        const bonus = Math.round(data.price * 0.05)
        addBonus(db, `trainer:${trainer.id}`, trainer.name, bonus)
        promoteTrainer(db, trainer.id, 'premium')
        const bonusText = new Intl.NumberFormat('ru-RU').format(bonus)
        addMessage(
          db,
          chat.id,
          'student',
          `Оплата труда выше тарифа: тренеру начислено ${bonusText} бонусов, включено максимальное продвижение «Премиум» и ежемесячная скидка в магазине по программе лояльности.`,
          'system',
        )
      }
    }
    createNotification(
      db,
      `trainer:${trainer.id}`,
      'chat',
      isCompany ? 'Новый заказ компании' : 'Новый клиент',
      `${data.studentName}${data.plan ? ` · ${data.plan}` : ''}${data.price > 0 ? ` · ${new Intl.NumberFormat('ru-RU').format(data.price)} ₽` : ''}`,
      { action: 'chat', chatId: chat.id },
    )
    res.status(201).json(getChatDetails(db, chat.id))
  })

  app.post(
    '/api/chats/:id/recordings',
    express.raw({ type: () => true, limit: '50mb' }),
    (req, res) => {
      const chat = getChatRow(db, req.params.id)
      if (!chat) throw new HttpError(404, 'Чат не найден')
      const mimeType = String(req.headers['content-type'] ?? '')
        .split(';')[0]
        .trim()
      if (!/^(audio|video)\//.test(mimeType)) {
        throw new HttpError(400, 'Поддерживаются только аудио- и видеозаписи')
      }
      const buffer = req.body
      if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
        throw new HttpError(400, 'Пустая запись')
      }
      const uploader = req.query.uploader === 'trainer' ? 'trainer' : 'student'
      const isVoice = req.query.kind === 'voice'
      const title =
        typeof req.query.title === 'string' && req.query.title.trim()
          ? req.query.title.trim().slice(0, 120)
          : isVoice
            ? 'Голосовое сообщение'
            : 'Запись онлайн-тренировки'
      const durationMs = Math.max(
        0,
        Math.min(24 * 3600 * 1000, Number(req.query.duration) || 0),
      )
      const id = crypto.randomUUID()
      const ext = mimeType.includes('mp4')
        ? '.mp4'
        : mimeType.includes('ogg')
          ? '.ogg'
          : '.webm'
      const fileName = `${id}${ext}`
      fs.mkdirSync(recordingsDir, { recursive: true })
      fs.writeFileSync(path.join(recordingsDir, fileName), buffer)
      const kind = isVoice ? 'voice' : 'recording'
      const recording = createRecording(db, {
        id,
        chatId: chat.id,
        uploader,
        title,
        mimeType,
        fileName,
        size: buffer.length,
        durationMs: Math.round(durationMs),
        kind,
      })
      addMessage(db, chat.id, uploader, title, kind, recording.id)
      notifyPeer(
        chat,
        uploader,
        isVoice ? 'Новое голосовое сообщение' : 'Новая запись тренировки',
        title,
        { recordingId: recording.id },
      )
      res.status(201).json(recording)
    },
  )

  app.get('/api/recordings/:id', (req, res) => {
    const recording = getRecording(db, req.params.id)
    if (!recording) throw new HttpError(404, 'Запись не найдена')
    const filePath = path.join(recordingsDir, path.basename(recording.fileName))
    if (!fs.existsSync(filePath)) {
      throw new HttpError(404, 'Файл записи не найден')
    }
    res.setHeader('Content-Type', recording.mimeType)
    res.setHeader(
      'Content-Disposition',
      `inline; filename="recording${path.extname(recording.fileName)}"`,
    )
    res.sendFile(filePath)
  })

  app.post('/api/chats/:id/messages', (req, res) => {
    const chat = getChatRow(db, req.params.id)
    if (!chat) throw new HttpError(404, 'Чат не найден')
    const { sender, text } = validateMessagePayload(req.body)
    const message = addMessage(db, chat.id, sender, text, 'text')
    notifyPeer(chat, sender, 'Новое сообщение', text.slice(0, 140))
    res.status(201).json(message)
  })

  app.post('/api/chats/:id/read', (req, res) => {
    const chat = getChatRow(db, req.params.id)
    if (!chat) throw new HttpError(404, 'Чат не найден')
    const role = validateReadPayload(req.body)
    markChatRead(db, chat.id, role)
    res.json({ ok: true })
  })

  app.get('/api/ads', (req, res) => {
    const placement =
      typeof req.query.placement === 'string' ? req.query.placement : ''
    res.json(listAds(db, placement))
  })

  app.get('/api/products', (_req, res) => {
    res.json(listProducts(db))
  })

  app.get('/api/products/:id', (req, res) => {
    const product = getProduct(db, req.params.id)
    if (!product) throw new HttpError(404, 'Товар не найден')
    res.json(product)
  })

  app.get('/api/orders', (req, res) => {
    const ownerId = typeof req.query.ownerId === 'string' ? req.query.ownerId : ''
    if (!ownerId) throw new HttpError(400, 'Укажите ownerId')
    res.json(listOrdersForOwner(db, ownerId))
  })

  app.post('/api/orders', (req, res) => {
    const data = validateOrderPayload(req.body)
    const product = getProduct(db, data.productId)
    if (!product) throw new HttpError(404, 'Товар не найден')
    const result = createOrder(db, data)
    if (result.error === 'insufficient_funds') {
      throw new HttpError(
        400,
        'Недостаточно средств на балансе. Пополните кошелёк.',
      )
    }
    if (result.error === 'insufficient_bonus') {
      throw new HttpError(
        400,
        'Недостаточно бонусных баллов для бесплатной покупки.',
      )
    }
    if (result.error || !result.order || !result.wallet) {
      throw new HttpError(500, 'Не удалось оформить заказ')
    }
    createNotification(
      db,
      data.ownerId,
      'order',
      'Заказ оформлен',
      `${result.order.productName} · ${new Intl.NumberFormat('ru-RU').format(result.order.amount)} ₽`,
      { action: 'store', orderId: result.order.id },
    )
    res.status(201).json(result)
  })

  app.get('/api/banks', (_req, res) => {
    res.json(TEST_BANKS)
  })

  app.get('/api/wallet/cards', (req, res) => {
    const user = requireAuthUser(req)
    res.json(listUserCards(db, user.id))
  })

  app.post('/api/wallet/cards', (req, res) => {
    const user = requireAuthUser(req)
    const data = validateCardPayload(req.body)
    const card = addUserCard(db, user.id, data)
    res.status(201).json(card)
  })

  app.post('/api/wallet/cards/:id/reveal', (req, res) => {
    const user = requireAuthUser(req)
    const row = getOwnedCardRow(db, user.id, req.params.id)
    if (!row) throw new HttpError(404, 'Карта не найдена')
    res.json({
      id: row.id,
      number: revealCardNumber(row),
      holder: row.holder,
      expiry: row.expiry,
      bankName: row.bank_name,
    })
  })

  app.delete('/api/wallet/cards/:id', (req, res) => {
    const user = requireAuthUser(req)
    const removed = deleteUserCard(db, user.id, req.params.id)
    if (!removed) throw new HttpError(404, 'Карта не найдена')
    res.json({ ok: true })
  })

  app.post('/api/wallet/topup-card', (req, res) => {
    const data = validateCardTopupPayload(req.body)
    const token = getBearerToken(req)
    const authUser = getSessionUser(db, token)
    let cardId = data.cardId
    let bankId = data.bankId
    let bankName = data.bankName
    let last4 = data.card ? data.card.number.slice(-4) : ''
    let savedCard = null

    if (cardId) {
      if (!authUser) {
        throw new HttpError(401, 'Требуется вход в личный кабинет')
      }
      const row = getOwnedCardRow(db, authUser.id, cardId)
      if (!row) throw new HttpError(404, 'Карта не найдена')
      const number = revealCardNumber(row)
      last4 = row.last4 || number.slice(-4)
      bankId = row.bank_id
      bankName = row.bank_name
    } else if (data.card) {
      if (data.saveCard) {
        if (!authUser) {
          throw new HttpError(
            401,
            'Войдите в личный кабинет, чтобы сохранить реквизиты карты',
          )
        }
        savedCard = addUserCard(db, authUser.id, data.card)
        cardId = savedCard.id
      }
      bankId = data.card.bankId
      bankName = data.card.bankName
      last4 = data.card.number.slice(-4)
    }

    const result = topUpWithCard(db, {
      ownerId: data.ownerId,
      ownerName: data.ownerName,
      amount: data.amount,
      bankId,
      bankName,
      last4,
    })
    res.json({
      ...result,
      payment: { ...result.payment, cardId },
      card: savedCard,
    })
  })

  app.get('/api/wallet/topups', (req, res) => {
    const ownerId = typeof req.query.ownerId === 'string' ? req.query.ownerId : ''
    if (!ownerId) throw new HttpError(400, 'Укажите ownerId')
    res.json(listCardTopups(db, ownerId))
  })

  app.get('/api/notifications', (req, res) => {
    const userKey =
      typeof req.query.userKey === 'string' ? req.query.userKey : ''
    if (!userKey) throw new HttpError(400, 'Укажите userKey')
    res.json(listNotifications(db, userKey))
  })

  app.post('/api/notifications/:id/read', (req, res) => {
    const userKey =
      typeof req.body?.userKey === 'string' ? req.body.userKey.trim() : ''
    if (!userKey) throw new HttpError(400, 'Укажите userKey')
    const updated = markNotificationRead(db, req.params.id, userKey)
    res.json({ ok: true, updated })
  })

  app.post('/api/notifications/read-all', (req, res) => {
    const userKey =
      typeof req.body?.userKey === 'string' ? req.body.userKey.trim() : ''
    if (!userKey) throw new HttpError(400, 'Укажите userKey')
    markAllNotificationsRead(db, userKey)
    res.json({ ok: true })
  })

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Маршрут API не найден' })
  })

  if (serveStatic && fs.existsSync(staticDir)) {
    app.use(express.static(staticDir))
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) {
        next()
        return
      }
      res.sendFile(path.join(staticDir, 'index.html'))
    })
  }

  app.use((err, _req, res, next) => {
    if (res.headersSent) {
      next(err)
      return
    }
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message })
      return
    }
    if (err?.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Некорректный JSON в теле запроса' })
      return
    }
    if (err?.type === 'entity.too.large') {
      res.status(413).json({ error: 'Слишком большой запрос' })
      return
    }
    console.error('[api] Внутренняя ошибка:', err)
    res.status(500).json({ error: 'Внутренняя ошибка сервера' })
  })

  return { app, db }
}
