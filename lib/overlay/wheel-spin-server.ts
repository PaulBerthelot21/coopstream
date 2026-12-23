import type { WheelSpinEvent } from "@/lib/overlay/wheel-spin"
import { writeIfNewer } from "@/lib/live/conditional-write"
import { fromMs, toMs, withLiveStore } from "@/lib/live/with-store"
import { prisma } from "@/lib/prisma"

type Store = { byKey: Map<string, WheelSpinEvent> }

const globalForStore = globalThis as unknown as {
  __coopstreamWheelSpinStore?: Store
}

function getMemoryStore(): Store {
  if (!globalForStore.__coopstreamWheelSpinStore) {
    globalForStore.__coopstreamWheelSpinStore = { byKey: new Map() }
  }
  return globalForStore.__coopstreamWheelSpinStore
}

export const WHEEL_SPIN_TTL_MS = 60_000

function memorySet(scopeKey: string, event: WheelSpinEvent) {
  const current = getMemoryStore().byKey.get(scopeKey)
  if (current && current.id === event.id) return
  if (current && current.at > event.at) return
  getMemoryStore().byKey.set(scopeKey, event)
}

function memoryGet(scopeKey: string): WheelSpinEvent | null {
  const event = getMemoryStore().byKey.get(scopeKey)
  if (!event) return null
  if (Date.now() - event.at > WHEEL_SPIN_TTL_MS) {
    getMemoryStore().byKey.delete(scopeKey)
    return null
  }
  return event
}

function toEvent(row: {
  eventId: string
  at: Date
  reason: string | null
  displayName: string | null
}): WheelSpinEvent {
  return {
    id: row.eventId,
    at: toMs(row.at),
    reason: row.reason ?? undefined,
    displayName: row.displayName ?? undefined,
  }
}

function isFresh(at: Date, now: number) {
  return now - toMs(at) <= WHEEL_SPIN_TTL_MS
}

export async function setWheelSpinEvent(scopeKey: string, event: WheelSpinEvent) {
  await withLiveStore(
    async () => {
      await writeIfNewer({
        update: async () => {
          const result = await prisma.liveWheelSpin.updateMany({
            where: {
              roomKey: scopeKey,
              eventId: { not: event.id },
              at: { lt: fromMs(event.at) },
            },
            data: {
              eventId: event.id,
              at: fromMs(event.at),
              reason: event.reason ?? null,
              displayName: event.displayName ?? null,
            },
          })
          return result.count
        },
        create: async () => {
          await prisma.liveWheelSpin.create({
            data: {
              roomKey: scopeKey,
              eventId: event.id,
              at: fromMs(event.at),
              reason: event.reason ?? null,
              displayName: event.displayName ?? null,
            },
          })
        },
      })
    },
    () => memorySet(scopeKey, event),
  )
}

export async function getWheelSpinEvent(
  scopeKey: string,
): Promise<WheelSpinEvent | null> {
  return withLiveStore(
    async () => {
      const now = Date.now()
      const row = await prisma.liveWheelSpin.findUnique({
        where: { roomKey: scopeKey },
      })
      if (!row) return null
      if (isFresh(row.at, now)) return toEvent(row)

      await prisma.liveWheelSpin.deleteMany({
        where: {
          roomKey: scopeKey,
          eventId: row.eventId,
          at: row.at,
        },
      })

      const current = await prisma.liveWheelSpin.findUnique({
        where: { roomKey: scopeKey },
      })
      if (!current || !isFresh(current.at, Date.now())) return null
      return toEvent(current)
    },
    () => memoryGet(scopeKey),
  )
}
