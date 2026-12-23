import { NextRequest, NextResponse } from "next/server"

import { parseWheelStatus, sanitizeOverlayId } from "@/lib/overlay/heartbeat"
import { getHeartbeatStatus, recordHeartbeat } from "@/lib/overlay/heartbeat-server"
import { readKeyFromSearchParams, requireRoomKey } from "@/lib/overlay/room-auth"

const EMPTY_STATUS = {
  connected: false,
  lastPingAt: null,
  overlays: [] as { overlay: string; lastPingAt: number }[],
  wheel: null,
}

export async function POST(req: NextRequest) {
  let body: { coopstreamKey?: string; overlay?: string; wheel?: string }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return NextResponse.json({ error: "json invalide" }, { status: 400 })
  }

  const room = await requireRoomKey(body.coopstreamKey)
  if (!room.ok) return room.response

  try {
    await recordHeartbeat(
      room.key,
      sanitizeOverlayId(body.overlay),
      parseWheelStatus(body.wheel),
    )
  } catch {
    return NextResponse.json(
      { error: "DB indisponible (migrations manquantes ?)" },
      { status: 503 },
    )
  }
  return NextResponse.json({ ok: true })
}

export async function GET(req: NextRequest) {
  const scopeKey = readKeyFromSearchParams(req)
  try {
    return NextResponse.json(await getHeartbeatStatus(scopeKey), {
      headers: { "Cache-Control": "no-store" },
    })
  } catch {
    return NextResponse.json(
      { ...EMPTY_STATUS, serverTime: Date.now() },
      { headers: { "Cache-Control": "no-store" } },
    )
  }
}
