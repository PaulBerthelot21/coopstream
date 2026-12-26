import { ensureValidTwitchAccessToken } from "@/lib/twitch-token-refresh"
import { getRoomOwner, getTwitchAccountId } from "@/lib/regie/store"
import { parseRfc3339Ms } from "@/lib/regie/time"

export type HelixLiveStream = {
  twitchStreamId: string
  startedAt: number
  category: string | null
  title: string | null
  userId: string
}

export type HelixReconcileResult =
  | { ok: true; live: HelixLiveStream | null }
  | { ok: false; reason: string }

export type HelixSubscriptionCheck =
  | {
      ok: true
      sessionId: string | null
      streamOnline: boolean
      streamOffline: boolean
      channelUpdate: boolean
    }
  | { ok: false; reason: string }

async function helixGet(
  path: string,
  token: string,
  clientId: string,
): Promise<Response> {
  return fetch(`https://api.twitch.tv/helix/${path}`, {
    headers: {
      "Client-Id": clientId,
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  })
}

export async function fetchHelixLiveForRoom(
  roomKey: string,
): Promise<HelixReconcileResult> {
  const clientId = process.env.TWITCH_CLIENT_ID?.trim()
  if (!clientId) return { ok: false, reason: "missing-client-id" }

  const owner = await getRoomOwner(roomKey)
  if (!owner?.userId) return { ok: false, reason: "no-owner" }

  const token = await ensureValidTwitchAccessToken(owner.userId)
  if (!token) return { ok: false, reason: "no-token" }

  let twitchUserId = await getTwitchAccountId(owner.userId)
  if (!twitchUserId) {
    const me = await helixGet("users", token, clientId)
    if (!me.ok) return { ok: false, reason: `users-${me.status}` }
    const json = (await me.json()) as { data?: Array<{ id?: string }> }
    twitchUserId = json.data?.[0]?.id ?? null
  }
  if (!twitchUserId) return { ok: false, reason: "no-twitch-user" }

  const streams = await helixGet(
    `streams?user_id=${encodeURIComponent(twitchUserId)}`,
    token,
    clientId,
  )
  if (!streams.ok) return { ok: false, reason: `streams-${streams.status}` }
  const body = (await streams.json()) as {
    data?: Array<{
      id?: string
      started_at?: string
      game_name?: string
      title?: string
      user_id?: string
      type?: string
    }>
  }
  const row = body.data?.[0]
  if (!row?.id) return { ok: true, live: null }
  const startedAt = parseRfc3339Ms(row.started_at)
  if (startedAt == null) return { ok: false, reason: "bad-started-at" }
  return {
    ok: true,
    live: {
      twitchStreamId: row.id,
      startedAt,
      category: row.game_name?.trim() || null,
      title: row.title?.trim() || null,
      userId: row.user_id ?? twitchUserId,
    },
  }
}

export async function fetchHelixEventSubSubscriptions(
  roomKey: string,
  sessionId?: string | null,
): Promise<HelixSubscriptionCheck> {
  const clientId = process.env.TWITCH_CLIENT_ID?.trim()
  if (!clientId) return { ok: false, reason: "missing-client-id" }

  const owner = await getRoomOwner(roomKey)
  if (!owner?.userId) return { ok: false, reason: "no-owner" }

  const token = await ensureValidTwitchAccessToken(owner.userId)
  if (!token) return { ok: false, reason: "no-token" }

  const res = await helixGet("eventsub/subscriptions", token, clientId)
  if (!res.ok) return { ok: false, reason: `eventsub-${res.status}` }
  const body = (await res.json()) as {
    data?: Array<{
      type?: string
      status?: string
      transport?: { session_id?: string; disconnected_at?: string }
    }>
  }
  const wanted = sessionId?.trim() || null
  const rows = (body.data ?? []).filter((row) => {
    if (row.status && row.status !== "enabled") return false
    if (row.transport?.disconnected_at) return false
    if (wanted && row.transport?.session_id !== wanted) return false
    return true
  })
  const types = new Set(rows.map((row) => row.type).filter(Boolean))
  return {
    ok: true,
    sessionId: wanted,
    streamOnline: types.has("stream.online"),
    streamOffline: types.has("stream.offline"),
    channelUpdate: types.has("channel.update"),
  }
}
