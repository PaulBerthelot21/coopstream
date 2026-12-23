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
      await setEventSubStatus(room.key, body.status)
      if (body.status === "reconnecting" || body.status === "subscribed") {
        await reconcileWithHelix(room.key, Date.now(), { force: true })
      }
      return NextResponse.json({ ok: true })
    }

    if (body.type === "stream.online") {
      const startedAt =
        typeof body.startedAt === "number"
          ? body.startedAt
          : parseRfc3339Ms(body.startedAt) ?? Date.now()
      await applyStreamOnline(room.key, {
        twitchStreamId: body.twitchStreamId ?? null,
        startedAt,
        category: body.category ?? null,
        title: body.title ?? null,
      })
      await reconcileWithHelix(room.key, Date.now(), { force: true })
      return NextResponse.json({ ok: true })
    }

    if (body.type === "stream.offline") {
      await applyStreamOffline(room.key)
      await reconcileWithHelix(room.key, Date.now(), { force: true })
      return NextResponse.json({ ok: true })
    }

    if (body.type === "reconnect") {
      await setEventSubStatus(room.key, "reconnecting")
      await reconcileWithHelix(room.key, Date.now(), { force: true })
      return NextResponse.json({ ok: true })
    }

    return NextResponse.json({ error: "type invalide" }, { status: 400 })
  } catch (error) {
    return regieWriteErrorResponse(error)
  }
}
