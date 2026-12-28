import { NextRequest, NextResponse } from "next/server"

import { ackToast, getPendingOverlayCue, tickRoom } from "@/lib/regie/engine"
import { readKeyFromSearchParams, requireRoomKey } from "@/lib/overlay/room-auth"
import { migrateLegacyRoomPromo } from "@/lib/regie/legacy-promo"
import { listTemplates } from "@/lib/regie/store"
import { regieReadErrorResponse, regieWriteErrorResponse } from "@/lib/regie/http"

export async function GET(req: NextRequest) {
  const scopeKey = readKeyFromSearchParams(req)
  if (!scopeKey) return NextResponse.json({ promo: null, programOwned: false })
  const room = await requireRoomKey(scopeKey)
  if (!room.ok) return NextResponse.json({ promo: null, programOwned: false })

  try {
    await migrateLegacyRoomPromo(room.key)
    const promo = await getPendingOverlayCue(room.key, "promo")
    const templates = await listTemplates(room.key, "twitch")
    const programOwned = templates.some((item) => item.kind === "promo")
    return NextResponse.json(
      { promo, programOwned },
      { headers: { "Cache-Control": "no-store" } },
    )
  } catch (error) {
    return regieReadErrorResponse({ promo: null, programOwned: false }, error)
  }
}

export async function POST(req: NextRequest) {
  let body: { coopstreamKey?: string; eventId?: string; action?: string }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return NextResponse.json({ error: "json invalide" }, { status: 400 })
  }

  const room = await requireRoomKey(body.coopstreamKey)
  if (!room.ok) return room.response

  try {
    if (body.action === "tick") {
      await tickRoom(room.key)
      return NextResponse.json({ ok: true })
    }
    const eventId = typeof body.eventId === "string" ? body.eventId.trim() : ""
    if (!eventId) {
      return NextResponse.json({ error: "eventId requis" }, { status: 400 })
    }
    const result = await ackToast(room.key, eventId)
    return NextResponse.json(result, { status: result.ok ? 200 : 409 })
  } catch (error) {
    return regieWriteErrorResponse(error)
  }
}
