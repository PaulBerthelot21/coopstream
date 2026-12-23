import {
  HEARTBEAT_STALE_MS,
  type HeartbeatStatus,
  type WheelEventSubStatus,
} from "@/lib/overlay/heartbeat"
import { writeIfNewer } from "@/lib/live/conditional-write"
import { fromMs, toMs, withLiveStore } from "@/lib/live/with-store"
import { prisma } from "@/lib/prisma"

type RoomHeartbeat = {
  overlays: Map<string, number>
  wheel: { status: WheelEventSubStatus; at: number } | null
}

type Store = { byKey: Map<string, RoomHeartbeat> }

const globalForStore = globalThis as unknown as {
  __coopstreamHeartbeatStore?: Store
}

function getMemoryStore(): Store {
  if (!globalForStore.__coopstreamHeartbeatStore) {
    globalForStore.__coopstreamHeartbeatStore = { byKey: new Map() }
  }
  return globalForStore.__coopstreamHeartbeatStore
}

const MAX_OVERLAYS_PER_KEY = 40
const FORGET_AFTER_MS = 10 * 60_000

function pruneMemory(room: RoomHeartbeat, now: number) {
  for (const [overlay, at] of room.overlays) {
    if (now - at > FORGET_AFTER_MS) room.overlays.delete(overlay)
  }
  if (room.wheel && now - room.wheel.at > HEARTBEAT_STALE_MS) room.wheel = null
}

function memoryRecord(
  scopeKey: string,
  overlay: string,
  wheel: WheelEventSubStatus | null,
  now: number,
) {
  const store = getMemoryStore()
  const room = store.byKey.get(scopeKey) ?? {
    overlays: new Map<string, number>(),
    wheel: null,
  }
  pruneMemory(room, now)
  if (room.overlays.has(overlay) || room.overlays.size < MAX_OVERLAYS_PER_KEY) {
    room.overlays.set(overlay, now)
  }
  if (wheel) room.wheel = { status: wheel, at: now }
  store.byKey.set(scopeKey, room)
}

function memoryStatus(scopeKey: string, now: number): HeartbeatStatus {
  const room = scopeKey ? getMemoryStore().byKey.get(scopeKey) : undefined
  if (room) pruneMemory(room, now)

  const overlays = room
    ? [...room.overlays].map(([overlay, lastPingAt]) => ({ overlay, lastPingAt }))
    : []
  overlays.sort((a, b) => b.lastPingAt - a.lastPingAt)
  const lastPingAt = overlays[0]?.lastPingAt ?? null

  return {
    connected: lastPingAt != null && now - lastPingAt <= HEARTBEAT_STALE_MS,
    lastPingAt,
    serverTime: now,
    overlays,
    wheel: room?.wheel ?? null,
  }
}

async function prunePrisma(scopeKey: string, now: number) {
  await prisma.liveOverlayHeartbeat.deleteMany({
    where: {
      roomKey: scopeKey,
      lastPingAt: { lt: fromMs(now - FORGET_AFTER_MS) },
    },
  })
  const wheel = await prisma.liveWheelHeartbeat.findUnique({
    where: { roomKey: scopeKey },
  })
  if (wheel && now - toMs(wheel.at) > HEARTBEAT_STALE_MS) {
    await prisma.liveWheelHeartbeat.deleteMany({
      where: { roomKey: scopeKey, at: wheel.at },
    })
  }
}

async function recordPrisma(
  scopeKey: string,
  overlay: string,
  wheel: WheelEventSubStatus | null,
  now: number,
) {
  await prunePrisma(scopeKey, now)
  const existing = await prisma.liveOverlayHeartbeat.findUnique({
    where: { roomKey_overlay: { roomKey: scopeKey, overlay } },
  })
  if (!existing) {
    const count = await prisma.liveOverlayHeartbeat.count({
      where: { roomKey: scopeKey },
    })
    if (count >= MAX_OVERLAYS_PER_KEY) {
      if (wheel) await writeWheelHeartbeat(scopeKey, wheel, now)
      return
    }
  }

  await writeIfNewer({
    update: async () => {
      const result = await prisma.liveOverlayHeartbeat.updateMany({
        where: {
          roomKey: scopeKey,
          overlay,
          lastPingAt: { lt: fromMs(now) },
        },
        data: { lastPingAt: fromMs(now) },
      })
      return result.count
    },
    create: async () => {
      await prisma.liveOverlayHeartbeat.create({
        data: {
          roomKey: scopeKey,
          overlay,
          lastPingAt: fromMs(now),
        },
      })
    },
  })

  if (wheel) await writeWheelHeartbeat(scopeKey, wheel, now)
}

async function writeWheelHeartbeat(
  scopeKey: string,
  status: WheelEventSubStatus,
  now: number,
) {
  await writeIfNewer({
    update: async () => {
      const result = await prisma.liveWheelHeartbeat.updateMany({
        where: { roomKey: scopeKey, at: { lt: fromMs(now) } },
        data: { status, at: fromMs(now) },
      })
      return result.count
    },
    create: async () => {
      await prisma.liveWheelHeartbeat.create({
        data: { roomKey: scopeKey, status, at: fromMs(now) },
      })
    },
  })
}

async function statusPrisma(
  scopeKey: string,
  now: number,
): Promise<HeartbeatStatus> {
  const forgetCutoff = fromMs(now - FORGET_AFTER_MS)
  const rows = scopeKey
    ? await prisma.liveOverlayHeartbeat.findMany({
        where: { roomKey: scopeKey, lastPingAt: { gte: forgetCutoff } },
      })
    : []
  const overlays = rows.map((row) => ({
    overlay: row.overlay,
    lastPingAt: toMs(row.lastPingAt),
  }))
  overlays.sort((a, b) => b.lastPingAt - a.lastPingAt)
  const lastPingAt = overlays[0]?.lastPingAt ?? null

  const wheelRow = scopeKey
    ? await prisma.liveWheelHeartbeat.findUnique({
        where: { roomKey: scopeKey },
      })
    : null
  const wheel =
    wheelRow && now - toMs(wheelRow.at) <= HEARTBEAT_STALE_MS
      ? {
          status: wheelRow.status as WheelEventSubStatus,
          at: toMs(wheelRow.at),
        }
      : null

  return {
    connected: lastPingAt != null && now - lastPingAt <= HEARTBEAT_STALE_MS,
    lastPingAt,
    serverTime: now,
    overlays,
    wheel,
  }
}

export async function recordHeartbeat(
  scopeKey: string,
  overlay: string,
  wheel: WheelEventSubStatus | null,
  now = Date.now(),
) {
  await withLiveStore(
    () => recordPrisma(scopeKey, overlay, wheel, now),
    () => memoryRecord(scopeKey, overlay, wheel, now),
  )
}

export async function getHeartbeatStatus(
  scopeKey: string,
  now = Date.now(),
): Promise<HeartbeatStatus> {
  return withLiveStore(
    () => statusPrisma(scopeKey, now),
    () => memoryStatus(scopeKey, now),
  )
}

export async function clearHeartbeats() {
  await withLiveStore(
    async () => {
      await prisma.liveOverlayHeartbeat.deleteMany({})
      await prisma.liveWheelHeartbeat.deleteMany({})
    },
    () => {
      getMemoryStore().byKey.clear()
    },
  )
}
