import { AsyncLocalStorage } from "node:async_hooks"

import { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"
import { isUniqueConstraint } from "@/lib/live/errors"
import { fromMs, toMs } from "@/lib/live/with-store"
import {
  hasPrismaRegieDelegates,
  isMissingRegieSchema,
  RegieSchemaMissingError,
} from "@/lib/regie/errors"
import type {
  JournalEvent,
  RegieEvent,
  RegieEventKind,
  RegieEventStatus,
  RegieSession,
  RegieSessionSource,
  RegieTemplate,
} from "@/lib/regie/types"
import {
  JOURNAL_MAX_EVENTS,
  normalizeTemplate,
  sanitizeEventKind,
} from "@/lib/regie/types"

export type RuntimeRow = {
  eventsubStatus: string | null
  lastHelixAt: number | null
  lastEventsubAt: number | null
  lastKeepaliveAt: number | null
  eventsubSessionId: string | null
  keepaliveTimeoutSec: number | null
  subscriptionsOk: boolean | null
  lastSubscriptionCheckAt: number | null
  lastTwitchEventAt: number | null
}

export type PreviewCue = {
  id: string
  templateId: string
  kind: RegieEventKind
  toastType: string
  title: string
  message: string
  durationMs: number
  firedAt: number
  displayedAt: number | null
}

type MemoryRoom = {
  sessions: RegieSession[]
  templates: Map<string, RegieTemplate>
  events: Map<string, RegieEvent>
  runtime: RuntimeRow
  previewCue: PreviewCue | null
  twitchMessages: Map<string, { type: string; eventAt: number }>
  journal: JournalEvent[]
}

type MemoryDb = { byKey: Map<string, MemoryRoom> }

const globalForStore = globalThis as unknown as {
  __coopstreamRegieStore?: MemoryDb
  __coopstreamRegieLocks?: Map<string, Promise<void>>
  __coopstreamRegieFailAfterDedupe?: boolean
}

type RegieDb = Prisma.TransactionClient | typeof prisma

const regieTxAls = new AsyncLocalStorage<Prisma.TransactionClient>()

function db(): RegieDb {
  return regieTxAls.getStore() ?? prisma
}

let savepointSeq = 0

/** En transaction PostgreSQL, une violation unique abortit le lot : on isole avec un savepoint. */
async function withUniqueSavepoint<T>(
  op: () => Promise<T>,
  onUnique: (error: unknown) => Promise<T>,
): Promise<T> {
  const tx = regieTxAls.getStore()
  if (!tx) {
    try {
      return await op()
    } catch (error) {
      if (isUniqueConstraint(error)) return onUnique(error)
      throw error
    }
  }
  const name = `regie_sp_${(savepointSeq += 1)}`
  await tx.$executeRawUnsafe(`SAVEPOINT ${name}`)
  try {
    const result = await op()
    await tx.$executeRawUnsafe(`RELEASE SAVEPOINT ${name}`)
    return result
  } catch (error) {
    await tx.$executeRawUnsafe(`ROLLBACK TO SAVEPOINT ${name}`)
    await tx.$executeRawUnsafe(`RELEASE SAVEPOINT ${name}`)
    if (isUniqueConstraint(error)) return onUnique(error)
    throw error
  }
}

export function isRegieTxActive(): boolean {
  return Boolean(regieTxAls.getStore())
}

export function setRegieFailAfterDedupe(enabled: boolean) {
  globalForStore.__coopstreamRegieFailAfterDedupe = enabled
}

export function consumeRegieFailAfterDedupe(): boolean {
  if (!globalForStore.__coopstreamRegieFailAfterDedupe) return false
  globalForStore.__coopstreamRegieFailAfterDedupe = false
  return true
}

function memoryDb(): MemoryDb {
  if (!globalForStore.__coopstreamRegieStore) {
    globalForStore.__coopstreamRegieStore = { byKey: new Map() }
  }
  return globalForStore.__coopstreamRegieStore
}

function emptyRuntime(): RuntimeRow {
  return {
    eventsubStatus: null,
    lastHelixAt: null,
    lastEventsubAt: null,
    lastKeepaliveAt: null,
    eventsubSessionId: null,
    keepaliveTimeoutSec: null,
    subscriptionsOk: null,
    lastSubscriptionCheckAt: null,
    lastTwitchEventAt: null,
  }
}

function templateKey(source: string, templateId: string) {
  return `${source}:${templateId}`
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
    previewCue: null,
    twitchMessages: new Map(),
    journal: [],
  }
  db.byKey.set(roomKey, created)
  return created
}

function prismaRegieReady(): boolean {
  return hasPrismaRegieDelegates(prisma)
}

function prismaPreviewReady(): boolean {
  if (!prismaRegieReady()) return false
  const preview = (
    prisma as unknown as {
      liveRegiePreview?: { findUnique?: unknown }
    }
  ).liveRegiePreview
  return typeof preview?.findUnique === "function"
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
    value === "queued" ||
    value === "playing" ||
    value === "fired" ||
    value === "acked" ||
    value === "cancelled" ||
    value === "stale"
  ) {
    return value === "fired" ? "queued" : value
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
  lastTwitchEventAt?: Date | null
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
    lastTwitchEventAt: row.lastTwitchEventAt ? toMs(row.lastTwitchEventAt) : null,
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
  kind?: string | null
  status: string
  dueAt: Date
  firedAt: Date | null
  queuedAt?: Date | null
  playingAt?: Date | null
  displayedAt?: Date | null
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
    kind: sanitizeEventKind(row.kind),
    status: asStatus(row.status),
    dueAt: toMs(row.dueAt),
    firedAt: row.firedAt ? toMs(row.firedAt) : null,
    queuedAt: row.queuedAt ? toMs(row.queuedAt) : row.firedAt ? toMs(row.firedAt) : null,
    playingAt: row.playingAt ? toMs(row.playingAt) : null,
    displayedAt: row.displayedAt ? toMs(row.displayedAt) : null,
    ackedAt: row.ackedAt ? toMs(row.ackedAt) : null,
  }
}

function memoryLocks() {
  if (!globalForStore.__coopstreamRegieLocks) {
    globalForStore.__coopstreamRegieLocks = new Map()
  }
  return globalForStore.__coopstreamRegieLocks
}

function cloneMemoryRoom(room: MemoryRoom): MemoryRoom {
  return {
    sessions: room.sessions.map((session) => ({ ...session })),
    templates: new Map(
      [...room.templates.entries()].map(([key, value]) => [key, { ...value }]),
    ),
    events: new Map(
      [...room.events.entries()].map(([key, value]) => [key, { ...value }]),
    ),
    runtime: { ...room.runtime },
    previewCue: room.previewCue ? { ...room.previewCue } : null,
    twitchMessages: new Map(room.twitchMessages),
    journal: room.journal.map((event) => ({
      ...event,
      payload: { ...event.payload },
    })),
  }
}

function restoreMemoryRoom(roomKey: string, snapshot: MemoryRoom) {
  memoryDb().byKey.set(roomKey, snapshot)
}

/** Sérialise le traitement EventSub / file de toasts par room. */
export async function withRegieRoomLock<T>(
  roomKey: string,
  fn: () => Promise<T>,
): Promise<T> {
  if (regieTxAls.getStore()) {
    return fn()
  }
  if (!prismaRegieReady()) {
    const locks = memoryLocks()
    const previous = locks.get(roomKey) ?? Promise.resolve()
    let release: () => void = () => {}
    const current = new Promise<void>((resolve) => {
      release = resolve
    })
    locks.set(
      roomKey,
      previous.then(() => current),
    )
    await previous
    const snapshot = cloneMemoryRoom(memoryRoom(roomKey))
    try {
      return await fn()
    } catch (error) {
      restoreMemoryRoom(roomKey, snapshot)
      throw error
    } finally {
      release()
    }
  }
  return prismaOrThrow(() =>
    prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`regie:${roomKey}`}))`
        return regieTxAls.run(tx, fn)
      },
      { maxWait: 10_000, timeout: 20_000 },
    ),
  )
}

function toJournal(row: {
  id: string
  sessionId: string | null
  source: string
  at: Date
  offsetMs: number
  type: string
  payload: unknown
  test: boolean
}): JournalEvent {
  const payload =
    row.payload && typeof row.payload === "object" && !Array.isArray(row.payload)
      ? (row.payload as Record<string, unknown>)
      : {}
  return {
    id: row.id,
    sessionId: row.sessionId,
    source: row.source,
    at: toMs(row.at),
    offsetMs: row.offsetMs,
    type: row.type,
    payload,
    test: row.test,
  }
}

export function resetMemoryRegieStore() {
  memoryDb().byKey.clear()
  memoryLocks().clear()
  globalForStore.__coopstreamRegieFailAfterDedupe = false
}

export async function getLiveSession(
  roomKey: string,
): Promise<RegieSession | null> {
  if (!prismaRegieReady()) {
    return memoryRoom(roomKey).sessions.find((s) => s.status === "live") ?? null
  }
  return prismaOrThrow(async () => {
    const row = await db().liveStreamSession.findFirst({
      where: { roomKey, status: "live" },
      orderBy: { startedAt: "desc" },
    })
    return row ? toSession(row) : null
  })
}

export async function getLatestSession(
  roomKey: string,
): Promise<RegieSession | null> {
  if (!prismaRegieReady()) {
    const sessions = [...memoryRoom(roomKey).sessions].sort(
      (a, b) => b.startedAt - a.startedAt,
    )
    return sessions[0] ?? null
  }
  return prismaOrThrow(async () => {
    const row = await db().liveStreamSession.findFirst({
      where: { roomKey },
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
    const row = await db().liveStreamSession.findUnique({ where: { id } })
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
    const row = await db().liveStreamSession.findFirst({
      where: { roomKey, twitchStreamId },
      orderBy: { startedAt: "desc" },
    })
    return row ? toSession(row) : null
  })
}

export async function listLiveSessions(roomKey: string): Promise<RegieSession[]> {
  if (!prismaRegieReady()) {
    return memoryRoom(roomKey).sessions.filter((s) => s.status === "live")
  }
  return prismaOrThrow(async () => {
    const rows = await db().liveStreamSession.findMany({
      where: { roomKey, status: "live" },
    })
    return rows.map(toSession)
  })
}

export async function createSession(session: RegieSession): Promise<RegieSession> {
  if (!prismaRegieReady()) {
    const room = memoryRoom(session.roomKey)
    const live = room.sessions.find((s) => s.status === "live")
    if (live) return live
    if (room.sessions.some((s) => s.id === session.id)) {
      return room.sessions.find((s) => s.id === session.id) ?? session
    }
    room.sessions.push(session)
    return session
  }
  return prismaOrThrow(async () => {
    return withUniqueSavepoint(
      async () => {
        const row = await db().liveStreamSession.create({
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
            lastTwitchEventAt: session.lastTwitchEventAt
              ? fromMs(session.lastTwitchEventAt)
              : null,
          },
        })
        return toSession(row)
      },
      async (error) => {
        const live = await db().liveStreamSession.findFirst({
          where: { roomKey: session.roomKey, status: "live" },
          orderBy: { startedAt: "desc" },
        })
        if (live) return toSession(live)
        const existing = await db().liveStreamSession.findUnique({
          where: { id: session.id },
        })
        if (!existing) throw error
        return toSession(existing)
      },
    )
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
      | "lastTwitchEventAt"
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
    await db().liveStreamSession.update({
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
        ...(data.lastTwitchEventAt !== undefined
          ? {
              lastTwitchEventAt: data.lastTwitchEventAt
                ? fromMs(data.lastTwitchEventAt)
                : null,
            }
          : {}),
      },
    })
  })
}

/** Termine les sessions live surnuméraires ; conserve `keepId` s’il est encore live. */
export async function closeExtraLiveSessions(
  roomKey: string,
  keepId: string,
  now: number,
): Promise<void> {
  if (!prismaRegieReady()) {
    for (const session of memoryRoom(roomKey).sessions) {
      if (session.status === "live" && session.id !== keepId) {
        session.status = "offline"
        session.endedAt = now
      }
    }
    return
  }
  await prismaOrThrow(async () => {
    await db().liveStreamSession.updateMany({
      where: { roomKey, status: "live", id: { not: keepId } },
      data: { status: "offline", endedAt: fromMs(now) },
    })
  })
}

export async function listTemplates(
  roomKey: string,
  source?: RegieSessionSource,
): Promise<RegieTemplate[]> {
  if (!prismaRegieReady()) {
    return [...memoryRoom(roomKey).templates.values()]
      .filter((item) => (source ? item.source === source : true))
      .map((item) => normalizeTemplate(item))
      .sort((a, b) => a.offsetMs - b.offsetMs)
  }
  return prismaOrThrow(async () => {
    try {
      const rows = await db().liveRegieTemplate.findMany({
        where: { roomKey, ...(source ? { source } : {}) },
        orderBy: { offsetMs: "asc" },
      })
      return rows.map((row) =>
        normalizeTemplate({
          templateId: row.templateId,
          source: asSource(row.source),
          offsetMs: row.offsetMs,
          toastType: row.toastType,
          title: row.title,
          message: row.message,
          durationMs: row.durationMs,
          kind: (row as { kind?: string }).kind as RegieEventKind | undefined,
          enabled: (row as { enabled?: boolean }).enabled,
          intervalMs: (row as { intervalMs?: number | null }).intervalMs,
        }),
      )
    } catch (error) {
      if (!isMissingRegieSchema(error)) throw error
      const rows = await db().liveRegieTemplate.findMany({
        where: { roomKey, ...(source ? { source } : {}) },
        orderBy: { offsetMs: "asc" },
        select: {
          templateId: true,
          source: true,
          offsetMs: true,
          toastType: true,
          title: true,
          message: true,
          durationMs: true,
        },
      })
      return rows.map((row) =>
        normalizeTemplate({
          templateId: row.templateId,
          source: asSource(row.source),
          offsetMs: row.offsetMs,
          toastType: row.toastType,
          title: row.title,
          message: row.message,
          durationMs: row.durationMs,
        }),
      )
    }
  })
}

export async function upsertTemplate(
  roomKey: string,
  template: RegieTemplate,
): Promise<void> {
  const next = normalizeTemplate(template)
  if (!prismaRegieReady()) {
    memoryRoom(roomKey).templates.set(
      templateKey(next.source, next.templateId),
      next,
    )
    return
  }
  await prismaOrThrow(async () => {
    const where = {
      roomKey_source_templateId: {
        roomKey,
        source: next.source,
        templateId: next.templateId,
      },
    }
    try {
      await db().liveRegieTemplate.upsert({
        where,
        create: {
          id: `${roomKey}:${next.source}:${next.templateId}`,
          roomKey,
          templateId: next.templateId,
          source: next.source,
          offsetMs: next.offsetMs,
          toastType: next.toastType,
          title: next.title,
          message: next.message,
          durationMs: next.durationMs,
          kind: next.kind,
          enabled: next.enabled,
          intervalMs: next.intervalMs,
        },
        update: {
          offsetMs: next.offsetMs,
          toastType: next.toastType,
          title: next.title,
          message: next.message,
          durationMs: next.durationMs,
          kind: next.kind,
          enabled: next.enabled,
          intervalMs: next.intervalMs,
        },
      })
    } catch (error) {
      if (!isMissingRegieSchema(error)) throw error
      if (next.kind !== "toast" || next.enabled === false || next.intervalMs) {
        throw new Error(
          "Migration programmation manquante : récurrence, promo et activation indisponibles.",
        )
      }
      await db().liveRegieTemplate.upsert({
        where,
        create: {
          id: `${roomKey}:${next.source}:${next.templateId}`,
          roomKey,
          templateId: next.templateId,
          source: next.source,
          offsetMs: next.offsetMs,
          toastType: next.toastType,
          title: next.title,
          message: next.message,
          durationMs: next.durationMs,
        },
        update: {
          offsetMs: next.offsetMs,
          toastType: next.toastType,
          title: next.title,
          message: next.message,
          durationMs: next.durationMs,
        },
      })
    }
  })
}

export async function deleteTemplate(
  roomKey: string,
  templateId: string,
  source?: RegieSessionSource,
): Promise<void> {
  if (!prismaRegieReady()) {
    const room = memoryRoom(roomKey)
    if (source) {
      room.templates.delete(templateKey(source, templateId))
      return
    }
    for (const key of [...room.templates.keys()]) {
      if (key.endsWith(`:${templateId}`)) room.templates.delete(key)
    }
    return
  }
  await prismaOrThrow(async () => {
    await db().liveRegieTemplate.deleteMany({
      where: { roomKey, templateId, ...(source ? { source } : {}) },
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
    return events
      .map((event) => ({ ...event, kind: sanitizeEventKind(event.kind) }))
      .sort((a, b) => a.dueAt - b.dueAt)
  }
  return prismaOrThrow(async () => {
    try {
      const rows = await db().liveRegieEvent.findMany({
        where: { sessionId },
        orderBy: { dueAt: "asc" },
      })
      return rows.map(toEvent)
    } catch (error) {
      if (!isMissingRegieSchema(error)) throw error
      const rows = await db().liveRegieEvent.findMany({
        where: { sessionId },
        orderBy: { dueAt: "asc" },
        select: {
          id: true,
          sessionId: true,
          templateId: true,
          offsetMs: true,
          toastType: true,
          title: true,
          message: true,
          durationMs: true,
          status: true,
          dueAt: true,
          firedAt: true,
          queuedAt: true,
          playingAt: true,
          displayedAt: true,
          ackedAt: true,
        },
      })
      return rows.map(toEvent)
    }
  })
}

export async function getEvent(id: string): Promise<RegieEvent | null> {
  if (!prismaRegieReady()) {
    for (const room of memoryDb().byKey.values()) {
      const found = room.events.get(id)
      if (found) return { ...found, kind: sanitizeEventKind(found.kind) }
    }
    return null
  }
  return prismaOrThrow(async () => {
    try {
      const row = await db().liveRegieEvent.findUnique({ where: { id } })
      return row ? toEvent(row) : null
    } catch (error) {
      if (!isMissingRegieSchema(error)) throw error
      const row = await db().liveRegieEvent.findUnique({
        where: { id },
        select: {
          id: true,
          sessionId: true,
          templateId: true,
          offsetMs: true,
          toastType: true,
          title: true,
          message: true,
          durationMs: true,
          status: true,
          dueAt: true,
          firedAt: true,
          queuedAt: true,
          playingAt: true,
          displayedAt: true,
          ackedAt: true,
        },
      })
      return row ? toEvent(row) : null
    }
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
    return withUniqueSavepoint(
      async () => {
        const base = {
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
            queuedAt: event.queuedAt ? fromMs(event.queuedAt) : null,
            playingAt: event.playingAt ? fromMs(event.playingAt) : null,
            displayedAt: event.displayedAt ? fromMs(event.displayedAt) : null,
            ackedAt: event.ackedAt ? fromMs(event.ackedAt) : null,
        }
        try {
          const row = await db().liveRegieEvent.create({
            data: { ...base, kind: event.kind ?? "toast" },
          })
          return toEvent(row)
        } catch (error) {
          if (!isMissingRegieSchema(error)) throw error
          const row = await db().liveRegieEvent.create({ data: base })
          return toEvent(row)
        }
      },
      async (error) => {
        const existing = await db().liveRegieEvent.findUnique({
          where: { id: event.id },
        })
        if (existing) return toEvent(existing)
        const byTemplate = await db().liveRegieEvent.findUnique({
          where: {
            sessionId_templateId: {
              sessionId: event.sessionId,
              templateId: event.templateId,
            },
          },
        })
        if (byTemplate) return toEvent(byTemplate)
        throw error
      },
    )
  })
}

export async function updateScheduledEvent(
  id: string,
  data: Pick<
    RegieEvent,
    "offsetMs" | "toastType" | "title" | "message" | "durationMs" | "dueAt" | "kind"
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
    const payload = {
      offsetMs: data.offsetMs,
      toastType: data.toastType,
      title: data.title,
      message: data.message,
      durationMs: data.durationMs,
      dueAt: fromMs(data.dueAt),
    }
    try {
      await db().liveRegieEvent.updateMany({
        where: { id, status: "scheduled" },
        data: { ...payload, kind: data.kind ?? "toast" },
      })
    } catch (error) {
      if (!isMissingRegieSchema(error)) throw error
      await db().liveRegieEvent.updateMany({
        where: { id, status: "scheduled" },
        data: payload,
      })
    }
  })
}

/** scheduled → queued de façon atomique. */
export async function claimQueue(
  id: string,
  now: number,
): Promise<boolean> {
  if (!prismaRegieReady()) {
    for (const room of memoryDb().byKey.values()) {
      const event = room.events.get(id)
      if (!event) continue
      if (event.status !== "scheduled") return false
      event.status = "queued"
      event.queuedAt = now
      event.firedAt = now
      return true
    }
    return false
  }
  return prismaOrThrow(async () => {
    const result = await db().liveRegieEvent.updateMany({
      where: { id, status: "scheduled" },
      data: { status: "queued", queuedAt: fromMs(now), firedAt: fromMs(now) },
    })
    return result.count === 1
  })
}

/** @deprecated alias conservé pour les appels existants : enqueue FIFO. */
export async function claimFire(id: string, now: number): Promise<boolean> {
  return claimQueue(id, now)
}

/** queued → playing si aucun autre toast n’est déjà à l’antenne. */
export async function claimPlaying(
  sessionId: string,
  id: string,
  now: number,
): Promise<boolean> {
  if (!prismaRegieReady()) {
    for (const room of memoryDb().byKey.values()) {
      const event = room.events.get(id)
      if (!event) continue
      const playing = [...room.events.values()].some(
        (item) => item.status === "playing",
      )
      if (playing) return false
      if (event.status !== "queued") return false
      if (event.sessionId !== sessionId) return false
      event.status = "playing"
      event.playingAt = now
      return true
    }
    return false
  }
  return prismaOrThrow(async () => {
    const runUpdate = async () => {
      const updated = await db().$executeRaw`
        UPDATE "LiveRegieEvent"
        SET "status" = 'playing', "playingAt" = ${fromMs(now)}, "updatedAt" = ${fromMs(now)}
        WHERE "id" = ${id}
          AND "sessionId" = ${sessionId}
          AND "status" = 'queued'
          AND NOT EXISTS (
            SELECT 1 FROM "LiveRegieEvent" AS playing
            WHERE playing."roomKey" = "LiveRegieEvent"."roomKey"
              AND playing."status" = 'playing'
          )
      `
      if (updated === 1) return true
      const current = await db().liveRegieEvent.findFirst({
        where: { sessionId, status: "playing" },
        select: { id: true },
      })
      return current?.id === id
    }
    try {
      return await withUniqueSavepoint(runUpdate, async () => {
        const current = await db().liveRegieEvent.findFirst({
          where: { sessionId, status: "playing" },
          select: { id: true },
        })
        return current?.id === id
      })
    } catch (error) {
      if (!isUniqueConstraint(error) && (error as { code?: string }).code !== "P2010") {
        const message = error instanceof Error ? error.message : ""
        if (!/unique|duplicate/i.test(message)) throw error
      }
      const current = await db().liveRegieEvent.findFirst({
        where: { sessionId, status: "playing" },
        select: { id: true },
      })
      return current?.id === id
    }
  })
}

/** playing → affiché. Refuse tout autre statut, y compris `queued`. */
export async function markDisplayed(
  id: string,
  now: number,
): Promise<boolean> {
  if (!prismaRegieReady()) {
    for (const room of memoryDb().byKey.values()) {
      const event = room.events.get(id)
      if (!event) continue
      if (event.status !== "playing") return false
      if (event.displayedAt == null) event.displayedAt = now
      return true
    }
    return false
  }
  return prismaOrThrow(async () => {
    const already = await db().liveRegieEvent.findUnique({
      where: { id },
      select: { status: true, displayedAt: true },
    })
    if (already?.status === "playing" && already.displayedAt) return true
    const result = await db().liveRegieEvent.updateMany({
      where: { id, status: "playing", displayedAt: null },
      data: { displayedAt: fromMs(now) },
    })
    return result.count === 1
  })
}

export async function getPlayingEvent(
  sessionId: string,
): Promise<RegieEvent | null> {
  const events = await listSessionEvents(sessionId)
  return events.find((event) => event.status === "playing") ?? null
}

export async function getPlayingEventForRoom(
  roomKey: string,
): Promise<RegieEvent | null> {
  if (!prismaRegieReady()) {
    return (
      [...memoryRoom(roomKey).events.values()].find(
        (event) => event.status === "playing",
      ) ?? null
    )
  }
  return prismaOrThrow(async () => {
    try {
      const row = await db().liveRegieEvent.findFirst({
        where: { roomKey, status: "playing" },
      })
      return row ? toEvent(row) : null
    } catch (error) {
      if (!isMissingRegieSchema(error)) throw error
      const row = await db().liveRegieEvent.findFirst({
        where: { roomKey, status: "playing" },
        select: {
          id: true,
          sessionId: true,
          templateId: true,
          offsetMs: true,
          toastType: true,
          title: true,
          message: true,
          durationMs: true,
          status: true,
          dueAt: true,
          firedAt: true,
          queuedAt: true,
          playingAt: true,
          displayedAt: true,
          ackedAt: true,
        },
      })
      return row ? toEvent(row) : null
    }
  })
}

export async function markStatus(
  id: string,
  from: RegieEventStatus | RegieEventStatus[],
  to: RegieEventStatus,
  extra?: { ackedAt?: number; playingAt?: number; displayedAt?: number },
): Promise<boolean> {
  const fromList = Array.isArray(from) ? from : [from]
  if (!prismaRegieReady()) {
    for (const room of memoryDb().byKey.values()) {
      const event = room.events.get(id)
      if (!event) continue
      if (!fromList.includes(event.status)) return false
      event.status = to
      if (extra?.ackedAt) event.ackedAt = extra.ackedAt
      if (extra?.playingAt) event.playingAt = extra.playingAt
      if (extra?.displayedAt) event.displayedAt = extra.displayedAt
      return true
    }
    return false
  }
  return prismaOrThrow(async () => {
    const result = await db().liveRegieEvent.updateMany({
      where: { id, status: { in: fromList } },
      data: {
        status: to,
        ...(extra?.ackedAt ? { ackedAt: fromMs(extra.ackedAt) } : {}),
        ...(extra?.playingAt ? { playingAt: fromMs(extra.playingAt) } : {}),
        ...(extra?.displayedAt ? { displayedAt: fromMs(extra.displayedAt) } : {}),
      },
    })
    return result.count === 1
  })
}

export async function getRuntime(roomKey: string): Promise<RuntimeRow> {
  if (!prismaRegieReady()) return { ...memoryRoom(roomKey).runtime }
  return prismaOrThrow(async () => {
    const row = await db().liveRegieRuntime.findUnique({
      where: { roomKey },
    })
    if (!row) return emptyRuntime()
    return {
      eventsubStatus: row.eventsubStatus,
      lastHelixAt: row.lastHelixAt ? toMs(row.lastHelixAt) : null,
      lastEventsubAt: row.lastEventsubAt ? toMs(row.lastEventsubAt) : null,
      lastKeepaliveAt: row.lastKeepaliveAt ? toMs(row.lastKeepaliveAt) : null,
      eventsubSessionId: row.eventsubSessionId,
      keepaliveTimeoutSec: row.keepaliveTimeoutSec,
      subscriptionsOk: row.subscriptionsOk,
      lastSubscriptionCheckAt: row.lastSubscriptionCheckAt
        ? toMs(row.lastSubscriptionCheckAt)
        : null,
      lastTwitchEventAt: row.lastTwitchEventAt
        ? toMs(row.lastTwitchEventAt)
        : null,
    }
  })
}

export async function patchRuntime(
  roomKey: string,
  data: Partial<RuntimeRow>,
): Promise<void> {
  if (!prismaRegieReady()) {
    const runtime = memoryRoom(roomKey).runtime
    const nextWatermark =
      data.lastTwitchEventAt != null
        ? Math.max(runtime.lastTwitchEventAt ?? 0, data.lastTwitchEventAt)
        : data.lastTwitchEventAt
    Object.assign(runtime, data, {
      ...(data.lastTwitchEventAt !== undefined
        ? { lastTwitchEventAt: nextWatermark ?? runtime.lastTwitchEventAt }
        : {}),
    })
    return
  }
  await prismaOrThrow(async () => {
    const existing = await db().liveRegieRuntime.findUnique({
      where: { roomKey },
      select: { lastTwitchEventAt: true },
    })
    const incomingWatermark = data.lastTwitchEventAt
    const previousWatermark = existing?.lastTwitchEventAt
      ? toMs(existing.lastTwitchEventAt)
      : null
    const monotonicWatermark =
      incomingWatermark == null
        ? incomingWatermark
        : previousWatermark == null
          ? incomingWatermark
          : Math.max(previousWatermark, incomingWatermark)
    await db().liveRegieRuntime.upsert({
      where: { roomKey },
      create: {
        roomKey,
        eventsubStatus: data.eventsubStatus ?? null,
        lastHelixAt:
          data.lastHelixAt != null ? fromMs(data.lastHelixAt) : null,
        lastEventsubAt:
          data.lastEventsubAt != null ? fromMs(data.lastEventsubAt) : null,
        lastKeepaliveAt:
          data.lastKeepaliveAt != null ? fromMs(data.lastKeepaliveAt) : null,
        eventsubSessionId: data.eventsubSessionId ?? null,
        keepaliveTimeoutSec: data.keepaliveTimeoutSec ?? null,
        subscriptionsOk: data.subscriptionsOk ?? null,
        lastSubscriptionCheckAt:
          data.lastSubscriptionCheckAt != null
            ? fromMs(data.lastSubscriptionCheckAt)
            : null,
        lastTwitchEventAt:
          monotonicWatermark != null ? fromMs(monotonicWatermark) : null,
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
        ...(data.lastKeepaliveAt !== undefined
          ? {
              lastKeepaliveAt:
                data.lastKeepaliveAt != null
                  ? fromMs(data.lastKeepaliveAt)
                  : null,
            }
          : {}),
        ...(data.eventsubSessionId !== undefined
          ? { eventsubSessionId: data.eventsubSessionId }
          : {}),
        ...(data.keepaliveTimeoutSec !== undefined
          ? { keepaliveTimeoutSec: data.keepaliveTimeoutSec }
          : {}),
        ...(data.subscriptionsOk !== undefined
          ? { subscriptionsOk: data.subscriptionsOk }
          : {}),
        ...(data.lastSubscriptionCheckAt !== undefined
          ? {
              lastSubscriptionCheckAt:
                data.lastSubscriptionCheckAt != null
                  ? fromMs(data.lastSubscriptionCheckAt)
                  : null,
            }
          : {}),
        ...(data.lastTwitchEventAt !== undefined
          ? {
              lastTwitchEventAt:
                monotonicWatermark != null ? fromMs(monotonicWatermark) : null,
            }
          : {}),
      },
    })
  })
}

/** Enregistre un message Twitch. `false` si déjà vu (doublon). */
export async function rememberTwitchMessage(
  roomKey: string,
  messageId: string,
  type: string,
  eventAt: number,
): Promise<boolean> {
  if (!prismaRegieReady()) {
    const room = memoryRoom(roomKey)
    if (room.twitchMessages.has(messageId)) return false
    room.twitchMessages.set(messageId, { type, eventAt })
    return true
  }
  return prismaOrThrow(async () => {
    return withUniqueSavepoint(
      async () => {
        await db().liveTwitchMessage.create({
          data: {
            id: messageId,
            roomKey,
            type,
            eventAt: fromMs(eventAt),
          },
        })
        return true
      },
      async () => false,
    )
  })
}

export async function appendJournalEvent(
  roomKey: string,
  event: JournalEvent,
): Promise<boolean> {
  if (!prismaRegieReady()) {
    const room = memoryRoom(roomKey)
    if (room.journal.some((item) => item.id === event.id)) return false
    room.journal.push(event)
    if (room.journal.length > JOURNAL_MAX_EVENTS) {
      room.journal.splice(0, room.journal.length - JOURNAL_MAX_EVENTS)
    }
    return true
  }
  return prismaOrThrow(async () => {
    const created = await withUniqueSavepoint(
      async () => {
        await db().liveJournalEvent.create({
          data: {
            roomKey,
            id: event.id,
            sessionId: event.sessionId ?? null,
            source: event.source ?? "twitch",
            at: fromMs(event.at),
            offsetMs: event.offsetMs,
            type: event.type,
            payload: event.payload as object,
            test: Boolean(event.test),
          },
        })
        return true
      },
      async () => false,
    )
    if (!created) return false
    const extra = await db().liveJournalEvent.count({ where: { roomKey } })
    if (extra > JOURNAL_MAX_EVENTS) {
      const oldest = await db().liveJournalEvent.findMany({
        where: { roomKey },
        orderBy: { at: "asc" },
        take: extra - JOURNAL_MAX_EVENTS,
        select: { id: true },
      })
      if (oldest.length > 0) {
        await db().liveJournalEvent.deleteMany({
          where: { roomKey, id: { in: oldest.map((row) => row.id) } },
        })
      }
    }
    return true
  })
}

export async function listJournalEvents(
  roomKey: string,
  sessionId?: string | null,
): Promise<JournalEvent[]> {
  if (!prismaRegieReady()) {
    return memoryRoom(roomKey)
      .journal.filter((item) => (sessionId ? item.sessionId === sessionId : true))
      .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id))
  }
  return prismaOrThrow(async () => {
    const rows = await db().liveJournalEvent.findMany({
      where: { roomKey, ...(sessionId ? { sessionId } : {}) },
      orderBy: [{ at: "asc" }, { id: "asc" }],
    })
    return rows.map(toJournal)
  })
}

function toPreviewCue(row: {
  eventId: string
  templateId: string
  kind: string
  toastType: string
  title: string
  message: string
  durationMs: number
  firedAt: Date
  displayedAt: Date | null
}): PreviewCue {
  return {
    id: row.eventId,
    templateId: row.templateId,
    kind: sanitizeEventKind(row.kind),
    toastType: row.toastType,
    title: row.title,
    message: row.message,
    durationMs: row.durationMs,
    firedAt: toMs(row.firedAt),
    displayedAt: row.displayedAt ? toMs(row.displayedAt) : null,
  }
}

export async function getPreviewCue(roomKey: string): Promise<PreviewCue | null> {
  if (!prismaPreviewReady()) {
    const cue = memoryRoom(roomKey).previewCue
    return cue ? { ...cue } : null
  }
  return prismaOrThrow(async () => {
    const row = await db().liveRegiePreview.findUnique({ where: { roomKey } })
    return row ? toPreviewCue(row) : null
  })
}

export async function setPreviewCue(
  roomKey: string,
  cue: PreviewCue,
): Promise<void> {
  if (!prismaPreviewReady()) {
    memoryRoom(roomKey).previewCue = { ...cue }
    return
  }
  await prismaOrThrow(async () => {
    await db().liveRegiePreview.upsert({
      where: { roomKey },
      create: {
        roomKey,
        eventId: cue.id,
        templateId: cue.templateId,
        kind: cue.kind,
        toastType: cue.toastType,
        title: cue.title,
        message: cue.message,
        durationMs: cue.durationMs,
        firedAt: fromMs(cue.firedAt),
        displayedAt: cue.displayedAt ? fromMs(cue.displayedAt) : null,
      },
      update: {
        eventId: cue.id,
        templateId: cue.templateId,
        kind: cue.kind,
        toastType: cue.toastType,
        title: cue.title,
        message: cue.message,
        durationMs: cue.durationMs,
        firedAt: fromMs(cue.firedAt),
        displayedAt: cue.displayedAt ? fromMs(cue.displayedAt) : null,
      },
    })
  })
}

export async function markPreviewDisplayed(
  roomKey: string,
  eventId: string,
  now: number,
): Promise<boolean> {
  if (!prismaPreviewReady()) {
    const cue = memoryRoom(roomKey).previewCue
    if (!cue || cue.id !== eventId) return false
    if (cue.displayedAt == null) cue.displayedAt = now
    return true
  }
  return prismaOrThrow(async () => {
    const current = await db().liveRegiePreview.findUnique({
      where: { roomKey },
    })
    if (!current || current.eventId !== eventId) return false
    if (current.displayedAt) return true
    const result = await db().liveRegiePreview.updateMany({
      where: { roomKey, eventId, displayedAt: null },
      data: { displayedAt: fromMs(now) },
    })
    return result.count === 1
  })
}

export async function clearPreviewCue(
  roomKey: string,
  eventId?: string,
): Promise<void> {
  if (!prismaPreviewReady()) {
    const room = memoryRoom(roomKey)
    if (!room.previewCue) return
    if (eventId && room.previewCue.id !== eventId) return
    room.previewCue = null
    return
  }
  await prismaOrThrow(async () => {
    await db().liveRegiePreview.deleteMany({
      where: { roomKey, ...(eventId ? { eventId } : {}) },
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
