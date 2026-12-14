import type { ClipItem } from "@/lib/overlay/clips"

type Store = { byKey: Map<string, ClipItem[]> }

const globalForStore = globalThis as unknown as {
  __coopstreamClipsStore?: Store
}

function getStore(): Store {
  if (!globalForStore.__coopstreamClipsStore) {
    globalForStore.__coopstreamClipsStore = { byKey: new Map() }
  }
  return globalForStore.__coopstreamClipsStore
}

const MAX_ITEMS = 12
const TTL_MS = 10 * 60_000

export function pushClipItem(scopeKey: string, item: ClipItem) {
  const key = scopeKey || "global"
  const current = getStore().byKey.get(key) ?? []
  const next = [item, ...current]
    .filter((c) => Date.now() - c.at < TTL_MS)
    .slice(0, MAX_ITEMS)
  getStore().byKey.set(key, next)
  return next
}

export function listClipItems(scopeKey: string): ClipItem[] {
  const key = scopeKey || "global"
  const current = getStore().byKey.get(key) ?? []
  const next = current.filter((c) => Date.now() - c.at < TTL_MS)
  getStore().byKey.set(key, next)
  return next
}
