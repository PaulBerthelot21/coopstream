import { NextRequest, NextResponse } from "next/server"

import {
  applyStreamOffline,
  applyStreamOnline,
  reconcileWithHelix,
  setEventSubStatus,
} from "@/lib/regie/engine"
import { requireRoomKey } from "@/lib/overlay/room-auth"
import { isRegieEventSubStatus } from "@/lib/regie/types"
import { parseRfc3339Ms } from "@/lib/regie/time"
import { regieWriteErrorResponse } from "@/lib/regie/http"

/**
 * Relais EventSub overlay → serveur. Permet à Bryan de streamer
 * sans que l’admin (ni Paul) reste ouvert : l’overlay OBS pousse
 * stream.online / offline et la réconciliation Helix après reconnexion.
 */
export async function POST(req: NextRequest) {
  let body: {
    coopstreamKey?: string
    type?: string
    status?: string
    twitchStreamId?: string
    startedAt?: string | number
    category?: string
    title?: string
    messageId?: string
    eventAt?: string | number
    sessionId?: string
    keepaliveTimeoutSec?: number
  }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return NextResponse.json({ error: "json invalide" }, { status: 400 })
  }

  const room = await requireRoomKey(body.coopstreamKey)
  if (!room.ok) return room.response

  try {
    if (body.type === "status") {
      if (!isRegieEventSubStatus(body.status)) {
        return NextResponse.json({ error: "status invalide" }, { status: 400 })
      }
      const eventAt =
        typeof body.eventAt === "number"
          ? body.eventAt
          : parseRfc3339Ms(body.eventAt) ?? Date.now()
      await setEventSubStatus(room.key, body.status, Date.now(), {
        sessionId: body.sessionId ?? undefined,
        keepaliveTimeoutSec:
          typeof body.keepaliveTimeoutSec === "number"
            ? body.keepaliveTimeoutSec
            : undefined,
        keepalive: body.status === "subscribed",
      })
      if (body.status === "reconnecting" || body.status === "subscribed") {
        await reconcileWithHelix(room.key, Date.now(), { force: true })
      }
      void eventAt
      return NextResponse.json({ ok: true })
    }

    if (body.type === "keepalive") {
      await setEventSubStatus(room.key, "subscribed", Date.now(), {
        sessionId: body.sessionId ?? undefined,
        keepalive: true,
      })
      return NextResponse.json({ ok: true })
    }

    if (body.type === "stream.online") {
      const startedAt =
        typeof body.startedAt === "number"
          ? body.startedAt
          : parseRfc3339Ms(body.startedAt) ?? Date.now()
      const eventAt =
        typeof body.eventAt === "number"
          ? body.eventAt
          : parseRfc3339Ms(typeof body.eventAt === "string" ? body.eventAt : null) ??
            startedAt
      await applyStreamOnline(room.key, {
        twitchStreamId: body.twitchStreamId ?? null,
        startedAt,
        category: body.category ?? null,
        title: body.title ?? null,
        messageId: body.messageId ?? null,
        eventAt,
      })
      await reconcileWithHelix(room.key, Date.now(), { force: true })
      return NextResponse.json({ ok: true })
    }

    if (body.type === "stream.offline") {
      const eventAt =
        typeof body.eventAt === "number"
          ? body.eventAt
          : parseRfc3339Ms(typeof body.eventAt === "string" ? body.eventAt : null) ??
            Date.now()
      await applyStreamOffline(room.key, Date.now(), {
        messageId: body.messageId ?? null,
        eventAt,
      })
      await reconcileWithHelix(room.key, Date.now(), { force: true })
      return NextResponse.json({ ok: true })
    }

    if (body.type === "channel.update") {
      await reconcileWithHelix(room.key, Date.now(), { force: true })
      return NextResponse.json({ ok: true })
    }

    if (body.type === "reconnect") {
      await setEventSubStatus(room.key, "reconnecting", Date.now(), {
        sessionId: body.sessionId ?? undefined,
      })
      await reconcileWithHelix(room.key, Date.now(), { force: true })
      return NextResponse.json({ ok: true })
    }

    return NextResponse.json({ error: "type invalide" }, { status: 400 })
  } catch (error) {
    return regieWriteErrorResponse(error)
  }
}
