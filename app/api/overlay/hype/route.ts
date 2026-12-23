import { NextRequest, NextResponse } from "next/server"

import { createHypeModeState } from "@/lib/overlay/hype-mode"
import { readKeyFromSearchParams, requireRoomKey } from "@/lib/overlay/room-auth"
import { getHypeMode, setHypeMode } from "@/lib/overlay/hype-mode-server"
import { liveReadErrorResponse, liveWriteErrorResponse } from "@/lib/live/http"
import { safeRecordJournalEvent } from "@/lib/regie/journal"

export async function POST(req: NextRequest) {
  let body: { enabled?: boolean; coopstreamKey?: string; at?: number }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return NextResponse.json({ error: "json invalide" }, { status: 400 })
  }

  const room = await requireRoomKey(body.coopstreamKey)
  if (!room.ok) return room.response

  if (typeof body.enabled !== "boolean") {
    return NextResponse.json({ error: "enabled requis" }, { status: 400 })
  }

  const state = createHypeModeState(body.enabled)
  if (typeof body.at === "number" && Number.isFinite(body.at) && body.at > 0) {
    state.at = body.at
  }

  try {
    await setHypeMode(room.key, state)
    await safeRecordJournalEvent(room.key, {
      id: `hype-${state.at}-${state.enabled ? "on" : "off"}`,
      type: "hype",
      at: state.at,
      payload: { enabled: state.enabled },
    })
  } catch (error) {
    return liveWriteErrorResponse(error)
  }

  return NextResponse.json({ ok: true, state })
}

export async function GET(req: NextRequest) {
  const scopeKey = readKeyFromSearchParams(req)
  try {
    const state = scopeKey ? await getHypeMode(scopeKey) : null
    return NextResponse.json({
      state: state ?? { enabled: false, at: 0 },
    })
  } catch (error) {
    return liveReadErrorResponse({ state: { enabled: false, at: 0 } }, error)
  }
}
