import { NextRequest, NextResponse } from "next/server"

import {
  createOverlayTestEvent,
  isOverlayTestKind,
} from "@/lib/overlay/test-events"
import { readKeyFromSearchParams, requireRoomKey } from "@/lib/overlay/room-auth"
import {
  getOverlayTestEvent,
  setOverlayTestEvent,
} from "@/lib/overlay/test-events-server"

/** Déclenche un event de test (panneau `/overlay-test` ou télécommande `/remote`). */
export async function POST(req: NextRequest) {
  let body: { kind?: string; displayName?: string; coopstreamKey?: string }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return NextResponse.json({ error: "json invalide" }, { status: 400 })
  }

  const room = await requireRoomKey(body.coopstreamKey)
  if (!room.ok) return room.response

  if (!isOverlayTestKind(body.kind)) {
    return NextResponse.json({ error: "kind invalide" }, { status: 400 })
  }
  const kind = body.kind

  const event = createOverlayTestEvent(kind, body.displayName)
  setOverlayTestEvent(room.key, event)

  return NextResponse.json({ ok: true, event })
}

/** Poll côté overlays OBS (même origine / même scopeKey). */
export async function GET(req: NextRequest) {
  const scopeKey = readKeyFromSearchParams(req)
  if (!scopeKey) return NextResponse.json({ event: null })
  const sinceRaw = req.nextUrl.searchParams.get("since")
  const since = sinceRaw ? Number(sinceRaw) : 0

  const event = getOverlayTestEvent(scopeKey)
  if (!event) {
    return NextResponse.json({ event: null })
  }
  if (Number.isFinite(since) && event.at <= since) {
    return NextResponse.json({ event: null })
  }
  return NextResponse.json({ event })
}
