import type { HypeModeState } from "@/lib/overlay/hype-mode"
import { writeIfNewer } from "@/lib/live/conditional-write"
import { fromMs, toMs, withLiveStore } from "@/lib/live/with-store"
import { prisma } from "@/lib/prisma"

type Store = {
  byKey: Map<string, HypeModeState>
}

const globalForStore = globalThis as unknown as {
  __coopstreamHypeStore?: Store
}

function getMemoryStore(): Store {
  if (!globalForStore.__coopstreamHypeStore) {
    globalForStore.__coopstreamHypeStore = { byKey: new Map() }
  }
  return globalForStore.__coopstreamHypeStore
}

function memorySet(scopeKey: string, state: HypeModeState) {
  const current = getMemoryStore().byKey.get(scopeKey)
  if (current && current.at > state.at) return
  getMemoryStore().byKey.set(scopeKey, state)
}

function memoryGet(scopeKey: string): HypeModeState | null {
  return getMemoryStore().byKey.get(scopeKey) ?? null
}

export async function setHypeMode(scopeKey: string, state: HypeModeState) {
  await withLiveStore(
    async () => {
      await writeIfNewer({
        update: async () => {
          const result = await prisma.liveHypeState.updateMany({
            where: { roomKey: scopeKey, at: { lt: fromMs(state.at) } },
            data: { enabled: state.enabled, at: fromMs(state.at) },
          })
          return result.count
        },
        create: async () => {
          await prisma.liveHypeState.create({
            data: {
              roomKey: scopeKey,
              enabled: state.enabled,
              at: fromMs(state.at),
            },
          })
        },
      })
    },
    () => memorySet(scopeKey, state),
  )
}

export async function getHypeMode(scopeKey: string): Promise<HypeModeState | null> {
  return withLiveStore(
    async () => {
      const row = await prisma.liveHypeState.findUnique({
        where: { roomKey: scopeKey },
      })
      if (!row) return null
      return { enabled: row.enabled, at: toMs(row.at) }
    },
    () => memoryGet(scopeKey),
  )
}
