import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CalendarDays,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  CloudOff,
  LifeBuoy,
  Loader2,
  MessageCircle,
  Moon,
  NotebookPen,
  NotebookText,
  RefreshCw,
  Search,
  ServerOff,
  Sparkles,
  Store,
  Sun,
  Trash2,
  Users,
  Wallet as WalletIcon,
  X,
} from 'lucide-react'
import type {
  DayData,
  PlannerState,
  Task,
  Theme,
  WorkoutInput,
} from './types'
import {
  authLogin,
  authLogout,
  authMe,
  authRegister,
  authUpdateProfile,
  fetchChatsForStudent,
  fetchChatsForTrainer,
  fetchState,
  fetchTrainers,
  fetchWallet,
  saveDay,
  saveDayKeepalive,
  saveTheme,
  topUpWallet,
  type AuthUser,
  type Trainer,
  type Wallet as WalletData,
} from './api'
import {
  EMPTY_DAY,
  clearLegacyState,
  loadLegacyState,
} from './utils/storage'
import { formatMoney, getInitials } from './utils/format'
import {
  createDefaultProfile,
  loadProfile,
  profileColors,
  profileDisplayName,
  profileRoleLabel,
  profileUserId,
  profileWalletId,
  saveProfile,
  type UserProfile,
} from './utils/profile'
import { useCallManager } from './hooks/useCallManager'
import { useGroupCallManager } from './hooks/useGroupCallManager'
import { AppNav, type AppView } from './components/AppNav'
import { TrainersView } from './components/TrainersView'
import { ChatsView } from './components/ChatsView'
import { ProfileModal } from './components/ProfileModal'
import { TrainerStudioModal } from './components/TrainerStudioModal'
import { CallOverlay } from './components/CallOverlay'
import { GroupCallOverlay } from './components/GroupCallOverlay'
import { StoreView } from './components/StoreView'
import { AdSlot } from './components/AdSlot'
import { ShareWorkoutModal } from './components/ShareWorkoutModal'
import { SupportView } from './components/SupportView'
import { WalletModal } from './components/WalletModal'
import { NotificationsBell } from './components/NotificationsBell'
import {
  addDays,
  formatDayMonth,
  formatMonthShort,
  formatWeekday,
  fromKey,
  isToday,
  toKey,
} from './utils/date'
import { Sidebar } from './components/Sidebar'
import { AddTask } from './components/AddTask'
import { TaskItem } from './components/TaskItem'
import { WorkoutSection } from './components/WorkoutSection'

type Filter = 'all' | 'active' | 'done'
type SyncStatus = 'saved' | 'saving' | 'error'

function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    const timeA = a.time || '99:99'
    const timeB = b.time || '99:99'
    if (timeA !== timeB) return timeA.localeCompare(timeB)
    return a.createdAt - b.createdAt
  })
}

async function loadInitialState(): Promise<PlannerState> {
  const server = await fetchState()
  if (Object.keys(server.days).length > 0) {
    return server
  }

  const legacy = loadLegacyState()
  if (!legacy) return server

  const legacyEntries = Object.entries(legacy.days)
  if (legacyEntries.length === 0 && legacy.theme === server.theme) {
    clearLegacyState()
    return server
  }

  try {
    for (const [key, day] of legacyEntries) {
      await saveDay(key, day)
    }
    if (legacy.theme !== server.theme) {
      await saveTheme(legacy.theme)
    }
    clearLegacyState()
    return legacy
  } catch {
    return server
  }
}

function BootScreen({
  error,
  onRetry,
}: {
  error?: string | null
  onRetry?: () => void
}) {
  return (
    <div className="boot-screen">
      <div className="ambient" aria-hidden="true">
        <span className="blob blob-1" />
        <span className="blob blob-2" />
      </div>
      <div className="boot-card">
        <div className="brand-mark boot-mark">
          {error ? <ServerOff size={24} /> : <NotebookPen size={24} />}
        </div>
        {error ? (
          <>
            <h1>Нет связи с сервером</h1>
            <p>{error}</p>
            <p className="boot-hint">
              Запустите приложение через «npm run dev» или «npm start» и
              попробуйте ещё раз.
            </p>
            {onRetry && (
              <button type="button" className="btn-primary" onClick={onRetry}>
                <RefreshCw size={16} />
                Повторить
              </button>
            )}
          </>
        ) : (
          <>
            <h1>Денник</h1>
            <p>Загружаем ваш ежедневник…</p>
            <Loader2 size={20} className="spin boot-spinner" />
          </>
        )}
      </div>
    </div>
  )
}

export default function App() {
  const [initial, setInitial] = useState<PlannerState | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    setError(null)
    loadInitialState()
      .then((state) => {
        if (!cancelled) setInitial(state)
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Не удалось загрузить данные',
          )
        }
      })
    return () => {
      cancelled = true
    }
  }, [attempt])

  if (error) {
    return (
      <BootScreen error={error} onRetry={() => setAttempt((a) => a + 1)} />
    )
  }
  if (!initial) {
    return <BootScreen />
  }
  return <Planner initial={initial} />
}

function Planner({ initial }: { initial: PlannerState }) {
  const [state, setState] = useState<PlannerState>(initial)
  const [selectedKey, setSelectedKey] = useState(() => toKey(new Date()))
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('saved')
  const [view, setView] = useState<AppView>('planner')
  const [profile, setProfile] = useState<UserProfile>(() => loadProfile())
  const [authToken, setAuthToken] = useState<string | null>(() => {
    try {
      return localStorage.getItem('dennik:token')
    } catch {
      return null
    }
  })
  const [authUser, setAuthUser] = useState<AuthUser | null>(null)
  const [profileModalOpen, setProfileModalOpen] = useState(false)
  const [walletModalOpen, setWalletModalOpen] = useState(false)
  const [trainers, setTrainers] = useState<Trainer[]>([])
  const [trainersLoading, setTrainersLoading] = useState(true)
  const [trainersError, setTrainersError] = useState<string | null>(null)
  const [unreadCount, setUnreadCount] = useState(0)
  const [openChatId, setOpenChatId] = useState<string | null>(null)
  const [wallet, setWallet] = useState<WalletData | null>(null)
  const [walletLoading, setWalletLoading] = useState(true)
  const [trainerStudioOpen, setTrainerStudioOpen] = useState(false)
  const [trainerStudioTrainer, setTrainerStudioTrainer] = useState<Trainer | null>(
    null,
  )
  const [storeTarget, setStoreTarget] = useState<{
    category?: string
    productId?: string
  } | null>(null)
  const [shareWorkout, setShareWorkout] = useState<import('./types').Workout | null>(
    null,
  )
  const [sharedTrainerId, setSharedTrainerId] = useState<string | null>(() => {
    try {
      return new URLSearchParams(window.location.search).get('trainer')
    } catch {
      return null
    }
  })
  const addInputRef = useRef<HTMLInputElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  const {
    call,
    localStream,
    remoteStream,
    isMuted,
    isCameraOff,
    isRecording,
    recordingStartedAt,
    notice,
    onlineUsers,
    startCall,
    acceptCall,
    declineCall,
    endCall,
    toggleMute,
    toggleCamera,
    toggleRecording,
  } = useCallManager(profile)

  const {
    groupCall,
    groupLocalStream,
    groupRemoteStreams,
    groupIsMuted,
    groupIsCameraOff,
    groupNotice,
    startGroupCall,
    acceptGroupCall,
    declineGroupCall,
    leaveGroupCall,
    toggleGroupMute,
    toggleGroupCamera,
  } = useGroupCallManager(profile)

  const loadTrainers = useCallback(async () => {
    setTrainersLoading(true)
    setTrainersError(null)
    try {
      const list = await fetchTrainers()
      setTrainers(list)
    } catch (error) {
      setTrainersError(
        error instanceof Error ? error.message : 'Не удалось загрузить тренеров',
      )
    } finally {
      setTrainersLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadTrainers()
  }, [loadTrainers])

  useEffect(() => {
    if (!authToken) return
    let cancelled = false
    authMe(authToken)
      .then((data) => {
        if (cancelled) return
        setAuthUser(data.user)
        const next = data.profile as UserProfile
        setProfile(next)
        saveProfile(next)
      })
      .catch(() => {
        if (cancelled) return
        try {
          localStorage.removeItem('dennik:token')
        } catch {
          // ignore
        }
        setAuthToken(null)
      })
    return () => {
      cancelled = true
    }
  }, [authToken])

  const refreshUnread = useCallback(async () => {
    const userId = profileUserId(profile)
    if (!userId) {
      setUnreadCount(0)
      return
    }
    try {
      const list =
        profile.mode === 'trainer'
          ? profile.trainerId
            ? await fetchChatsForTrainer(profile.trainerId)
            : []
          : await fetchChatsForStudent(
              profile.mode === 'company'
                ? (profile.companyId ?? '')
                : profile.studentId,
            )
      setUnreadCount(list.reduce((sum, chat) => sum + (chat.unread || 0), 0))
    } catch {
      // ignore unread refresh errors
    }
  }, [
    profile.mode,
    profile.studentId,
    profile.trainerId,
    profile.companyId,
  ])

  useEffect(() => {
    if (sharedTrainerId && trainers.length > 0) {
      setView('trainers')
    }
  }, [sharedTrainerId, trainers.length])

  const walletOwnerId = profileWalletId(profile)
  const refreshWallet = useCallback(async () => {
    if (!walletOwnerId) {
      setWallet(null)
      setWalletLoading(false)
      return
    }
    try {
      const data = await fetchWallet(walletOwnerId)
      setWallet(data)
    } catch {
      // ignore wallet refresh errors
    } finally {
      setWalletLoading(false)
    }
  }, [walletOwnerId])

  useEffect(() => {
    setWalletLoading(true)
    void refreshWallet()
    const timer = window.setInterval(() => {
      void refreshWallet()
    }, 4000)
    return () => window.clearInterval(timer)
  }, [refreshWallet])

  const handleNotificationAction = useCallback((data: Record<string, unknown>) => {
    const action = typeof data.action === 'string' ? data.action : ''
    const chatId = typeof data.chatId === 'string' ? data.chatId : ''
    if (action === 'chat') {
      if (chatId) setOpenChatId(chatId)
      setView('chats')
      void refreshUnread()
    } else if (action === 'support') {
      setView('support')
    } else if (action === 'store') {
      setView('store')
    } else if (action === 'trainers') {
      setView('trainers')
    } else if (action === 'profile') {
      setProfileModalOpen(true)
    } else if (action === 'wallet') {
      setWalletModalOpen(true)
    }
  }, [refreshUnread])

  const handleTopUpWallet = useCallback(
    async (amount: number) => {
      if (!walletOwnerId) return
      const updated = await topUpWallet(
        walletOwnerId,
        profileDisplayName(profile),
        Math.max(100, Math.ceil(amount)),
      )
      setWallet(updated)
    },
    [walletOwnerId, profile],
  )

  useEffect(() => {
    void refreshUnread()
    const timer = window.setInterval(() => {
      void refreshUnread()
    }, 4000)
    return () => window.clearInterval(timer)
  }, [refreshUnread])

  const syncProfileToAccount = (next: UserProfile) => {
    if (!authToken) return
    void authUpdateProfile(authToken, {
      mode: next.mode,
      studentName: next.studentName,
      trainerId: next.trainerId,
      trainerName: next.trainerName,
      trainerColor: next.trainerColor,
      trainerColor2: next.trainerColor2,
      companyName: next.companyName,
    }).catch(() => {})
  }

  const handleSaveProfile = (next: UserProfile) => {
    setProfile(next)
    saveProfile(next)
    syncProfileToAccount(next)
    setProfileModalOpen(false)
    setOpenChatId(null)
    if (
      profile.mode === 'trainer' &&
      next.mode === 'trainer' &&
      profile.trainerId &&
      next.trainerId !== profile.trainerId
    ) {
      setTrainerStudioOpen(false)
    }
  }

  const applyAuthResponse = (response: {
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
  }) => {
    try {
      localStorage.setItem('dennik:token', response.token)
    } catch {
      // ignore
    }
    setAuthToken(response.token)
    setAuthUser(response.user)
    const next = response.profile as UserProfile
    setProfile(next)
    saveProfile(next)
    setOpenChatId(null)
    setStoreTarget(null)
    void loadTrainers()
  }

  const handleLogin = async (email: string, password: string) => {
    const response = await authLogin(email, password)
    applyAuthResponse(response)
  }

  const handleRegister = async (input: {
    name: string
    email: string
    password: string
    role: 'student' | 'trainer' | 'company'
    companyName?: string
  }) => {
    const response = await authRegister(input)
    applyAuthResponse(response)
  }

  const handleLogout = async () => {
    if (authToken) {
      try {
        await authLogout(authToken)
      } catch {
        // ignore
      }
    }
    try {
      localStorage.removeItem('dennik:token')
    } catch {
      // ignore
    }
    setAuthToken(null)
    setAuthUser(null)
    const guest = createDefaultProfile()
    setProfile(guest)
    saveProfile(guest)
    setOpenChatId(null)
    setStoreTarget(null)
  }

  const handleOpenTrainerStudio = useCallback((trainer: Trainer | null) => {
    setProfileModalOpen(false)
    setTrainerStudioTrainer(trainer)
    setTrainerStudioOpen(true)
  }, [])

  const handleTrainerSaved = (saved: Trainer, created: boolean) => {
    setTrainers((prev) => {
      const exists = prev.some((item) => item.id === saved.id)
      return exists
        ? prev.map((item) => (item.id === saved.id ? saved : item))
        : [saved, ...prev]
    })
    if (created || profile.trainerId === saved.id) {
      const next: UserProfile = {
        ...profile,
        mode: 'trainer',
        trainerId: saved.id,
        trainerName: saved.name,
        trainerColor: saved.color,
        trainerColor2: saved.color2,
      }
      setProfile(next)
      saveProfile(next)
      syncProfileToAccount(next)
    }
    setTrainerStudioOpen(false)
    setView('trainers')
  }

  const handleTrainerPromoted = (updated: Trainer) => {
    setTrainers((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item)),
    )
  }

  const handleInitialTrainerOpened = useCallback(() => {
    setSharedTrainerId(null)
    try {
      window.history.replaceState({}, '', window.location.pathname)
    } catch {
      // ignore history errors
    }
  }, [])

  const handleOpenStore = useCallback(
    (target: { category?: string; productId?: string }) => {
      setStoreTarget(target)
      setView('store')
      try {
        window.scrollTo({ top: 0, behavior: 'smooth' })
      } catch {
        // ignore scroll errors
      }
    },
    [],
  )

  const handleStoreTargetHandled = useCallback(() => {
    setStoreTarget(null)
  }, [])

  const handleNavigate = (next: AppView) => {
    setView(next)
    if (next !== 'chats') setOpenChatId(null)
  }

  const handleHired = (chatId: string) => {
    setOpenChatId(chatId)
    setView('chats')
    void refreshUnread()
    void refreshWallet()
  }

  const handleInitialChatOpened = useCallback(() => {
    setOpenChatId(null)
  }, [])

  const savedDaysRef = useRef<Record<string, string> | null>(null)
  if (savedDaysRef.current === null) {
    const snapshots: Record<string, string> = {}
    for (const [key, value] of Object.entries(initial.days)) {
      snapshots[key] = JSON.stringify(value)
    }
    savedDaysRef.current = snapshots
  }
  const pendingDaysRef = useRef(new Map<string, DayData>())
  const saveTimerRef = useRef<number | null>(null)
  const savedThemeRef = useRef<Theme>(initial.theme)

  const selectedDate = useMemo(() => fromKey(selectedKey), [selectedKey])
  const day = state.days[selectedKey] ?? EMPTY_DAY

  const flushSaves = useCallback(async () => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current)
      saveTimerRef.current = null
    }
    if (pendingDaysRef.current.size === 0) return

    const entries = [...pendingDaysRef.current.entries()]
    pendingDaysRef.current.clear()
    try {
      await Promise.all(
        entries.map(async ([key, dayData]) => {
          await saveDay(key, dayData)
          if (savedDaysRef.current) {
            savedDaysRef.current[key] = JSON.stringify(dayData)
          }
        }),
      )
      setSyncStatus(pendingDaysRef.current.size > 0 ? 'saving' : 'saved')
    } catch {
      for (const [key, dayData] of entries) {
        if (!pendingDaysRef.current.has(key)) {
          pendingDaysRef.current.set(key, dayData)
        }
      }
      setSyncStatus('error')
    }
  }, [])

  const retrySync = () => {
    setSyncStatus('saving')
    if (pendingDaysRef.current.size > 0) {
      void flushSaves()
      return
    }
    if (state.theme !== savedThemeRef.current) {
      const theme = state.theme
      saveTheme(theme)
        .then(() => {
          savedThemeRef.current = theme
          if (pendingDaysRef.current.size === 0) setSyncStatus('saved')
        })
        .catch(() => setSyncStatus('error'))
      return
    }
    setSyncStatus('saved')
  }

  useEffect(() => {
    document.documentElement.dataset.theme = state.theme
  }, [state.theme])

  useEffect(() => {
    if (!savedDaysRef.current) return
    const dayJson = JSON.stringify(day)
    const saved = savedDaysRef.current[selectedKey]
    if (saved === dayJson) return
    if (
      saved === undefined &&
      day.tasks.length === 0 &&
      day.workouts.length === 0 &&
      day.note === ''
    ) {
      savedDaysRef.current[selectedKey] = dayJson
      return
    }

    pendingDaysRef.current.set(selectedKey, day)
    setSyncStatus('saving')
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current)
    }
    saveTimerRef.current = window.setTimeout(() => {
      void flushSaves()
    }, 400)
  }, [day, selectedKey, flushSaves])

  useEffect(() => {
    if (state.theme === savedThemeRef.current) return
    const theme = state.theme
    saveTheme(theme)
      .then(() => {
        savedThemeRef.current = theme
      })
      .catch(() => {
        setSyncStatus('error')
      })
  }, [state.theme])

  useEffect(() => {
    const onBeforeUnload = () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current)
        saveTimerRef.current = null
      }
      for (const [key, dayData] of pendingDaysRef.current) {
        saveDayKeepalive(key, dayData)
      }
      pendingDaysRef.current.clear()
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target as HTMLElement | null
      const tag = target?.tagName
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target?.isContentEditable
      ) {
        return
      }
      if (event.key === '/') {
        event.preventDefault()
        searchRef.current?.focus()
      } else if (
        event.key.toLowerCase() === 'n' ||
        event.key.toLowerCase() === 'т'
      ) {
        event.preventDefault()
        addInputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const updateDay = (key: string, updater: (day: DayData) => DayData) => {
    setState((prev) => {
      const current = prev.days[key] ?? EMPTY_DAY
      return {
        ...prev,
        days: { ...prev.days, [key]: updater(current) },
      }
    })
  }

  const addTask = (task: {
    title: string
    time: string
    category: Task['category']
    priority: Task['priority']
  }) => {
    updateDay(selectedKey, (current) => ({
      ...current,
      tasks: [
        ...current.tasks,
        {
          ...task,
          id: crypto.randomUUID(),
          done: false,
          createdAt: Date.now(),
        },
      ],
    }))
  }

  const toggleTask = (id: string) => {
    updateDay(selectedKey, (current) => ({
      ...current,
      tasks: current.tasks.map((t) =>
        t.id === id ? { ...t, done: !t.done } : t,
      ),
    }))
  }

  const deleteTask = (id: string) => {
    updateDay(selectedKey, (current) => ({
      ...current,
      tasks: current.tasks.filter((t) => t.id !== id),
    }))
  }

  const editTask = (id: string, title: string) => {
    updateDay(selectedKey, (current) => ({
      ...current,
      tasks: current.tasks.map((t) => (t.id === id ? { ...t, title } : t)),
    }))
  }

  const clearCompleted = () => {
    updateDay(selectedKey, (current) => ({
      ...current,
      tasks: current.tasks.filter((t) => !t.done),
    }))
  }

  const addWorkout = (input: WorkoutInput) => {
    updateDay(selectedKey, (current) => ({
      ...current,
      workouts: [
        ...current.workouts,
        {
          ...input,
          id: crypto.randomUUID(),
          done: false,
          createdAt: Date.now(),
        },
      ],
    }))
  }

  const editWorkout = (id: string, input: WorkoutInput) => {
    updateDay(selectedKey, (current) => ({
      ...current,
      workouts: current.workouts.map((w) =>
        w.id === id ? { ...w, ...input } : w,
      ),
    }))
  }

  const toggleWorkout = (id: string) => {
    updateDay(selectedKey, (current) => ({
      ...current,
      workouts: current.workouts.map((w) =>
        w.id === id ? { ...w, done: !w.done } : w,
      ),
    }))
  }

  const deleteWorkout = (id: string) => {
    updateDay(selectedKey, (current) => ({
      ...current,
      workouts: current.workouts.filter((w) => w.id !== id),
    }))
  }

  const setNote = (note: string) => {
    updateDay(selectedKey, (current) => ({ ...current, note }))
  }

  const total = day.tasks.length
  const doneCount = day.tasks.filter((t) => t.done).length
  const activeCount = total - doneCount

  const sortedTasks = useMemo(() => sortTasks(day.tasks), [day.tasks])
  const normalizedQuery = query.trim().toLowerCase()
  const queryFiltered = normalizedQuery
    ? sortedTasks.filter((t) => t.title.toLowerCase().includes(normalizedQuery))
    : sortedTasks

  const counts = {
    all: queryFiltered.length,
    active: queryFiltered.filter((t) => !t.done).length,
    done: queryFiltered.filter((t) => t.done).length,
  }

  const visibleTasks = queryFiltered.filter((t) => {
    if (filter === 'active') return !t.done
    if (filter === 'done') return t.done
    return true
  })

  const selectDate = (date: Date) => setSelectedKey(toKey(date))
  const shiftDay = (amount: number) => selectDate(addDays(selectedDate, amount))
  const goToday = () => selectDate(new Date())

  const summary =
    total === 0
      ? 'Свободный день — самое время что-нибудь запланировать.'
      : doneCount === total
        ? 'Все задачи выполнены. Отличная работа!'
        : `${doneCount} из ${total} выполнено · осталось ${activeCount}`

  const toggleTheme = () =>
    setState((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }))

  let emptyTitle = 'Пока пусто'
  let emptyText =
    'Добавьте первую задачу на этот день — изменения сохранятся автоматически.'

  if (total > 0 && normalizedQuery && visibleTasks.length === 0) {
    emptyTitle = 'Ничего не найдено'
    emptyText = 'Попробуйте изменить поисковый запрос.'
  } else if (total > 0 && filter === 'active' && visibleTasks.length === 0) {
    emptyTitle = 'Все задачи выполнены'
    emptyText = 'Можно отдохнуть или запланировать что-то новое.'
  } else if (total > 0 && filter === 'done' && visibleTasks.length === 0) {
    emptyTitle = 'Пока ничего не выполнено'
    emptyText = 'Отметьте задачу галочкой, когда закончите.'
  }

  const syncLabel =
    syncStatus === 'saved'
      ? 'Сохранено'
      : syncStatus === 'saving'
        ? 'Сохранение…'
        : 'Повторить'
  const syncTitle =
    syncStatus === 'saved'
      ? 'Все изменения сохранены на сервере'
      : syncStatus === 'saving'
        ? 'Идёт сохранение на сервер'
        : 'Не удалось сохранить — нажмите, чтобы повторить'

  const [profileColor1, profileColor2] = profileColors(profile)
  const profileName = profileDisplayName(profile)

  return (
    <div className={`app-shell view-${view}`}>
      <div className="ambient" aria-hidden="true">
        <span className="blob blob-1" />
        <span className="blob blob-2" />
        <span className="blob blob-3" />
      </div>

      <Sidebar
        selectedDate={selectedDate}
        days={state.days}
        day={day}
        onSelectDate={selectDate}
        view={view}
        onNavigate={handleNavigate}
        unreadCount={unreadCount}
        profile={profile}
        onOpenProfile={() => setProfileModalOpen(true)}
        walletBalance={wallet?.balance ?? null}
        walletLoading={walletLoading}
        onOpenWallet={() => setWalletModalOpen(true)}
        onOpenStore={handleOpenStore}

      />

      <div className="content">
        <header className="topbar">
          <div className="topbar-left">
            <div className="mobile-brand">
              <div className="brand-mark">
                <NotebookPen size={18} />
              </div>
              <span className="brand-name">Денник</span>
            </div>
            {view === 'planner' ? (
              <div className="date-nav">
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => shiftDay(-1)}
                  aria-label="Предыдущий день"
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  type="button"
                  className={`today-btn ${isToday(selectedDate) ? 'is-today' : 'jump'}`}
                  onClick={goToday}
                >
                  <CalendarDays size={15} />
                  Сегодня
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => shiftDay(1)}
                  aria-label="Следующий день"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            ) : (
              <div className="topbar-context">
                {view === 'trainers' ? (
                  <Users size={18} />
                ) : view === 'chats' ? (
                  <MessageCircle size={18} />
                ) : view === 'store' ? (
                  <Store size={18} />
                ) : (
                  <LifeBuoy size={18} />
                )}
                <span>
                  {view === 'trainers'
                    ? 'Тренеры'
                    : view === 'chats'
                      ? 'Сообщения'
                      : view === 'store'
                        ? 'Магазин'
                        : 'Поддержка'}
                </span>
              </div>
            )}
          </div>

          <div className="topbar-right">
            {view === 'planner' && (
              <div className="search">
                <Search size={16} />
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Поиск задач..."
                  aria-label="Поиск задач"
                />
                {query && (
                  <button
                    type="button"
                    className="search-clear"
                    onClick={() => {
                      setQuery('')
                      searchRef.current?.focus()
                    }}
                    aria-label="Очистить поиск"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            )}
            {view === 'planner' && (
              <button
                type="button"
                className={`sync-badge ${syncStatus}`}
                onClick={syncStatus === 'error' ? retrySync : undefined}
                disabled={syncStatus !== 'error'}
                title={syncTitle}
                aria-label={syncTitle}
              >
                {syncStatus === 'saving' ? (
                  <Loader2 size={15} className="spin" />
                ) : syncStatus === 'error' ? (
                  <CloudOff size={15} />
                ) : (
                  <CheckCheck size={15} />
                )}
                <span>{syncLabel}</span>
              </button>
            )}
            <NotificationsBell
              userKey={profileUserId(profile)}
              onAction={handleNotificationAction}
            />
            <button
              type="button"
              className="wallet-pill"
              onClick={() => setWalletModalOpen(true)}
              title="Пополнить баланс и реквизиты карт"
              aria-label={`Баланс: ${wallet ? formatMoney(wallet.balance) : 'загрузка'}`}
            >
              <WalletIcon size={15} />
              <span>{profile.mode === 'trainer' ? 'Заработано' : 'Баланс'}</span>
              <b>
                {walletLoading
                  ? '…'
                  : formatMoney(wallet?.balance ?? 0)}
              </b>
            </button>
            <button
              type="button"
              className="profile-btn"
              onClick={() => setProfileModalOpen(true)}
              aria-label={`Профиль: ${profileName}`}
              title={`${profileName} · ${profileRoleLabel(profile)}`}
              style={{
                background: `linear-gradient(135deg, ${profileColor1}, ${profileColor2})`,
              }}
            >
              {getInitials(profileName)}
            </button>
            <button
              type="button"
              className="icon-btn theme-toggle"
              onClick={toggleTheme}
              aria-label="Переключить тему"
            >
              {state.theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </header>

        <main className={`main ${view !== 'planner' ? 'main-wide' : ''}`}>
          {view === 'planner' && (
            <>
          <section className="hero">
            <div className="hero-text">
              <div className="hero-eyebrow">
                <span>{formatWeekday(selectedDate)}</span>
                {isToday(selectedDate) && (
                  <span className="today-badge">Сегодня</span>
                )}
              </div>
              <h1>{formatDayMonth(selectedDate)}</h1>
              <p className="hero-sub">{summary}</p>
            </div>
            <div className="hero-tile" aria-hidden="true">
              <span className="tile-day">{selectedDate.getDate()}</span>
              <span className="tile-month">{formatMonthShort(selectedDate)}</span>
            </div>
          </section>

          <AddTask onAdd={addTask} inputRef={addInputRef} />

          <div className="tasks-head">
            <div className="tabs" role="tablist" aria-label="Фильтр задач">
              {(
                [
                  ['all', 'Все'],
                  ['active', 'Активные'],
                  ['done', 'Готово'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={filter === id}
                  className={`tab ${filter === id ? 'active' : ''}`}
                  onClick={() => setFilter(id)}
                >
                  {label}
                  <span className="tab-count">{counts[id]}</span>
                </button>
              ))}
            </div>
            {doneCount > 0 && (
              <button
                type="button"
                className="text-btn"
                onClick={clearCompleted}
              >
                <Trash2 size={14} />
                Очистить выполненные
              </button>
            )}
          </div>

          {visibleTasks.length > 0 ? (
            <ul className="task-list">
              {visibleTasks.map((task) => (
                <TaskItem
                  key={task.id}
                  task={task}
                  onToggle={toggleTask}
                  onDelete={deleteTask}
                  onEdit={editTask}
                />
              ))}
            </ul>
          ) : (
            <div className="empty-state">
              <div className="empty-icon">
                <Sparkles size={26} />
              </div>
              <h3>{emptyTitle}</h3>
              <p>{emptyText}</p>
            </div>
          )}

          <WorkoutSection
            workouts={day.workouts}
            onAdd={addWorkout}
            onEdit={editWorkout}
            onToggle={toggleWorkout}
            onDelete={deleteWorkout}
            onShareWorkout={(workout) => setShareWorkout(workout)}
          />

          <AdSlot placement="planner_main" onOpenStore={handleOpenStore} />

          <section className="card notes-card">
            <div className="notes-head">
              <div className="notes-title">
                <NotebookText size={18} />
                <h2 className="card-title">Заметки дня</h2>
              </div>
              <span className="autosave">Автосохранение</span>
            </div>
            <textarea
              value={day.note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Свободные мысли, планы, итоги дня..."
              rows={5}
              aria-label="Заметки дня"
            />
          </section>
            </>
          )}

          {view === 'trainers' && (
            <TrainersView
              profile={profile}
              trainers={trainers}
              loading={trainersLoading}
              error={trainersError}
              onRetry={() => void loadTrainers()}
              onHired={handleHired}
              onOpenStudio={handleOpenTrainerStudio}
              initialTrainerId={sharedTrainerId}
              onInitialTrainerOpened={handleInitialTrainerOpened}
              onStartGroupCall={startGroupCall}
              onOpenStore={handleOpenStore}
              onTrainerUpdated={handleTrainerPromoted}
            />
          )}

          {view === 'chats' && (
            <ChatsView
              key={`${profile.mode}:${
                profile.mode === 'company'
                  ? profile.companyId ?? profile.studentId
                  : profile.trainerId ?? profile.studentId
              }`}
              profile={profile}
              trainers={trainers}
              onlineUsers={onlineUsers}
              callBusy={Boolean(call)}
              onStartCall={startCall}
              onGoTrainers={() => setView('trainers')}
              onOpenProfile={() => setProfileModalOpen(true)}
              initialChatId={openChatId}
              onInitialChatOpened={handleInitialChatOpened}
              onChatsChanged={refreshUnread}
            />
          )}

          {view === 'store' && (
            <StoreView
              profile={profile}
              wallet={wallet}
              walletLoading={walletLoading}
              onTopUp={handleTopUpWallet}
              onWalletChanged={() => void refreshWallet()}
              initialTarget={storeTarget}
              onInitialTargetHandled={handleStoreTargetHandled}
            />
          )}

          {view === 'support' && (
            <SupportView
              key={profileUserId(profile) ?? profile.studentId}
              profile={profile}
            />
          )}
        </main>
      </div>

      <AppNav
        view={view}
        onChange={handleNavigate}
        unreadCount={unreadCount}
        variant="mobile"
      />

      {walletModalOpen && (
        <WalletModal
          profile={profile}
          wallet={wallet}
          walletLoading={walletLoading}
          authToken={authToken}
          onWalletUpdated={(updated) => setWallet(updated)}
          onOpenProfile={() => {
            setWalletModalOpen(false)
            setProfileModalOpen(true)
          }}
          onClose={() => setWalletModalOpen(false)}
        />
      )}

      {profileModalOpen && (
        <ProfileModal
          profile={profile}
          trainers={trainers}
          onSave={handleSaveProfile}
          onClose={() => setProfileModalOpen(false)}
          onOpenTrainerStudio={handleOpenTrainerStudio}
          walletBalance={wallet?.balance ?? null}
          walletBonus={wallet?.bonusBalance ?? null}
          walletLoading={walletLoading}
          onOpenWallet={() => {
            setProfileModalOpen(false)
            setWalletModalOpen(true)
          }}
          authUser={authUser}
          onLogin={handleLogin}
          onRegister={handleRegister}
          onLogout={handleLogout}
        />
      )}

      {trainerStudioOpen && (
        <TrainerStudioModal
          key={trainerStudioTrainer?.id ?? 'new-trainer'}
          profile={profile}
          trainer={trainerStudioTrainer}
          onClose={() => setTrainerStudioOpen(false)}
          onSaved={handleTrainerSaved}
          onPromoted={handleTrainerPromoted}
        />
      )}

      {shareWorkout && (
        <ShareWorkoutModal
          key={shareWorkout.id}
          profile={profile}
          workout={shareWorkout}
          dayKey={selectedKey}
          onClose={() => setShareWorkout(null)}
          onShared={(chatId) => {
            setShareWorkout(null)
            handleHired(chatId)
          }}
        />
      )}

      {call && (
        <CallOverlay
          call={call}
          localStream={localStream}
          remoteStream={remoteStream}
          isMuted={isMuted}
          isCameraOff={isCameraOff}
          isRecording={isRecording}
          recordingStartedAt={recordingStartedAt}
          onAccept={acceptCall}
          onDecline={declineCall}
          onEnd={endCall}
          onToggleMute={toggleMute}
          onToggleCamera={toggleCamera}
          onToggleRecord={toggleRecording}
        />
      )}

      {groupCall && (
        <GroupCallOverlay
          session={groupCall}
          localStream={groupLocalStream}
          remoteStreams={groupRemoteStreams}
          isMuted={groupIsMuted}
          isCameraOff={groupIsCameraOff}
          selfUserId={profileUserId(profile)}
          selfName={profileDisplayName(profile)}
          onAccept={acceptGroupCall}
          onDecline={declineGroupCall}
          onLeave={leaveGroupCall}
          onToggleMute={toggleGroupMute}
          onToggleCamera={toggleGroupCamera}
        />
      )}

      {(notice || groupNotice) && (
        <div className="call-toast" role="status">
          {notice || groupNotice}
        </div>
      )}
    </div>
  )
}
