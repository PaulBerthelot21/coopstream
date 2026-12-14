import type { HypeModeState } from "@/lib/overlay/hype-mode"

type Store = {
  byKey: Map<string, HypeModeState>
}

const globalForStore = globalThis as unknown as {
  __coopstreamHypeStore?: Store
}

function getStore(): Store {
  if (!globalForStore.__coopstreamHypeStore) {
    globalForStore.__coopstreamHypeStore = { byKey: new Map() }
  }
  return globalForStore.__coopstreamHypeStore
}

export function setHypeMode(scopeKey: string, state: HypeModeState) {
  getStore().byKey.set(scopeKey || "global", state)
}

export function getHypeMode(scopeKey: string): HypeModeState | null {
  return getStore().byKey.get(scopeKey || "global") ?? null
}
