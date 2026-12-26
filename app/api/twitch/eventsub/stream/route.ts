import { NextRequest, NextResponse } from "next/server"

import { resolveTwitchAuthContext } from "@/lib/twitch/request-auth"
import { forceRefreshTwitchAccessToken } from "@/lib/twitch-token-refresh"
import { prisma } from "@/lib/prisma"

/**
 * Souscrit EventSub `stream.online` et `stream.offline` (websocket)
 * pour le broadcaster de la room. Pas d’autorisation viewer :
 * le token du propriétaire de la room suffit (Bryan sans Paul).
 */
export async function POST(req: NextRequest) {
  let body: { sessionId?: string; channel?: string; coopstreamKey?: string }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return NextResponse.json({ error: "json invalide" }, { status: 400 })
  }

  const sessionId = body.sessionId?.trim()
  if (!sessionId) {
    return NextResponse.json({ error: "sessionId requis" }, { status: 400 })
  }

  const authContext = await resolveTwitchAuthContext(req, body.coopstreamKey)
  if (!authContext.ok) return authContext.response

  const { clientId, userId, envToken, canUseGlobalFallback } = authContext.value
  let bearer = authContext.value.bearer

  const resolveBroadcasterId = async (): Promise<string | null> => {
    const account = await prisma.account.findFirst({
      where: { userId, providerId: "twitch" },
      select: { accountId: true },
    })
    if (account?.accountId) return account.accountId

    const channelRaw = body.channel?.trim()
    if (!channelRaw) {
      const me = await fetch("https://api.twitch.tv/helix/users", {
        headers: {
          "Client-Id": clientId,
          Authorization: `Bearer ${bearer}`,
        },
        cache: "no-store",
      })
      if (!me.ok) return null
      const json = (await me.json()) as { data?: Array<{ id: string }> }
      return json.data?.[0]?.id ?? null
    }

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
    if (!userRes.ok) return null
    const userJson = (await userRes.json()) as { data?: Array<{ id: string }> }
    return userJson.data?.[0]?.id ?? null
  }

  const broadcasterId = await resolveBroadcasterId()
  if (!broadcasterId) {
    return NextResponse.json({ error: "not_found" }, { status: 404 })
  }

  const subscribe = (type: "stream.online" | "stream.offline" | "channel.update") =>
    fetch("https://api.twitch.tv/helix/eventsub/subscriptions", {
      method: "POST",
      headers: {
        "Client-Id": clientId,
        Authorization: `Bearer ${bearer}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        type,
        version: "1",
        condition: { broadcaster_user_id: broadcasterId },
        transport: { method: "websocket", session_id: sessionId },
      }),
      cache: "no-store",
    })

  const onlineRes = await subscribe("stream.online")
  const offlineRes = await subscribe("stream.offline")
  const updateRes = await subscribe("channel.update")
  if (!onlineRes.ok || !offlineRes.ok) {
    const errText = `${await onlineRes.text().catch(() => "")} ${await offlineRes
      .text()
      .catch(() => "")}`
    return NextResponse.json(
      {
        error: "eventsub",
        status: !onlineRes.ok ? onlineRes.status : offlineRes.status,
        message: errText.slice(0, 400),
      },
      { status: 502 },
    )
  }

  const listed = await fetch(
    "https://api.twitch.tv/helix/eventsub/subscriptions",
    {
      headers: {
        "Client-Id": clientId,
        Authorization: `Bearer ${bearer}`,
      },
      cache: "no-store",
    },
  )
  let subscriptionsOk: boolean = onlineRes.ok && offlineRes.ok
  if (listed.ok) {
    const json = (await listed.json()) as {
      data?: Array<{
        type?: string
        status?: string
        transport?: { session_id?: string }
      }>
    }
    const enabled = (json.data ?? []).filter(
      (row) =>
        row.status === "enabled" && row.transport?.session_id === sessionId,
    )
    const types = new Set(enabled.map((row) => row.type))
    subscriptionsOk = types.has("stream.online") && types.has("stream.offline")
  }

  return NextResponse.json({
    ok: subscriptionsOk,
    broadcasterId,
    subscriptionsOk,
    channelUpdate: updateRes.ok,
  })
}
