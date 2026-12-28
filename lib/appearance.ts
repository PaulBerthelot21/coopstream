export const LOOK_STORAGE_KEY = "coopstream-look"
export const PRIMARY_COLOR_STORAGE_KEY = "coopstream-primary-color"
export const CHANNEL_STORAGE_KEY = "coopstream-twitch-channel"
export const CHANNEL_EVENT = "coopstream-channel"
export const COOPSTREAM_KEY_STORAGE = "coopstream-last-coopstreamKey"

export const LOOKS = ["graphite", "bureau", "nuit"] as const
export type LookId = (typeof LOOKS)[number]

export const DEFAULT_LOOK: LookId = "bureau"

export const LOOK_META: Record<LookId, { label: string; description: string }> = {
  graphite: { label: "Graphite", description: "Neutre froid, surfaces grises" },
  bureau: { label: "Bureau", description: "Papier chaud, poste de régie" },
  nuit: { label: "Nuit", description: "Encre bleue, salle sombre" },
}

export const ACCENT_PRESETS = [
  { id: "ambre", label: "Ambre", value: "#c2410c" },
  { id: "twitch", label: "Twitch", value: "#6d28d9" },
  { id: "signal", label: "Signal", value: "#b91c1c" },
  { id: "encre", label: "Encre", value: "#1d4ed8" },
  { id: "foret", label: "Forêt", value: "#3f6212" },
] as const

export function isLookId(value: string | null): value is LookId {
  return LOOKS.includes(value as LookId)
}

export function applyLookClass(look: LookId) {
  if (typeof document === "undefined") return
  const root = document.documentElement
  for (const id of LOOKS) root.classList.remove(`look-${id}`)
  root.classList.add(`look-${look}`)
}

export function readStoredLook(): LookId {
  return DEFAULT_LOOK
}

export function normalizeStoredAppearance() {
  try {
    window.localStorage.setItem(LOOK_STORAGE_KEY, DEFAULT_LOOK)
    window.localStorage.removeItem(PRIMARY_COLOR_STORAGE_KEY)
  } catch {
    // Storage is optional.
  }
  applyLookClass(DEFAULT_LOOK)
  return DEFAULT_LOOK
}

export function normalizeChannel(input: string) {
  return input
    .trim()
    .replace(/^@/, "")
    .replace(/^https?:\/\/(www\.)?twitch\.tv\//i, "")
    .split("/")[0]
    ?.toLowerCase() ?? ""
}

export function readStoredChannel() {
  try {
    return normalizeChannel(window.localStorage.getItem(CHANNEL_STORAGE_KEY) ?? "")
  } catch {
    return ""
  }
}

export function writeStoredChannel(input: string) {
  const channel = normalizeChannel(input)
  try {
    if (channel) window.localStorage.setItem(CHANNEL_STORAGE_KEY, channel)
    else window.localStorage.removeItem(CHANNEL_STORAGE_KEY)
  } catch {
    // ignore
  }
  window.dispatchEvent(new Event(CHANNEL_EVENT))
  return channel
}
