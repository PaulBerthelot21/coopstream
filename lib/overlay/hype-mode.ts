export type HypeModeState = {
  enabled: boolean
  at: number
}

export const HYPE_MODE_CHANNEL = "coopstream-hype"
export const HYPE_MODE_STORAGE_KEY = "coopstream-hype-mode"

export function createHypeModeState(enabled: boolean): HypeModeState {
  return { enabled, at: Date.now() }
}

export function publishHypeMode(state: HypeModeState) {
  try {
    const bc = new BroadcastChannel(HYPE_MODE_CHANNEL)
    bc.postMessage(state)
    bc.close()
  } catch {
    // ignore
  }
  try {
    window.localStorage.setItem(HYPE_MODE_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // ignore
  }
}

export function parseHypeMode(value: unknown): HypeModeState | null {
  if (!value || typeof value !== "object") return null
  const record = value as { enabled?: unknown; at?: unknown }
  if (typeof record.enabled !== "boolean") return null
  const at =
    typeof record.at === "number" && Number.isFinite(record.at)
      ? record.at
      : Date.now()
  return { enabled: record.enabled, at }
}
