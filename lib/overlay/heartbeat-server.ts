import {
  HEARTBEAT_STALE_MS,
  type HeartbeatStatus,
  type WheelEventSubStatus,
} from "@/lib/overlay/heartbeat"

type RoomHeartbeat = {
  overlays: Map<string, number>
  wheel: { status: WheelEventSubStatus; at: number } | null
}

type Store = { byKey: Map<string, RoomHeartbeat> }

const globalForStore = globalThis as unknown as {
  __coopstreamHeartbeatStore?: Store
}

function getStore(): Store {
  if (!globalForStore.__coopstreamHeartbeatStore) {
    globalForStore.__coopstreamHeartbeatStore = { byKey: new Map() }
  }
  return globalForStore.__coopstreamHeartbeatStore
}

const MAX_OVERLAYS_PER_KEY = 40
const FORGET_AFTER_MS = 10 * 60_000

function prune(room: RoomHeartbeat, now: number) {
  for (const [overlay, at] of room.overlays) {
    if (now - at > FORGET_AFTER_MS) room.overlays.delete(overlay)
  }
  if (room.wheel && now - room.wheel.at > HEARTBEAT_STALE_MS) room.wheel = null
}

export function recordHeartbeat(
  scopeKey: string,
  overlay: string,
  wheel: WheelEventSubStatus | null,
  now = Date.now(),
) {
  const store = getStore()
  const room = store.byKey.get(scopeKey) ?? {
    overlays: new Map<string, number>(),
    wheel: null,
  }
  prune(room, now)
  if (room.overlays.has(overlay) || room.overlays.size < MAX_OVERLAYS_PER_KEY) {
    room.overlays.set(overlay, now)
  }
  if (wheel) room.wheel = { status: wheel, at: now }
  store.byKey.set(scopeKey, room)
}

export function getHeartbeatStatus(
  scopeKey: string,
  now = Date.now(),
): HeartbeatStatus {
  const room = scopeKey ? getStore().byKey.get(scopeKey) : undefined
  if (room) prune(room, now)

  const overlays = room
    ? [...room.overlays].map(([overlay, lastPingAt]) => ({ overlay, lastPingAt }))
    : []
  overlays.sort((a, b) => b.lastPingAt - a.lastPingAt)
  const lastPingAt = overlays[0]?.lastPingAt ?? null

  return {
    connected: lastPingAt != null && now - lastPingAt <= HEARTBEAT_STALE_MS,
    lastPingAt,
    serverTime: now,
    overlays,
    wheel: room?.wheel ?? null,
  }
}

export function clearHeartbeats() {
  getStore().byKey.clear()
}
