import type { DayData, DaysMap, Theme } from './types'

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? ''

export interface ServerState {
  days: DaysMap
  theme: Theme
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    })
  } catch {
    throw new Error('Не удалось подключиться к серверу')
  }

  if (!response.ok) {
    let message = `Ошибка сервера (${response.status})`
    try {
      const data = (await response.json()) as { error?: string }
      if (data?.error) message = data.error
    } catch {
      // ignore non-JSON error bodies
    }
    throw new Error(message)
  }

  const contentType = response.headers.get('content-type') ?? ''
  if (!contentType.includes('application/json')) {
    throw new Error('API вернул неожиданный ответ')
  }

  return (await response.json()) as T
}

export function fetchState(): Promise<ServerState> {
  return request<ServerState>('/api/state')
}

export function saveDay(date: string, day: DayData): Promise<DayData> {
  return request<DayData>(`/api/days/${date}`, {
    method: 'PUT',
    body: JSON.stringify(day),
  })
}

export function saveDayKeepalive(date: string, day: DayData): void {
  try {
    void fetch(`${API_BASE}/api/days/${date}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(day),
      keepalive: true,
    }).catch(() => {})
  } catch {
    // ignore unload errors
  }
}

export function deleteDay(date: string): Promise<void> {
  return request<void>(`/api/days/${date}`, { method: 'DELETE' })
}

export function saveTheme(theme: Theme): Promise<{ theme: Theme }> {
  return request<{ theme: Theme }>('/api/settings', {
    method: 'PUT',
    body: JSON.stringify({ theme }),
  })
}

export interface TrainerReview {
  id?: string
  authorId?: string
  author: string
  rating: number
  text: string
  createdAt?: number
}

export interface TrainerPortfolioItem {
  id: string
  title: string
  description: string
  result: string
  image?: string
}

export interface Trainer {
  id: string
  name: string
  title: string
  specialties: string[]
  city: string
  price: number
  rating: number
  reviewsCount: number
  experienceYears: number
  bio: string
  tags: string[]
  color: string
  color2: string
  verified: boolean
  reviews: TrainerReview[]
  ownerId: string
  portfolio: TrainerPortfolioItem[]
  promoted: boolean
  promotionPlan: string
}

export interface TrainerInput {
  name: string
  title: string
  specialties: string[]
  city: string
  price: number
  experienceYears: number
  bio: string
  tags: string[]
  color: string
  color2: string
  portfolio: TrainerPortfolioItem[]
  ownerId?: string
}

export type MessageSender = 'student' | 'trainer'
export type MessageKind =
  | 'text'
  | 'call_audio'
  | 'call_video'
  | 'system'
  | 'recording'
  | 'voice'
  | 'workout_result'

export interface ChatMessage {
  id: string
  chatId: string
  sender: MessageSender
  text: string
  kind: MessageKind
  recordingId?: string
  payload?: string
  createdAt: number
}

export interface ChatSummary {
  id: string
  studentId: string
  studentName: string
  clientKind: 'student' | 'company'
  trainerId: string
  trainerName: string
  trainerTitle: string
  trainerColor: string
  trainerColor2: string
  lastMessage: string
  lastMessageKind: MessageKind
  lastMessageSender: MessageSender | ''
  lastMessageAt: number
  unread: number
  createdAt: number
  updatedAt: number
}

export type EscrowStatus = 'held' | 'awaiting_confirmation' | 'released' | 'refunded'

export interface EscrowDeal {
  id: string
  chatId: string
  hirerId: string
  hirerName: string
  hirerKind: 'student' | 'company'
  trainerId: string
  trainerName: string
  trainerTitle: string
  title: string
  amount: number
  status: EscrowStatus
  honestyConfirmed: boolean
  declaration: string
  createdAt: number
  updatedAt: number
  releasedAt: number | null
  refundedAt: number | null
}

export interface Recording {
  id: string
  chatId: string
  uploader: MessageSender
  title: string
  mimeType: string
  fileName: string
  size: number
  durationMs: number
  kind: 'recording' | 'voice'
  createdAt: number
  url: string
}

export interface ChatDetails {
  chat: ChatSummary
  trainer: Trainer
  messages: ChatMessage[]
  escrow: EscrowDeal[]
  recordings: Recording[]
}

export interface Wallet {
  ownerId: string
  ownerName: string
  balance: number
  bonusBalance: number
}

export interface TrainerLoyalty {
  trainerId: string
  active: boolean
  discountPercent: number
  bonusBalance: number
  qualifyingAmount: number
  threshold: number
  maxPromotion: boolean
  annualBonus: boolean
}

export interface SupportMessage {
  id: string
  ticketId: string
  sender: 'user' | 'support'
  text: string
  createdAt: number
}

export interface SupportTicket {
  id: string
  userKey: string
  userRole: 'client' | 'employee' | 'company'
  userName: string
  status: string
  createdAt: number
  updatedAt: number
  messages: SupportMessage[]
  lastMessage?: string
  lastSender?: 'user' | 'support' | ''
  lastMessageAt?: number
  messageCount?: number
}

export interface SupportContact {
  userKey: string
  userRole: 'client' | 'employee' | 'company'
  userName: string
  subtitle: string
}

export interface CreateChatInput {
  studentId: string
  studentName: string
  trainerId: string
  clientKind?: 'student' | 'company'
  plan?: string
  price?: number
  message?: string
  honestyConfirmed?: boolean
  policyAccepted?: boolean
  declaration?: string
}

export interface CompanySanction {
  id: string
  companyId: string
  companyName: string
  reason: string
  violationType: 'evasion' | 'refusal'
  multiplier: number
  fine: number
  damages: number
  status: string
  createdAt: number
  banned: boolean
}

export function fetchCompanySanctions(
  companyId: string,
): Promise<CompanySanction[]> {
  return request<CompanySanction[]>(
    `/api/sanctions?companyId=${encodeURIComponent(companyId)}`,
  )
}

export function reportCompanyViolation(input: {
  companyId: string
  companyName: string
  reason: string
  violationType?: 'evasion' | 'refusal'
}): Promise<CompanySanction> {
  return request<CompanySanction>('/api/sanctions/company', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function fetchTrainers(): Promise<Trainer[]> {
  return request<Trainer[]>('/api/trainers')
}

export function fetchChatsForStudent(studentId: string): Promise<ChatSummary[]> {
  return request<ChatSummary[]>(
    `/api/chats?studentId=${encodeURIComponent(studentId)}`,
  )
}

export function fetchChatsForTrainer(trainerId: string): Promise<ChatSummary[]> {
  return request<ChatSummary[]>(
    `/api/chats?trainerId=${encodeURIComponent(trainerId)}`,
  )
}

export function fetchChatDetails(chatId: string): Promise<ChatDetails> {
  return request<ChatDetails>(`/api/chats/${encodeURIComponent(chatId)}`)
}

export function createChat(input: CreateChatInput): Promise<ChatDetails> {
  return request<ChatDetails>('/api/chats', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function sendChatMessage(
  chatId: string,
  sender: MessageSender,
  text: string,
): Promise<ChatMessage> {
  return request<ChatMessage>(
    `/api/chats/${encodeURIComponent(chatId)}/messages`,
    {
      method: 'POST',
      body: JSON.stringify({ sender, text }),
    },
  )
}

export function markChatRead(
  chatId: string,
  role: MessageSender,
): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>(
    `/api/chats/${encodeURIComponent(chatId)}/read`,
    {
      method: 'POST',
      body: JSON.stringify({ role }),
    },
  )
}

export function createTrainer(input: TrainerInput): Promise<Trainer> {
  return request<Trainer>('/api/trainers', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function updateTrainer(
  id: string,
  input: TrainerInput,
): Promise<Trainer> {
  return request<Trainer>(`/api/trainers/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  })
}

export function promoteTrainer(id: string, plan: string): Promise<Trainer> {
  return request<Trainer>(
    `/api/trainers/${encodeURIComponent(id)}/promote`,
    {
      method: 'POST',
      body: JSON.stringify({ plan }),
    },
  )
}

export function fetchWallet(ownerId: string): Promise<Wallet> {
  return request<Wallet>(
    `/api/wallet?ownerId=${encodeURIComponent(ownerId)}`,
  )
}

export function topUpWallet(
  ownerId: string,
  ownerName: string,
  amount: number,
): Promise<Wallet> {
  return request<Wallet>('/api/wallet/topup', {
    method: 'POST',
    body: JSON.stringify({ ownerId, ownerName, amount }),
  })
}

export interface Bank {
  id: string
  name: string
  color: string
  short: string
}

export interface BankCard {
  id: string
  bankId: string
  bankName: string
  holder: string
  expiry: string
  label: string
  last4: string
  number: string
  maskedNumber: string
  createdAt: number
}

export interface CardReveal {
  id: string
  number: string
  holder: string
  expiry: string
  bankName: string
}

export interface CardTopupPayment {
  id: string
  status: string
  amount: number
  bankId: string
  bankName: string
  last4: string
  cardId?: string
  createdAt: number
}

export interface CardTopupResult {
  wallet: Wallet
  payment: CardTopupPayment
  card?: BankCard | null
}

export function fetchBanks(): Promise<Bank[]> {
  return request<Bank[]>('/api/banks')
}

export function fetchWalletCards(token: string): Promise<BankCard[]> {
  return request<BankCard[]>('/api/wallet/cards', {
    headers: { Authorization: `Bearer ${token}` },
  })
}

export function addWalletCard(
  token: string,
  input: {
    bankId: string
    bankName: string
    holder: string
    number: string
    expiry: string
    label?: string
  },
): Promise<BankCard> {
  return request<BankCard>('/api/wallet/cards', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  })
}

export function revealWalletCard(
  token: string,
  cardId: string,
): Promise<CardReveal> {
  return request<CardReveal>(
    `/api/wallet/cards/${encodeURIComponent(cardId)}/reveal`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({}),
    },
  )
}

export function deleteWalletCard(
  token: string,
  cardId: string,
): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>(
    `/api/wallet/cards/${encodeURIComponent(cardId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    },
  )
}

export function topUpWalletWithCard(
  token: string | null,
  input: {
    ownerId: string
    ownerName: string
    amount: number
    bankId: string
    bankName: string
    cardId?: string
    number?: string
    holder?: string
    expiry?: string
    cvv?: string
    label?: string
    saveCard?: boolean
  },
): Promise<CardTopupResult> {
  return request<CardTopupResult>('/api/wallet/topup-card', {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: JSON.stringify(input),
  })
}

export interface NotificationItem {
  id: string
  userKey: string
  type: string
  title: string
  text: string
  data: Record<string, unknown>
  read: boolean
  createdAt: number
}

export interface NotificationsResponse {
  notifications: NotificationItem[]
  unreadCount: number
}

export function fetchNotifications(
  userKey: string,
): Promise<NotificationsResponse> {
  return request<NotificationsResponse>(
    `/api/notifications?userKey=${encodeURIComponent(userKey)}`,
  )
}

export function markNotificationRead(
  id: string,
  userKey: string,
): Promise<{ ok: boolean; updated: boolean }> {
  return request<{ ok: boolean; updated: boolean }>(
    `/api/notifications/${encodeURIComponent(id)}/read`,
    {
      method: 'POST',
      body: JSON.stringify({ userKey }),
    },
  )
}

export function markAllNotificationsRead(
  userKey: string,
): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>('/api/notifications/read-all', {
    method: 'POST',
    body: JSON.stringify({ userKey }),
  })
}

export function fetchEscrowForHirer(hirerId: string): Promise<EscrowDeal[]> {
  return request<EscrowDeal[]>(
    `/api/escrow?hirerId=${encodeURIComponent(hirerId)}`,
  )
}

export function submitEscrow(
  id: string,
  trainerId: string,
): Promise<EscrowDeal> {
  return request<EscrowDeal>(
    `/api/escrow/${encodeURIComponent(id)}/submit`,
    {
      method: 'POST',
      body: JSON.stringify({ trainerId }),
    },
  )
}

export function releaseEscrow(id: string, actorId: string): Promise<EscrowDeal> {
  return request<EscrowDeal>(
    `/api/escrow/${encodeURIComponent(id)}/release`,
    {
      method: 'POST',
      body: JSON.stringify({ actorId }),
    },
  )
}

export function refundEscrow(id: string, actorId: string): Promise<EscrowDeal> {
  return request<EscrowDeal>(
    `/api/escrow/${encodeURIComponent(id)}/refund`,
    {
      method: 'POST',
      body: JSON.stringify({ actorId }),
    },
  )
}

export interface Product {
  id: string
  name: string
  brand: string
  category: string
  price: number
  oldPrice: number
  rating: number
  reviewsCount: number
  description: string
  seller: string
  badge: string
  sponsored: boolean
  color: string
  color2: string
  tags: string[]
  image: string
}

export interface Order {
  id: string
  ownerId: string
  ownerName: string
  productId: string
  productName: string
  amount: number
  status: string
  paymentMethod?: 'wallet' | 'bonus'
  discountPercent?: number
  bonusUsed?: number
  createdAt: number
}

export interface Ad {
  id: string
  placement: string
  title: string
  subtitle: string
  cta: string
  category: string
  productId: string
  image: string
  color: string
  color2: string
}

export function fetchAds(placement: string): Promise<Ad[]> {
  return request<Ad[]>(`/api/ads?placement=${encodeURIComponent(placement)}`)
}

export interface AuthUser {
  id: string
  email: string
  name: string
  role: 'student' | 'trainer' | 'company'
}

export interface AuthResponse {
  token: string
  user: AuthUser
  profile: {
    mode: 'student' | 'trainer' | 'company'
    studentId: string
    studentName: string
    trainerId?: string
    trainerName?: string
    trainerColor?: string
    trainerColor2?: string
    companyId?: string
    companyName?: string
  }
}

async function authRequest<T>(
  path: string,
  init: RequestInit,
  token?: string,
): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init.headers ?? {}),
      },
    })
  } catch {
    throw new Error('Не удалось подключиться к серверу')
  }
  if (!response.ok) {
    let message = `Ошибка сервера (${response.status})`
    try {
      const data = (await response.json()) as { error?: string }
      if (data?.error) message = data.error
    } catch {
      // ignore
    }
    throw new Error(message)
  }
  return (await response.json()) as T
}

export function authRegister(input: {
  name: string
  email: string
  password: string
  role: 'student' | 'trainer' | 'company'
  companyName?: string
}): Promise<AuthResponse> {
  return authRequest<AuthResponse>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function authLogin(
  email: string,
  password: string,
): Promise<AuthResponse> {
  return authRequest<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
}

export function authMe(
  token: string,
): Promise<{ user: AuthUser; profile: AuthResponse['profile'] }> {
  return authRequest('/api/auth/me', { method: 'GET' }, token)
}

export function authLogout(token: string): Promise<{ ok: boolean }> {
  return authRequest('/api/auth/logout', { method: 'POST', body: '{}' }, token)
}

export function authUpdateProfile(
  token: string,
  profile: {
    mode: string
    studentName: string
    trainerId?: string
    trainerName?: string
    trainerColor?: string
    trainerColor2?: string
    companyName?: string
  },
): Promise<{ user: AuthUser; profile: AuthResponse['profile'] }> {
  return authRequest(
    '/api/auth/me',
    { method: 'PUT', body: JSON.stringify(profile) },
    token,
  )
}

export function submitTrainerReview(
  trainerId: string,
  input: {
    authorId: string
    authorName: string
    rating: number
    text: string
    confirmedReal: boolean
  },
): Promise<{ review: TrainerReview; trainer: Trainer }> {
  return request<{ review: TrainerReview; trainer: Trainer }>(
    `/api/trainers/${encodeURIComponent(trainerId)}/reviews`,
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  )
}

export async function uploadPortfolioImage(file: File): Promise<{ url: string }> {
  let response: Response
  try {
    response = await fetch(`${API_BASE}/api/portfolio-images`, {
      method: 'POST',
      headers: { 'Content-Type': file.type || 'image/jpeg' },
      body: file,
    })
  } catch {
    throw new Error('Не удалось загрузить изображение')
  }
  if (!response.ok) {
    let message = `Ошибка загрузки изображения (${response.status})`
    try {
      const data = (await response.json()) as { error?: string }
      if (data?.error) message = data.error
    } catch {
      // ignore
    }
    throw new Error(message)
  }
  return (await response.json()) as { url: string }
}

export function shareWorkoutResult(input: {
  studentId: string
  studentName: string
  clientKind: 'student' | 'company'
  trainerId: string
  title: string
  type: string
  duration: number
  dayKey: string
  comment: string
  exercises: { name: string; sets: string; reps: string; weight: string }[]
}): Promise<{ chatId: string; message: ChatMessage }> {
  return request<{ chatId: string; message: ChatMessage }>(
    '/api/workouts/share',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  )
}

export function fetchProducts(): Promise<Product[]> {
  return request<Product[]>('/api/products')
}

export function fetchOrders(ownerId: string): Promise<Order[]> {
  return request<Order[]>(
    `/api/orders?ownerId=${encodeURIComponent(ownerId)}`,
  )
}

export function createOrder(
  ownerId: string,
  ownerName: string,
  productId: string,
  useBonus = false,
): Promise<{ order: Order; wallet: Wallet }> {
  return request<{ order: Order; wallet: Wallet }>('/api/orders', {
    method: 'POST',
    body: JSON.stringify({ ownerId, ownerName, productId, useBonus }),
  })
}

export function fetchLoyalty(trainerId: string): Promise<TrainerLoyalty> {
  return request<TrainerLoyalty>(
    `/api/loyalty?trainerId=${encodeURIComponent(trainerId)}`,
  )
}

export function fetchSupportTicketForUser(
  userKey: string,
): Promise<SupportTicket | null> {
  return request<SupportTicket | null>(
    `/api/support/ticket?userKey=${encodeURIComponent(userKey)}`,
  )
}

export function sendSupportMessage(input: {
  userKey: string
  userRole: 'client' | 'employee' | 'company'
  userName: string
  text: string
}): Promise<SupportTicket> {
  return request<SupportTicket>('/api/support/messages', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function fetchSupportTickets(): Promise<SupportTicket[]> {
  return request<SupportTicket[]>('/api/support/tickets')
}

export function fetchSupportTicket(ticketId: string): Promise<SupportTicket> {
  return request<SupportTicket>(
    `/api/support/tickets/${encodeURIComponent(ticketId)}`,
  )
}

export function sendSupportReply(
  ticketId: string,
  sender: 'user' | 'support',
  text: string,
): Promise<SupportTicket> {
  return request<SupportTicket>(
    `/api/support/tickets/${encodeURIComponent(ticketId)}/messages`,
    {
      method: 'POST',
      body: JSON.stringify({ sender, text }),
    },
  )
}

export function fetchSupportContacts(): Promise<SupportContact[]> {
  return request<SupportContact[]>('/api/support/contacts')
}

export function sendSupportOutbound(input: {
  userKey: string
  userRole: 'client' | 'employee' | 'company'
  userName: string
  text: string
}): Promise<SupportTicket> {
  return request<SupportTicket>('/api/support/outbound', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function uploadRecording(
  chatId: string,
  blob: Blob,
  meta: {
    uploader: MessageSender
    title: string
    durationMs: number
    kind?: 'recording' | 'voice'
  },
): Promise<Recording> {
  const params = new URLSearchParams({
    uploader: meta.uploader,
    title: meta.title,
    duration: String(Math.round(meta.durationMs)),
  })
  if (meta.kind === 'voice') params.set('kind', 'voice')
  let response: Response
  try {
    response = await fetch(
      `${API_BASE}/api/chats/${encodeURIComponent(chatId)}/recordings?${params.toString()}`,
      {
        method: 'POST',
        headers: { 'Content-Type': blob.type || 'video/webm' },
        body: blob,
      },
    )
  } catch {
    throw new Error('Не удалось загрузить запись тренировки')
  }
  if (!response.ok) {
    let message = `Ошибка загрузки записи (${response.status})`
    try {
      const data = (await response.json()) as { error?: string }
      if (data?.error) message = data.error
    } catch {
      // ignore
    }
    throw new Error(message)
  }
  return (await response.json()) as Recording
}
