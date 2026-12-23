import type { OverlayTestEvent } from "@/lib/overlay/test-events"
import { writeIfNewer } from "@/lib/live/conditional-write"
import { fromMs, toMs, withLiveStore } from "@/lib/live/with-store"
import { prisma } from "@/lib/prisma"

type Store = {
  byKey: Map<string, OverlayTestEvent>
}

const globalForStore = globalThis as unknown as {
  __coopstreamOverlayTestStore?: Store
}

function getMemoryStore(): Store {
  if (!globalForStore.__coopstreamOverlayTestStore) {
    globalForStore.__coopstreamOverlayTestStore = { byKey: new Map() }
  }
  return globalForStore.__coopstreamOverlayTestStore
}

export const OVERLAY_TEST_TTL_MS = 30_000

function memorySet(scopeKey: string, event: OverlayTestEvent) {
  const current = getMemoryStore().byKey.get(scopeKey)
  if (current && current.id === event.id) return
  if (current && current.at > event.at) return
  getMemoryStore().byKey.set(scopeKey, event)
}

function memoryGet(scopeKey: string): OverlayTestEvent | null {
  const event = getMemoryStore().byKey.get(scopeKey)
  if (!event) return null
  if (Date.now() - event.at > OVERLAY_TEST_TTL_MS) {
    getMemoryStore().byKey.delete(scopeKey)
    return null
  }
  return event
}

function toEvent(row: {
  eventId: string
  kind: string
  displayName: string
  at: Date
}): OverlayTestEvent {
  return {
    id: row.eventId,
    kind: row.kind as OverlayTestEvent["kind"],
    displayName: row.displayName,
    at: toMs(row.at),
  }
}

function isFresh(at: Date, now: number) {
  return now - toMs(at) <= OVERLAY_TEST_TTL_MS
}

export async function setOverlayTestEvent(
  scopeKey: string,
  event: OverlayTestEvent,
) {
  await withLiveStore(
    async () => {
      await writeIfNewer({
        update: async () => {
          const result = await prisma.liveTestEvent.updateMany({
            where: {
              roomKey: scopeKey,
              eventId: { not: event.id },
              at: { lt: fromMs(event.at) },
            },
            data: {
              eventId: event.id,
              kind: event.kind,
              displayName: event.displayName,
              at: fromMs(event.at),
            },
          })
          return result.count
        },
        create: async () => {
          await prisma.liveTestEvent.create({
            data: {
              roomKey: scopeKey,
              eventId: event.id,
              kind: event.kind,
              displayName: event.displayName,
              at: fromMs(event.at),
            },
          })
        },
      })
    },
    () => memorySet(scopeKey, event),
  )
}

export async function getOverlayTestEvent(
  scopeKey: string,
): Promise<OverlayTestEvent | null> {
  return withLiveStore(
    async () => {
      const now = Date.now()
      const row = await prisma.liveTestEvent.findUnique({
        where: { roomKey: scopeKey },
      })
      if (!row) return null
      if (isFresh(row.at, now)) return toEvent(row)

      await prisma.liveTestEvent.deleteMany({
        where: {
          roomKey: scopeKey,
          eventId: row.eventId,
          at: row.at,
        },
      })

      const current = await prisma.liveTestEvent.findUnique({
        where: { roomKey: scopeKey },
      })
      if (!current || !isFresh(current.at, Date.now())) return null
      return toEvent(current)
    },
    () => memoryGet(scopeKey),
  )
}
