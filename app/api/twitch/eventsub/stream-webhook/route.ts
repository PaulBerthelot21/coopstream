import { NextRequest, NextResponse } from "next/server"

import {
  applyStreamOffline,
  applyStreamOnline,
  reconcileWithHelix,
} from "@/lib/regie/engine"
import {
  isFreshEventSubTimestamp,
  verifyEventSubSignature,
} from "@/lib/regie/eventsub-webhook"
import { findRoomByTwitchUserId } from "@/lib/regie/store"
import { parseRfc3339Ms } from "@/lib/regie/time"

/**
 * Callback EventSub webhook `stream.online` / `stream.offline`.
 * Détection serveur même si admin et overlay sont momentanément fermés.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.TWITCH_EVENTSUB_SECRET?.trim()
  if (!secret) {
    return NextResponse.json(
      { error: "TWITCH_EVENTSUB_SECRET manquant" },
      { status: 503 },
    )
  }

  const raw = await req.text()
  const messageId = req.headers.get("Twitch-Eventsub-Message-Id") ?? ""
  const timestamp = req.headers.get("Twitch-Eventsub-Message-Timestamp") ?? ""
  const signature = req.headers.get("Twitch-Eventsub-Message-Signature") ?? ""
  const messageType = req.headers.get("Twitch-Eventsub-Message-Type") ?? ""

  if (
    !messageId ||
    !timestamp ||
    !signature ||
    !isFreshEventSubTimestamp(timestamp) ||
    !verifyEventSubSignature({
      secret,
      messageId,
      timestamp,
      body: raw,
      signature,
    })
  ) {
    return NextResponse.json({ error: "signature invalide" }, { status: 403 })
  }

  let payload: {
    challenge?: string
    subscription?: { type?: string }
    event?: {
      id?: string
      broadcaster_user_id?: string
      started_at?: string
      type?: string
    }
  }
  try {
    payload = JSON.parse(raw) as typeof payload
  } catch {
    return NextResponse.json({ error: "json invalide" }, { status: 400 })
  }

  if (messageType === "webhook_callback_verification") {
    return new NextResponse(payload.challenge ?? "", {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    })
  }

  if (messageType === "revocation") {
    return NextResponse.json({ ok: true })
  }

  const twitchUserId = payload.event?.broadcaster_user_id?.trim()
  if (!twitchUserId) {
    return NextResponse.json({ ok: true })
  }
  const room = await findRoomByTwitchUserId(twitchUserId)
  if (!room) return NextResponse.json({ ok: true })

  const subType = payload.subscription?.type
  try {
    if (subType === "stream.online") {
      const startedAt = parseRfc3339Ms(payload.event?.started_at) ?? Date.now()
      await applyStreamOnline(room.key, {
        twitchStreamId: payload.event?.id ?? null,
        startedAt,
        messageId,
        eventAt: Date.parse(timestamp) || startedAt,
      })
      await reconcileWithHelix(room.key, Date.now(), { force: true })
    } else if (subType === "stream.offline") {
      await applyStreamOffline(room.key, Date.now(), {
        messageId,
        eventAt: Date.parse(timestamp) || Date.now(),
      })
      await reconcileWithHelix(room.key, Date.now(), { force: true })
    } else if (subType === "channel.update") {
      await reconcileWithHelix(room.key, Date.now(), { force: true })
    }
  } catch {
    return NextResponse.json({ error: "traitement impossible" }, { status: 503 })
  }

  return NextResponse.json({ ok: true })
}
