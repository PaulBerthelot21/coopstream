import type { Cs2GsiSnapshot } from "@/lib/gsi/types"

type Store = { byKey: Map<string, Cs2GsiSnapshot> }

const globalForStore = globalThis as unknown as {
  __coopstreamGsiStore?: Store
}

function getStore(): Store {
  if (!globalForStore.__coopstreamGsiStore) {
    globalForStore.__coopstreamGsiStore = { byKey: new Map() }
  }
  return globalForStore.__coopstreamGsiStore
}

export function setCs2Snapshot(coopstreamKey: string, snapshot: Cs2GsiSnapshot) {
  getStore().byKey.set(coopstreamKey, snapshot)
}

export function getCs2Snapshot(coopstreamKey: string): Cs2GsiSnapshot | null {
  return getStore().byKey.get(coopstreamKey) ?? null
}
