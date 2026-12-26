import { NextRequest, NextResponse } from "next/server"

import {
  createOverlayTestEvent,
  isOverlayTestKind,
  type OverlayTestEvent,
} from "@/lib/overlay/test-events"
import { readKeyFromSearchParams, requireRoomKey } from "@/lib/overlay/room-auth"
import {
  getOverlayTestEvent,
  setOverlayTestEvent,
} from "@/lib/overlay/test-events-server"
import { liveReadErrorResponse, liveWriteErrorResponse } from "@/lib/live/http"
import { safeRecordJournalEvent } from "@/lib/regie/journal"

function resolveTestEvent(
  kind: OverlayTestEvent["kind"],
  body: { displayName?: string; id?: string; at?: number },
): OverlayTestEvent {
  const event = createOverlayTestEvent(kind, body.displayName)
  const id = typeof body.id === "string" ? body.id.trim() : ""
  const at = typeof body.at === "number" ? body.at : Number(body.at)
  if (id) event.id = id
  if (Number.isFinite(at) && at > 0) event.at = at
  return event
}

/** Déclenche un event de test (panneau `/overlay-test` ou télécommande `/remote`). */
export async function POST(req: NextRequest) {
  let body: {
    kind?: string
    displayName?: string
    coopstreamKey?: string
    id?: string
    at?: number
  }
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

  const event = resolveTestEvent(kind, body)
  try {
    await setOverlayTestEvent(room.key, event)
    await safeRecordJournalEvent(room.key, {
      id: `test-${event.id}`,
      type: "test",
      at: event.at,
      payload: { kind: event.kind, displayName: event.displayName },
      test: true,
    })
  } catch (error) {
    return liveWriteErrorResponse(error)
  }

  return NextResponse.json({ ok: true, event })
}

/** Poll côté overlays OBS (même origine / même scopeKey). */
export async function GET(req: NextRequest) {
  const scopeKey = readKeyFromSearchParams(req)
  if (!scopeKey) return NextResponse.json({ event: null })
  const sinceRaw = req.nextUrl.searchParams.get("since")
  const since = sinceRaw ? Number(sinceRaw) : 0

  try {
    const event = await getOverlayTestEvent(scopeKey)
    if (!event) {
      return NextResponse.json({ event: null })
    }
    if (Number.isFinite(since) && event.at <= since) {
      return NextResponse.json({ event: null })
    }
    return NextResponse.json({ event })
  } catch (error) {
    return liveReadErrorResponse({ event: null }, error)
  }
}
