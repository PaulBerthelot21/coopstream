import type { Cs2GsiSnapshot } from "@/lib/gsi/types"
import { writeIfNewer } from "@/lib/live/conditional-write"
import { fromMs, toMs, withLiveStore } from "@/lib/live/with-store"
import { prisma } from "@/lib/prisma"

type Store = { byKey: Map<string, Cs2GsiSnapshot> }

const globalForStore = globalThis as unknown as {
  __coopstreamGsiStore?: Store
}

function getMemoryStore(): Store {
  if (!globalForStore.__coopstreamGsiStore) {
    globalForStore.__coopstreamGsiStore = { byKey: new Map() }
  }
  return globalForStore.__coopstreamGsiStore
}

function memorySet(coopstreamKey: string, snapshot: Cs2GsiSnapshot) {
  const current = getMemoryStore().byKey.get(coopstreamKey)
  if (current && current.at > snapshot.at) return
  getMemoryStore().byKey.set(coopstreamKey, snapshot)
}

function memoryGet(coopstreamKey: string): Cs2GsiSnapshot | null {
  return getMemoryStore().byKey.get(coopstreamKey) ?? null
}

function parsePayload(payload: unknown, at: Date): Cs2GsiSnapshot | null {
  if (!payload || typeof payload !== "object") return null
  const record = payload as Cs2GsiSnapshot
  return { ...record, at: typeof record.at === "number" ? record.at : toMs(at) }
}

export async function setCs2Snapshot(
  coopstreamKey: string,
  snapshot: Cs2GsiSnapshot,
) {
  await withLiveStore(
    async () => {
      await writeIfNewer({
        update: async () => {
          const result = await prisma.liveGsiSnapshot.updateMany({
            where: { roomKey: coopstreamKey, at: { lt: fromMs(snapshot.at) } },
            data: { payload: snapshot, at: fromMs(snapshot.at) },
          })
          return result.count
        },
        create: async () => {
          await prisma.liveGsiSnapshot.create({
            data: {
              roomKey: coopstreamKey,
              payload: snapshot,
              at: fromMs(snapshot.at),
            },
          })
        },
      })
    },
    () => memorySet(coopstreamKey, snapshot),
  )
}

export async function getCs2Snapshot(
  coopstreamKey: string,
): Promise<Cs2GsiSnapshot | null> {
  return withLiveStore(
    async () => {
      const row = await prisma.liveGsiSnapshot.findUnique({
        where: { roomKey: coopstreamKey },
      })
      if (!row) return null
      return parsePayload(row.payload, row.at)
    },
    () => memoryGet(coopstreamKey),
  )
}
