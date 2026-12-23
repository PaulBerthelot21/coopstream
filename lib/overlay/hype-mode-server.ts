import type { HypeModeState } from "@/lib/overlay/hype-mode"
import { prisma } from "@/lib/prisma"
import { fromMs, toMs, withLiveStore } from "@/lib/live/with-store"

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
      const existing = await prisma.liveHypeState.findUnique({
        where: { roomKey: scopeKey },
      })
      if (existing && toMs(existing.at) > state.at) return
      await prisma.liveHypeState.upsert({
        where: { roomKey: scopeKey },
        create: {
          roomKey: scopeKey,
          enabled: state.enabled,
          at: fromMs(state.at),
        },
        update: {
          enabled: state.enabled,
          at: fromMs(state.at),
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
