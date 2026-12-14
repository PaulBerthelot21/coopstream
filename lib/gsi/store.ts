import type { Cs2GsiSnapshot } from "@/lib/gsi/types"

type Store = { latest: Cs2GsiSnapshot | null }

const globalForStore = globalThis as unknown as {
  __coopstreamGsiStore?: Store
}

function getStore(): Store {
  if (!globalForStore.__coopstreamGsiStore) {
    globalForStore.__coopstreamGsiStore = { latest: null }
  }
  return globalForStore.__coopstreamGsiStore
}

export function setCs2Snapshot(snapshot: Cs2GsiSnapshot) {
  getStore().latest = snapshot
}

export function getCs2Snapshot(): Cs2GsiSnapshot | null {
  return getStore().latest
}
