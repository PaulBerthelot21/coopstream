import { NextRequest, NextResponse } from "next/server"

import { parseWheelStatus, sanitizeOverlayId } from "@/lib/overlay/heartbeat"
import { getHeartbeatStatus, recordHeartbeat } from "@/lib/overlay/heartbeat-server"
import { readKeyFromSearchParams, requireRoomKey } from "@/lib/overlay/room-auth"

export async function POST(req: NextRequest) {
  let body: { coopstreamKey?: string; overlay?: string; wheel?: string }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return NextResponse.json({ error: "json invalide" }, { status: 400 })
  }

  const room = await requireRoomKey(body.coopstreamKey)
  if (!room.ok) return room.response

  recordHeartbeat(
    room.key,
    sanitizeOverlayId(body.overlay),
    parseWheelStatus(body.wheel),
  )
  return NextResponse.json({ ok: true })
}

export async function GET(req: NextRequest) {
  const scopeKey = readKeyFromSearchParams(req)
  return NextResponse.json(getHeartbeatStatus(scopeKey), {
    headers: { "Cache-Control": "no-store" },
  })
}
