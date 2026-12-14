import { NextRequest, NextResponse } from "next/server"

import { resolveTwitchAuthContext } from "@/lib/twitch/request-auth"
import { forceRefreshTwitchAccessToken } from "@/lib/twitch-token-refresh"

/**
 * Souscription EventSub channel points (websocket)
 * type: channel.channel_points_custom_reward_redemption.add
 */
export async function POST(req: NextRequest) {
  let body: { sessionId?: string; channel?: string; coopstreamKey?: string }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return NextResponse.json({ error: "json invalide" }, { status: 400 })
  }

  const sessionId = body.sessionId?.trim()
  const channelRaw = body.channel?.trim()
  const coopstreamKeyRaw = body.coopstreamKey?.trim()

  if (!sessionId || !channelRaw) {
    return NextResponse.json(
      { error: "sessionId et channel requis" },
      { status: 400 },
    )
  }

  const authContext = await resolveTwitchAuthContext(req, coopstreamKeyRaw)
  if (!authContext.ok) return authContext.response

  const { clientId, userId, envToken, canUseGlobalFallback } = authContext.value
  let bearer = authContext.value.bearer
  const login = channelRaw.replace(/^#/, "").toLowerCase()

  const helixUsers = (token: string) =>
    fetch(
      `https://api.twitch.tv/helix/users?login=${encodeURIComponent(login)}`,
      {
        headers: {
          "Client-Id": clientId,
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      },
    )

  let userRes = await helixUsers(bearer)
  if (!userRes.ok && userRes.status === 401) {
    const refreshed = await forceRefreshTwitchAccessToken(userId)
    if (refreshed && refreshed !== bearer) {
      bearer = refreshed
      userRes = await helixUsers(bearer)
    }
  }

  if (
    !userRes.ok &&
    userRes.status === 401 &&
    canUseGlobalFallback &&
    envToken &&
    envToken !== bearer
  ) {
    bearer = envToken
    userRes = await helixUsers(bearer)
  }

  if (!userRes.ok) {
    return NextResponse.json(
      { error: "users", status: userRes.status },
      { status: 502 },
    )
  }

  const userJson = (await userRes.json()) as { data?: Array<{ id: string }> }
  const broadcasterId = userJson.data?.[0]?.id
  if (!broadcasterId) {
    return NextResponse.json({ error: "not_found" }, { status: 404 })
  }

  const subRes = await fetch(
    "https://api.twitch.tv/helix/eventsub/subscriptions",
    {
      method: "POST",
      headers: {
        "Client-Id": clientId,
        Authorization: `Bearer ${bearer}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        type: "channel.channel_points_custom_reward_redemption.add",
        version: "1",
        condition: { broadcaster_user_id: broadcasterId },
        transport: { method: "websocket", session_id: sessionId },
      }),
      cache: "no-store",
    },
  )

  if (!subRes.ok) {
    const errText = await subRes.text().catch(() => "")
    return NextResponse.json(
      {
        error: "eventsub",
        status: subRes.status,
        message: errText.slice(0, 400),
      },
      { status: 502 },
    )
  }

  const subJson = (await subRes.json()) as { data?: unknown }
  return NextResponse.json({ ok: true, data: subJson.data ?? null })
}
