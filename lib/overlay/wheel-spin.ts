export type WheelSpinEvent = {
  id: string
  at: number
  reason?: string
  displayName?: string
}

export const WHEEL_SPIN_CHANNEL = "coopstream-wheel-spin"
export const WHEEL_SPIN_STORAGE_KEY = "coopstream-wheel-spin-event"

export function createWheelSpinEvent(input?: {
  reason?: string
  displayName?: string
}): WheelSpinEvent {
  return {
    id: `spin-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    at: Date.now(),
    reason: input?.reason?.trim() || undefined,
    displayName: input?.displayName?.trim() || undefined,
  }
}

export function publishWheelSpinEvent(event: WheelSpinEvent) {
  try {
    const bc = new BroadcastChannel(WHEEL_SPIN_CHANNEL)
    bc.postMessage(event)
    bc.close()
  } catch {
    // ignore
  }
  try {
    window.localStorage.setItem(WHEEL_SPIN_STORAGE_KEY, JSON.stringify(event))
  } catch {
    // ignore
  }
}
