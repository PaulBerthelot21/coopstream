import { prisma } from "@/lib/prisma"
import { isUniqueConstraint } from "@/lib/live/errors"
import { fromMs, toMs } from "@/lib/live/with-store"
import {
  hasPrismaRegieDelegates,
  isMissingRegieSchema,
  RegieSchemaMissingError,
} from "@/lib/regie/errors"
import type {
  RegieEvent,
  RegieEventStatus,
  RegieSession,
  RegieSessionSource,
  RegieTemplate,
} from "@/lib/regie/types"

export type RuntimeRow = {
  eventsubStatus: string | null
  lastHelixAt: number | null
  lastEventsubAt: number | null
}

type MemoryRoom = {
  sessions: RegieSession[]
  templates: Map<string, RegieTemplate>
  events: Map<string, RegieEvent>
  runtime: RuntimeRow
}

type MemoryDb = { byKey: Map<string, MemoryRoom> }

const globalForStore = globalThis as unknown as {
  __coopstreamRegieStore?: MemoryDb
}

function memoryDb(): MemoryDb {
  if (!globalForStore.__coopstreamRegieStore) {
    globalForStore.__coopstreamRegieStore = { byKey: new Map() }
  }
  return globalForStore.__coopstreamRegieStore
}

function emptyRuntime(): RuntimeRow {
  return { eventsubStatus: null, lastHelixAt: null, lastEventsubAt: null }
}

function memoryRoom(roomKey: string): MemoryRoom {
  const db = memoryDb()
  const existing = db.byKey.get(roomKey)
  if (existing) return existing
  const created: MemoryRoom = {
    sessions: [],
    templates: new Map(),
    events: new Map(),
    runtime: emptyRuntime(),
  }
  db.byKey.set(roomKey, created)
  return created
}

function prismaRegieReady(): boolean {
  return hasPrismaRegieDelegates(prisma)
}

async function prismaOrThrow<T>(op: () => Promise<T>): Promise<T> {
  try {
    return await op()
  } catch (error) {
    if (isMissingRegieSchema(error)) throw new RegieSchemaMissingError()
    throw error
  }
}

function asStatus(value: string): RegieEventStatus {
  if (
    value === "scheduled" ||
    value === "fired" ||
    value === "acked" ||
    value === "cancelled" ||
    value === "stale"
  ) {
    return value
  }
  return "scheduled"
}

function asSource(value: string): RegieSessionSource {
  return value === "simulation" ? "simulation" : "twitch"
}

function toSession(row: {
  id: string
  roomKey: string
  source: string
  twitchStreamId: string | null
  startedAt: Date
  endedAt: Date | null
  status: string
  category: string | null
  title: string | null
  eventsubStatus: string | null
}): RegieSession {
  return {
    id: row.id,
    roomKey: row.roomKey,
    source: asSource(row.source),
    twitchStreamId: row.twitchStreamId,
    startedAt: toMs(row.startedAt),
    endedAt: row.endedAt ? toMs(row.endedAt) : null,
    status: row.status === "live" ? "live" : "offline",
    category: row.category,
    title: row.title,
    eventsubStatus: row.eventsubStatus,
  }
}

function toEvent(row: {
  id: string
  sessionId: string
  templateId: string
  offsetMs: number
  toastType: string
  title: string
  message: string
  durationMs: number
  status: string
  dueAt: Date
  firedAt: Date | null
  ackedAt: Date | null
}): RegieEvent {
  return {
    id: row.id,
    sessionId: row.sessionId,
    templateId: row.templateId,
    offsetMs: row.offsetMs,
    toastType: row.toastType,
    title: row.title,
    message: row.message,
    durationMs: row.durationMs,
    status: asStatus(row.status),
    dueAt: toMs(row.dueAt),
    firedAt: row.firedAt ? toMs(row.firedAt) : null,
    ackedAt: row.ackedAt ? toMs(row.ackedAt) : null,
  }
}

export function resetMemoryRegieStore() {
  memoryDb().byKey.clear()
}

export async function getLiveSession(
  roomKey: string,
): Promise<RegieSession | null> {
  if (!prismaRegieReady()) {
    return memoryRoom(roomKey).sessions.find((s) => s.status === "live") ?? null
  }
  return prismaOrThrow(async () => {
    const row = await prisma.liveStreamSession.findFirst({
      where: { roomKey, status: "live" },
      orderBy: { startedAt: "desc" },
    })
    return row ? toSession(row) : null
  })
}

export async function getSessionById(
  id: string,
): Promise<RegieSession | null> {
  if (!prismaRegieReady()) {
    for (const room of memoryDb().byKey.values()) {
      const found = room.sessions.find((s) => s.id === id)
      if (found) return found
    }
    return null
  }
  return prismaOrThrow(async () => {
    const row = await prisma.liveStreamSession.findUnique({ where: { id } })
    return row ? toSession(row) : null
  })
}

export async function findSessionByTwitchStreamId(
  roomKey: string,
  twitchStreamId: string,
): Promise<RegieSession | null> {
  if (!prismaRegieReady()) {
    return (
      memoryRoom(roomKey).sessions.find(
        (s) => s.twitchStreamId === twitchStreamId,
      ) ?? null
    )
  }
  return prismaOrThrow(async () => {
    const row = await prisma.liveStreamSession.findFirst({
      where: { roomKey, twitchStreamId },
      orderBy: { startedAt: "desc" },
    })
    return row ? toSession(row) : null
  })
}

export async function createSession(session: RegieSession): Promise<RegieSession> {
  if (!prismaRegieReady()) {
    const room = memoryRoom(session.roomKey)
    if (room.sessions.some((s) => s.id === session.id)) {
      return room.sessions.find((s) => s.id === session.id) ?? session
    }
    room.sessions.push(session)
    return session
  }
  return prismaOrThrow(async () => {
    try {
      const row = await prisma.liveStreamSession.create({
        data: {
          id: session.id,
          roomKey: session.roomKey,
          source: session.source,
          twitchStreamId: session.twitchStreamId,
          startedAt: fromMs(session.startedAt),
          endedAt: session.endedAt ? fromMs(session.endedAt) : null,
          status: session.status,
          category: session.category,
          title: session.title,
          eventsubStatus: session.eventsubStatus,
        },
      })
      return toSession(row)
    } catch (error) {
      if (!isUniqueConstraint(error)) throw error
      const existing = await prisma.liveStreamSession.findUnique({
        where: { id: session.id },
      })
      if (!existing) throw error
      return toSession(existing)
    }
  })
}

export async function updateSession(
  id: string,
  data: Partial<
    Pick<
      RegieSession,
      | "status"
      | "endedAt"
      | "category"
      | "title"
      | "eventsubStatus"
      | "twitchStreamId"
      | "startedAt"
    >
  > & { lastReconciledAt?: number },
): Promise<void> {
  if (!prismaRegieReady()) {
    for (const room of memoryDb().byKey.values()) {
      const session = room.sessions.find((s) => s.id === id)
      if (!session) continue
      Object.assign(session, {
        ...data,
        endedAt: data.endedAt === undefined ? session.endedAt : data.endedAt,
      })
    }
    return
  }
  await prismaOrThrow(async () => {
    await prisma.liveStreamSession.update({
      where: { id },
      data: {
        ...(data.status ? { status: data.status } : {}),
        ...(data.endedAt !== undefined
          ? { endedAt: data.endedAt ? fromMs(data.endedAt) : null }
          : {}),
        ...(data.category !== undefined ? { category: data.category } : {}),
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.eventsubStatus !== undefined
          ? { eventsubStatus: data.eventsubStatus }
          : {}),
        ...(data.twitchStreamId !== undefined
          ? { twitchStreamId: data.twitchStreamId }
          : {}),
        ...(data.startedAt !== undefined
          ? { startedAt: fromMs(data.startedAt) }
          : {}),
        ...(data.lastReconciledAt !== undefined
          ? { lastReconciledAt: fromMs(data.lastReconciledAt) }
          : {}),
      },
    })
  })
}

export async function listTemplates(roomKey: string): Promise<RegieTemplate[]> {
  if (!prismaRegieReady()) {
    return [...memoryRoom(roomKey).templates.values()].sort(
      (a, b) => a.offsetMs - b.offsetMs,
    )
  }
  return prismaOrThrow(async () => {
    const rows = await prisma.liveRegieTemplate.findMany({
      where: { roomKey },
      orderBy: { offsetMs: "asc" },
    })
    return rows.map((row) => ({
      templateId: row.templateId,
      offsetMs: row.offsetMs,
      toastType: row.toastType,
      title: row.title,
      message: row.message,
      durationMs: row.durationMs,
    }))
  })
}

export async function upsertTemplate(
  roomKey: string,
  template: RegieTemplate,
): Promise<void> {
  if (!prismaRegieReady()) {
    memoryRoom(roomKey).templates.set(template.templateId, template)
    return
  }
  await prismaOrThrow(async () => {
    await prisma.liveRegieTemplate.upsert({
      where: {
        roomKey_templateId: { roomKey, templateId: template.templateId },
      },
      create: {
        id: `${roomKey}:${template.templateId}`,
        roomKey,
        templateId: template.templateId,
        offsetMs: template.offsetMs,
        toastType: template.toastType,
        title: template.title,
        message: template.message,
        durationMs: template.durationMs,
      },
      update: {
        offsetMs: template.offsetMs,
        toastType: template.toastType,
        title: template.title,
        message: template.message,
        durationMs: template.durationMs,
      },
    })
  })
}

export async function deleteTemplate(
  roomKey: string,
  templateId: string,
): Promise<void> {
  if (!prismaRegieReady()) {
    memoryRoom(roomKey).templates.delete(templateId)
    return
  }
  await prismaOrThrow(async () => {
    await prisma.liveRegieTemplate.deleteMany({
      where: { roomKey, templateId },
    })
  })
}

export async function listSessionEvents(
  sessionId: string,
): Promise<RegieEvent[]> {
  if (!prismaRegieReady()) {
    const events: RegieEvent[] = []
    for (const room of memoryDb().byKey.values()) {
      for (const event of room.events.values()) {
        if (event.sessionId === sessionId) events.push(event)
      }
    }
    return events.sort((a, b) => a.dueAt - b.dueAt)
  }
  return prismaOrThrow(async () => {
    const rows = await prisma.liveRegieEvent.findMany({
      where: { sessionId },
      orderBy: { dueAt: "asc" },
    })
    return rows.map(toEvent)
  })
}

export async function getEvent(id: string): Promise<RegieEvent | null> {
  if (!prismaRegieReady()) {
    for (const room of memoryDb().byKey.values()) {
      const found = room.events.get(id)
      if (found) return found
    }
    return null
  }
  return prismaOrThrow(async () => {
    const row = await prisma.liveRegieEvent.findUnique({ where: { id } })
    return row ? toEvent(row) : null
  })
}

export async function createEventIfAbsent(
  roomKey: string,
  event: RegieEvent,
): Promise<RegieEvent> {
  if (!prismaRegieReady()) {
    const room = memoryRoom(roomKey)
    const existing = room.events.get(event.id)
    if (existing) return existing
    room.events.set(event.id, event)
    return event
  }
  return prismaOrThrow(async () => {
    try {
      const row = await prisma.liveRegieEvent.create({
        data: {
          id: event.id,
          roomKey,
          sessionId: event.sessionId,
          templateId: event.templateId,
          offsetMs: event.offsetMs,
          toastType: event.toastType,
          title: event.title,
          message: event.message,
          durationMs: event.durationMs,
          status: event.status,
          dueAt: fromMs(event.dueAt),
          firedAt: event.firedAt ? fromMs(event.firedAt) : null,
          ackedAt: event.ackedAt ? fromMs(event.ackedAt) : null,
        },
      })
      return toEvent(row)
    } catch (error) {
      if (!isUniqueConstraint(error)) throw error
      const existing = await prisma.liveRegieEvent.findUnique({
        where: { id: event.id },
      })
      if (existing) return toEvent(existing)
      const byTemplate = await prisma.liveRegieEvent.findUnique({
        where: {
          sessionId_templateId: {
            sessionId: event.sessionId,
            templateId: event.templateId,
          },
        },
      })
      if (byTemplate) return toEvent(byTemplate)
      throw error
    }
  })
}

export async function updateScheduledEvent(
  id: string,
  data: Pick<
    RegieEvent,
    "offsetMs" | "toastType" | "title" | "message" | "durationMs" | "dueAt"
  >,
): Promise<void> {
  if (!prismaRegieReady()) {
    for (const room of memoryDb().byKey.values()) {
      const event = room.events.get(id)
      if (!event || event.status !== "scheduled") continue
      Object.assign(event, data)
    }
    return
  }
  await prismaOrThrow(async () => {
    await prisma.liveRegieEvent.updateMany({
      where: { id, status: "scheduled" },
      data: {
        offsetMs: data.offsetMs,
        toastType: data.toastType,
        title: data.title,
        message: data.message,
        durationMs: data.durationMs,
        dueAt: fromMs(data.dueAt),
      },
    })
  })
}

/** Passe scheduled → fired de façon atomique. Retourne true si CET appel a gagné. */
export async function claimFire(
  id: string,
  now: number,
): Promise<boolean> {
  if (!prismaRegieReady()) {
    for (const room of memoryDb().byKey.values()) {
      const event = room.events.get(id)
      if (!event) continue
      if (event.status !== "scheduled") return false
      event.status = "fired"
      event.firedAt = now
      return true
    }
    return false
  }
  return prismaOrThrow(async () => {
    const result = await prisma.liveRegieEvent.updateMany({
      where: { id, status: "scheduled" },
      data: { status: "fired", firedAt: fromMs(now) },
    })
    return result.count === 1
  })
}

export async function markStatus(
  id: string,
  from: RegieEventStatus | RegieEventStatus[],
  to: RegieEventStatus,
  extra?: { ackedAt?: number },
): Promise<boolean> {
  const fromList = Array.isArray(from) ? from : [from]
  if (!prismaRegieReady()) {
    for (const room of memoryDb().byKey.values()) {
      const event = room.events.get(id)
      if (!event) continue
      if (!fromList.includes(event.status)) return false
      event.status = to
      if (extra?.ackedAt) event.ackedAt = extra.ackedAt
      return true
    }
    return false
  }
  return prismaOrThrow(async () => {
    const result = await prisma.liveRegieEvent.updateMany({
      where: { id, status: { in: fromList } },
      data: {
        status: to,
        ...(extra?.ackedAt ? { ackedAt: fromMs(extra.ackedAt) } : {}),
      },
    })
    return result.count === 1
  })
}

export async function getRuntime(roomKey: string): Promise<RuntimeRow> {
  if (!prismaRegieReady()) return { ...memoryRoom(roomKey).runtime }
  return prismaOrThrow(async () => {
    const row = await prisma.liveRegieRuntime.findUnique({
      where: { roomKey },
    })
    if (!row) return emptyRuntime()
    return {
      eventsubStatus: row.eventsubStatus,
      lastHelixAt: row.lastHelixAt ? toMs(row.lastHelixAt) : null,
      lastEventsubAt: row.lastEventsubAt ? toMs(row.lastEventsubAt) : null,
    }
  })
}

export async function patchRuntime(
  roomKey: string,
  data: Partial<RuntimeRow>,
): Promise<void> {
  if (!prismaRegieReady()) {
    const runtime = memoryRoom(roomKey).runtime
    Object.assign(runtime, data)
    return
  }
  await prismaOrThrow(async () => {
    await prisma.liveRegieRuntime.upsert({
      where: { roomKey },
      create: {
        roomKey,
        eventsubStatus: data.eventsubStatus ?? null,
        lastHelixAt:
          data.lastHelixAt != null ? fromMs(data.lastHelixAt) : null,
        lastEventsubAt:
          data.lastEventsubAt != null ? fromMs(data.lastEventsubAt) : null,
      },
      update: {
        ...(data.eventsubStatus !== undefined
          ? { eventsubStatus: data.eventsubStatus }
          : {}),
        ...(data.lastHelixAt !== undefined
          ? {
              lastHelixAt:
                data.lastHelixAt != null ? fromMs(data.lastHelixAt) : null,
            }
          : {}),
        ...(data.lastEventsubAt !== undefined
          ? {
              lastEventsubAt:
                data.lastEventsubAt != null
                  ? fromMs(data.lastEventsubAt)
                  : null,
            }
          : {}),
      },
    })
  })
}

export async function findRoomByTwitchUserId(
  twitchUserId: string,
): Promise<{ key: string; userId: string } | null> {
  try {
    const account = await prisma.account.findFirst({
      where: { providerId: "twitch", accountId: twitchUserId },
      select: { userId: true },
    })
    if (!account?.userId) return null
    const room = await prisma.coopStreamRoom.findFirst({
      where: { userId: account.userId },
      select: { key: true, userId: true },
    })
    if (!room?.userId) return null
    return { key: room.key, userId: room.userId }
  } catch {
    return null
  }
}

export async function getRoomOwner(
  roomKey: string,
): Promise<{ userId: string | null } | null> {
  try {
    const room = await prisma.coopStreamRoom.findUnique({
      where: { key: roomKey },
      select: { userId: true },
    })
    if (!room) return null
    return { userId: room.userId }
  } catch {
    return null
  }
}

export async function getTwitchAccountId(
  userId: string,
): Promise<string | null> {
  try {
    const account = await prisma.account.findFirst({
      where: { userId, providerId: "twitch" },
      select: { accountId: true },
    })
    return account?.accountId ?? null
  } catch {
    return null
  }
}
