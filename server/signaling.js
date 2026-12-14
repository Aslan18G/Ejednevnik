import { WebSocketServer } from 'ws'
import { addMessage, getChatRow } from './db.js'

const RING_TIMEOUT_MS = 45000

function formatDuration(seconds) {
  const total = Math.max(0, Math.round(seconds))
  const minutes = Math.floor(total / 60)
  const rest = total % 60
  return `${minutes}:${String(rest).padStart(2, '0')}`
}

function callLabel(kind) {
  return kind === 'video' ? 'Видеозвонок' : 'Аудиозвонок'
}

export function attachSignaling(httpServer, db) {
  const wss = new WebSocketServer({ noServer: true })
  const clients = new Map()
  const calls = new Map()
  const timers = new Map()
  const groupCalls = new Map()

  const send = (ws, payload) => {
    if (ws.readyState === 1) {
      try {
        ws.send(JSON.stringify(payload))
      } catch {
        // ignore send errors
      }
    }
  }

  const sendToUser = (userId, payload) => {
    const set = clients.get(userId)
    if (!set || set.size === 0) return false
    for (const ws of set) send(ws, payload)
    return true
  }

  const broadcast = (payload) => {
    for (const ws of wss.clients) send(ws, payload)
  }

  const isOnline = (userId) => (clients.get(userId)?.size ?? 0) > 0

  function clearTimer(callId) {
    const timer = timers.get(callId)
    if (timer) {
      clearTimeout(timer)
      timers.delete(callId)
    }
  }

  function finishCall(callId) {
    clearTimer(callId)
    calls.delete(callId)
  }

  function logCall(call, text) {
    try {
      addMessage(
        db,
        call.chatId,
        call.fromRole,
        text,
        call.kind === 'video' ? 'call_video' : 'call_audio',
      )
      sendToUser(call.fromUserId, { type: 'chat:updated', chatId: call.chatId })
      sendToUser(call.toUserId, { type: 'chat:updated', chatId: call.chatId })
    } catch (error) {
      console.error('[call log]', error)
    }
  }

  function chatPeer(chat, userId) {
    const clientKind = chat.client_kind === 'company' ? 'company' : 'student'
    const clientUserId = `${clientKind}:${chat.student_id}`
    if (userId === clientUserId) {
      return {
        fromRole: 'student',
        toUserId: `trainer:${chat.trainer_id}`,
      }
    }
    if (userId === `trainer:${chat.trainer_id}`) {
      return {
        fromRole: 'trainer',
        toUserId: clientUserId,
      }
    }
    return null
  }

  function handleInvite(ws, msg) {
    const callId = typeof msg.callId === 'string' ? msg.callId.slice(0, 80) : ''
    const chatId = typeof msg.chatId === 'string' ? msg.chatId.slice(0, 80) : ''
    const kind = msg.kind === 'video' ? 'video' : msg.kind === 'audio' ? 'audio' : ''
    if (!callId || !chatId || !kind) return

    const chat = getChatRow(db, chatId)
    if (!chat) {
      send(ws, { type: 'call:ended', callId, reason: 'not-found' })
      return
    }
    const mapping = chatPeer(chat, ws.userId)
    if (!mapping) {
      send(ws, { type: 'call:unavailable', callId, reason: 'forbidden' })
      return
    }

    for (const active of calls.values()) {
      if (
        active.status !== 'ended' &&
        (active.fromUserId === ws.userId ||
          active.toUserId === ws.userId ||
          active.fromUserId === mapping.toUserId ||
          active.toUserId === mapping.toUserId)
      ) {
        send(ws, { type: 'call:unavailable', callId, reason: 'busy' })
        return
      }
    }

    const call = {
      id: callId,
      chatId,
      kind,
      fromUserId: ws.userId,
      toUserId: mapping.toUserId,
      fromRole: mapping.fromRole,
      fromName: ws.userName || 'Пользователь',
      status: 'ringing',
      createdAt: Date.now(),
      acceptedAt: null,
    }

    if (!isOnline(mapping.toUserId)) {
      logCall(
        call,
        kind === 'video' ? 'Пропущенный видеозвонок' : 'Пропущенный аудиозвонок',
      )
      send(ws, { type: 'call:unavailable', callId, reason: 'offline' })
      return
    }

    calls.set(callId, call)
    const timer = setTimeout(() => {
      const current = calls.get(callId)
      if (!current || current.status !== 'ringing') return
      logCall(
        current,
        current.kind === 'video'
          ? 'Пропущенный видеозвонок'
          : 'Пропущенный аудиозвонок',
      )
      finishCall(callId)
      sendToUser(current.fromUserId, {
        type: 'call:ended',
        callId,
        reason: 'timeout',
      })
      sendToUser(current.toUserId, { type: 'call:cancelled', callId })
    }, RING_TIMEOUT_MS)
    timers.set(callId, timer)

    sendToUser(mapping.toUserId, {
      type: 'call:incoming',
      callId,
      chatId,
      kind,
      fromUserId: ws.userId,
      fromName: call.fromName,
      fromRole: call.fromRole,
    })
  }

  function handleAccept(ws, msg) {
    const call = calls.get(msg.callId)
    if (!call || call.status !== 'ringing' || ws.userId !== call.toUserId) return
    call.status = 'accepted'
    call.acceptedAt = Date.now()
    clearTimer(call.id)
    sendToUser(call.fromUserId, {
      type: 'call:accepted',
      callId: call.id,
      byUserId: ws.userId,
    })
    sendToUser(call.toUserId, {
      type: 'call:accepted',
      callId: call.id,
      byUserId: ws.userId,
    })
  }

  function handleDecline(ws, msg) {
    const call = calls.get(msg.callId)
    if (!call || call.status !== 'ringing' || ws.userId !== call.toUserId) return
    logCall(call, `${callLabel(call.kind)} отклонён`)
    finishCall(call.id)
    sendToUser(call.fromUserId, {
      type: 'call:declined',
      callId: call.id,
    })
    sendToUser(call.toUserId, {
      type: 'call:declined',
      callId: call.id,
    })
  }

  function handleEnd(ws, msg, isCancel = false) {
    const call = calls.get(msg.callId)
    if (!call) return
    if (ws.userId !== call.fromUserId && ws.userId !== call.toUserId) return

    let duration = null
    if (call.status === 'accepted' && call.acceptedAt) {
      duration = Math.max(1, Math.round((Date.now() - call.acceptedAt) / 1000))
      logCall(call, `${callLabel(call.kind)} · ${formatDuration(duration)}`)
    } else if (isCancel || call.status === 'ringing') {
      logCall(
        call,
        isCancel || ws.userId === call.fromUserId
          ? `${callLabel(call.kind)} отменён`
          : `${callLabel(call.kind)} отклонён`,
      )
    }

    finishCall(call.id)
    const payload = {
      type: 'call:ended',
      callId: call.id,
      reason: 'ended',
      duration,
    }
    sendToUser(call.fromUserId, payload)
    sendToUser(call.toUserId, payload)
  }

  function handleSignal(ws, msg) {
    const call = calls.get(msg.callId)
    if (!call) return
    if (ws.userId !== call.fromUserId && ws.userId !== call.toUserId) return
    const toUserId =
      ws.userId === call.fromUserId ? call.toUserId : call.fromUserId
    if (!msg.data || typeof msg.data !== 'object') return
    sendToUser(toUserId, {
      type: 'call:signal',
      callId: call.id,
      fromUserId: ws.userId,
      data: msg.data,
    })
  }

  function isInOneToOneCall(userId) {
    for (const call of calls.values()) {
      if (
        call.status !== 'ended' &&
        (call.fromUserId === userId || call.toUserId === userId)
      ) {
        return true
      }
    }
    return false
  }

  function isInGroupCall(userId) {
    for (const group of groupCalls.values()) {
      if (group.participants.has(userId)) return true
    }
    return false
  }

  function endGroupCall(callId, reason = 'ended', notifyHost = true) {
    const group = groupCalls.get(callId)
    if (!group) return
    groupCalls.delete(callId)
    const targets = new Set([
      ...group.participants.keys(),
      ...group.invited,
      group.hostUserId,
    ])
    for (const userId of targets) {
      if (!notifyHost && userId === group.hostUserId) continue
      sendToUser(userId, { type: 'group:ended', callId, reason })
    }
  }

  function handleGroupInvite(ws, msg) {
    const callId = typeof msg.callId === 'string' ? msg.callId.slice(0, 80) : ''
    const title =
      typeof msg.title === 'string' && msg.title.trim()
        ? msg.title.trim().slice(0, 120)
        : 'Групповой созвон'
    const kind = msg.kind === 'audio' ? 'audio' : 'video'
    if (!callId) return
    if (isInGroupCall(ws.userId) || isInOneToOneCall(ws.userId)) {
      send(ws, { type: 'group:error', callId, reason: 'busy' })
      return
    }
    if (groupCalls.has(callId)) {
      send(ws, { type: 'group:error', callId, reason: 'duplicate' })
      return
    }
    const rawInvitees = Array.isArray(msg.invitees) ? msg.invitees : []
    const invitees = [
      ...new Set(
        rawInvitees
          .filter((item) => typeof item === 'string' && item)
          .map((item) => item.slice(0, 80)),
      ),
    ].filter((userId) => userId !== ws.userId)

    const online = []
    const offline = []
    const busy = []
    for (const userId of invitees) {
      if (!isOnline(userId)) {
        offline.push(userId)
      } else if (isInGroupCall(userId) || isInOneToOneCall(userId)) {
        busy.push(userId)
      } else {
        online.push(userId)
      }
    }

    const hostName = ws.userName || 'Организатор'
    const group = {
      id: callId,
      title,
      kind,
      hostUserId: ws.userId,
      hostName,
      participants: new Map([[ws.userId, hostName]]),
      invited: new Set(online),
      createdAt: Date.now(),
    }
    groupCalls.set(callId, group)

    send(ws, {
      type: 'group:created',
      callId,
      title,
      kind,
      hostUserId: ws.userId,
      hostName,
      online,
      offline,
      busy,
    })

    for (const userId of online) {
      sendToUser(userId, {
        type: 'group:incoming',
        callId,
        title,
        kind,
        hostUserId: ws.userId,
        hostName,
      })
    }
  }

  function handleGroupAccept(ws, msg) {
    const group = groupCalls.get(msg.callId)
    if (!group) {
      send(ws, { type: 'group:error', callId: msg.callId, reason: 'not-found' })
      return
    }
    if (
      ws.userId !== group.hostUserId &&
      !group.invited.has(ws.userId)
    ) {
      send(ws, { type: 'group:error', callId: msg.callId, reason: 'forbidden' })
      return
    }
    if (group.participants.has(ws.userId)) return
    const name = ws.userName || 'Участник'
    const existing = [...group.participants.entries()].map(
      ([userId, userName]) => ({ userId, name: userName }),
    )
    group.participants.set(ws.userId, name)
    group.invited.delete(ws.userId)

    send(ws, {
      type: 'group:roster',
      callId: group.id,
      title: group.title,
      kind: group.kind,
      hostUserId: group.hostUserId,
      hostName: group.hostName,
      participants: [...group.participants.entries()].map(
        ([userId, userName]) => ({ userId, name: userName }),
      ),
    })

    for (const { userId } of existing) {
      sendToUser(userId, {
        type: 'group:participant-joined',
        callId: group.id,
        participant: { userId: ws.userId, name },
      })
    }
  }

  function handleGroupDecline(ws, msg) {
    const group = groupCalls.get(msg.callId)
    if (!group) return
    group.invited.delete(ws.userId)
    if (group.hostUserId !== ws.userId) {
      sendToUser(group.hostUserId, {
        type: 'group:declined',
        callId: group.id,
        userId: ws.userId,
        name: ws.userName || 'Участник',
      })
    }
  }

  function handleGroupSignal(ws, msg) {
    const group = groupCalls.get(msg.callId)
    if (!group) return
    if (!group.participants.has(ws.userId)) return
    const toUserId =
      typeof msg.toUserId === 'string' ? msg.toUserId.slice(0, 80) : ''
    if (!toUserId || !group.participants.has(toUserId)) return
    if (!msg.data || typeof msg.data !== 'object') return
    sendToUser(toUserId, {
      type: 'group:signal',
      callId: group.id,
      fromUserId: ws.userId,
      data: msg.data,
    })
  }

  function handleGroupLeave(ws, msg) {
    const group = groupCalls.get(msg.callId)
    if (!group) return
    if (group.hostUserId === ws.userId) {
      endGroupCall(group.id, 'host-ended')
      return
    }
    if (!group.participants.has(ws.userId)) return
    group.participants.delete(ws.userId)
    for (const userId of group.participants.keys()) {
      sendToUser(userId, {
        type: 'group:participant-left',
        callId: group.id,
        userId: ws.userId,
      })
    }
    if (group.participants.size === 0) groupCalls.delete(group.id)
  }

  function handleGroupEnd(ws, msg) {
    const group = groupCalls.get(msg.callId)
    if (!group || group.hostUserId !== ws.userId) return
    endGroupCall(group.id, 'host-ended')
  }

  function handleMessage(ws, msg) {
    if (msg.type === 'hello') {
      const userId =
        typeof msg.userId === 'string' ? msg.userId.trim().slice(0, 80) : ''
      if (!userId) return
      if (ws.userId && ws.userId !== userId) removeClient(ws)
      ws.userId = userId
      ws.userName =
        typeof msg.name === 'string' ? msg.name.slice(0, 80) : 'Пользователь'
      if (!clients.has(userId)) clients.set(userId, new Set())
      clients.get(userId).add(ws)
      send(ws, { type: 'hello-ok', online: [...clients.keys()] })
      broadcast({ type: 'presence', userId, online: true })
      return
    }

    if (!ws.userId) return

    switch (msg.type) {
      case 'call:invite':
        handleInvite(ws, msg)
        break
      case 'call:accept':
        handleAccept(ws, msg)
        break
      case 'call:decline':
        handleDecline(ws, msg)
        break
      case 'call:cancel':
        handleEnd(ws, msg, true)
        break
      case 'call:end':
        handleEnd(ws, msg)
        break
      case 'webrtc:signal':
        handleSignal(ws, msg)
        break
      case 'group:invite':
        handleGroupInvite(ws, msg)
        break
      case 'group:accept':
        handleGroupAccept(ws, msg)
        break
      case 'group:decline':
        handleGroupDecline(ws, msg)
        break
      case 'group:signal':
        handleGroupSignal(ws, msg)
        break
      case 'group:leave':
        handleGroupLeave(ws, msg)
        break
      case 'group:end':
        handleGroupEnd(ws, msg)
        break
      default:
        break
    }
  }

  function removeClient(ws) {
    if (!ws.userId) return
    const set = clients.get(ws.userId)
    if (!set) return
    set.delete(ws)
    if (set.size === 0) clients.delete(ws.userId)
  }

  function endCallsForUser(userId) {
    for (const call of [...calls.values()]) {
      if (call.fromUserId !== userId && call.toUserId !== userId) continue
      const other =
        call.fromUserId === userId ? call.toUserId : call.fromUserId

      if (call.status === 'accepted' && call.acceptedAt) {
        const duration = Math.max(
          1,
          Math.round((Date.now() - call.acceptedAt) / 1000),
        )
        logCall(call, `${callLabel(call.kind)} · ${formatDuration(duration)}`)
        finishCall(call.id)
        sendToUser(other, {
          type: 'call:ended',
          callId: call.id,
          reason: 'disconnected',
          duration,
        })
      } else if (call.status === 'ringing') {
        if (call.fromUserId === userId) {
          logCall(call, `${callLabel(call.kind)} отменён`)
          finishCall(call.id)
          sendToUser(other, {
            type: 'call:ended',
            callId: call.id,
            reason: 'cancelled',
          })
        } else {
          logCall(
            call,
            call.kind === 'video'
              ? 'Пропущенный видеозвонок'
              : 'Пропущенный аудиозвонок',
          )
          finishCall(call.id)
          sendToUser(other, {
            type: 'call:ended',
            callId: call.id,
            reason: 'no-answer',
          })
        }
      }
    }
  }

  function endGroupCallsForUser(userId) {
    for (const group of [...groupCalls.values()]) {
      if (group.hostUserId === userId) {
        endGroupCall(group.id, 'host-left')
        continue
      }
      if (group.participants.has(userId)) {
        group.participants.delete(userId)
        for (const participantId of group.participants.keys()) {
          sendToUser(participantId, {
            type: 'group:participant-left',
            callId: group.id,
            userId,
          })
        }
        if (group.participants.size === 0) groupCalls.delete(group.id)
      }
      group.invited.delete(userId)
    }
  }

  function handleClose(ws) {
    const userId = ws.userId
    if (!userId) return
    removeClient(ws)
    if (!isOnline(userId)) {
      broadcast({ type: 'presence', userId, online: false })
      endCallsForUser(userId)
      endGroupCallsForUser(userId)
    }
  }

  wss.on('connection', (ws) => {
    ws.userId = null
    ws.userName = ''
    ws.on('message', (raw) => {
      let msg
      try {
        msg = JSON.parse(raw.toString())
      } catch {
        return
      }
      if (!msg || typeof msg.type !== 'string') return
      handleMessage(ws, msg)
    })
    ws.on('close', () => handleClose(ws))
    ws.on('error', () => {})
  })

  const onUpgrade = (req, socket, head) => {
    try {
      const url = new URL(req.url ?? '/', 'http://localhost')
      if (url.pathname !== '/ws') return
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req)
      })
    } catch {
      // ignore malformed upgrade requests
    }
  }

  httpServer.on('upgrade', onUpgrade)

  function close() {
    httpServer.off('upgrade', onUpgrade)
    for (const timer of timers.values()) clearTimeout(timer)
    timers.clear()
    calls.clear()
    groupCalls.clear()
    for (const ws of wss.clients) {
      try {
        ws.terminate()
      } catch {
        // ignore
      }
    }
    wss.close()
  }

  return { close }
}
