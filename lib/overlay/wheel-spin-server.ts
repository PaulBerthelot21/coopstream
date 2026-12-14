import type { WheelSpinEvent } from "@/lib/overlay/wheel-spin"

type Store = { byKey: Map<string, WheelSpinEvent> }

const globalForStore = globalThis as unknown as {
  __coopstreamWheelSpinStore?: Store
}

function getStore(): Store {
  if (!globalForStore.__coopstreamWheelSpinStore) {
    globalForStore.__coopstreamWheelSpinStore = { byKey: new Map() }
  }
  return globalForStore.__coopstreamWheelSpinStore
}

const TTL_MS = 60_000

export function setWheelSpinEvent(scopeKey: string, event: WheelSpinEvent) {
  getStore().byKey.set(scopeKey || "global", event)
}

export function getWheelSpinEvent(scopeKey: string): WheelSpinEvent | null {
  const event = getStore().byKey.get(scopeKey || "global")
  if (!event) return null
  if (Date.now() - event.at > TTL_MS) {
    getStore().byKey.delete(scopeKey || "global")
    return null
  }
  return event
}
