const STORAGE_PREFIX = "coopstream-regie-toast:"
const SEEN_LIMIT = 40

export type RegieToastAckState = {
  seenIds: string[]
  displayedId: string | null
  pendingAckId: string | null
}

export function emptyRegieToastAckState(): RegieToastAckState {
  return { seenIds: [], displayedId: null, pendingAckId: null }
}

export function regieToastStorageKey(room: string) {
  return `${STORAGE_PREFIX}${room}`
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === "string" && item.length > 0)
}

export function parseRegieToastAckState(raw: string | null): RegieToastAckState {
  if (!raw) return emptyRegieToastAckState()
  try {
    const parsed = JSON.parse(raw) as Partial<RegieToastAckState> & {
      id?: string
    }
    const seenIds = asStringArray(parsed.seenIds)
    const displayedId =
      typeof parsed.displayedId === "string" && parsed.displayedId
        ? parsed.displayedId
        : typeof parsed.id === "string" && parsed.id
          ? parsed.id
          : null
    const pendingAckId =
      typeof parsed.pendingAckId === "string" && parsed.pendingAckId
        ? parsed.pendingAckId
        : null
    if (displayedId && !seenIds.includes(displayedId)) seenIds.push(displayedId)
    return { seenIds, displayedId, pendingAckId }
  } catch {
    return emptyRegieToastAckState()
  }
}

export function readRegieToastAckState(room: string): RegieToastAckState {
  try {
    return parseRegieToastAckState(window.localStorage.getItem(regieToastStorageKey(room)))
  } catch {
    return emptyRegieToastAckState()
  }
}

export function writeRegieToastAckState(room: string, state: RegieToastAckState) {
  try {
    window.localStorage.setItem(
      regieToastStorageKey(room),
      JSON.stringify({
        seenIds: state.seenIds.slice(-SEEN_LIMIT),
        displayedId: state.displayedId,
        pendingAckId: state.pendingAckId,
      }),
    )
  } catch {
    // ignore quota / private mode
  }
}

export function markRegieToastSeen(
  state: RegieToastAckState,
  toastId: string,
): RegieToastAckState {
  const seenIds = state.seenIds.includes(toastId)
    ? state.seenIds
    : [...state.seenIds, toastId].slice(-SEEN_LIMIT)
  return { ...state, seenIds, displayedId: toastId }
}

export function markRegieToastAckPending(
  state: RegieToastAckState,
  toastId: string,
): RegieToastAckState {
  return { ...markRegieToastSeen(state, toastId), pendingAckId: toastId }
}

export function markRegieToastAckConfirmed(
  state: RegieToastAckState,
  toastId: string,
): RegieToastAckState {
  return {
    ...markRegieToastSeen(state, toastId),
    pendingAckId: state.pendingAckId === toastId ? null : state.pendingAckId,
  }
}

export function hasSeenRegieToast(state: RegieToastAckState, toastId: string) {
  return state.seenIds.includes(toastId) || state.displayedId === toastId
}

/** Framer Motion passe la définition cible à `onAnimationComplete`. */
export function isRegieToastEntranceComplete(definition: unknown) {
  if (definition == null || typeof definition !== "object") return false
  return (definition as { opacity?: unknown }).opacity === 1
}
