import { NextRequest, NextResponse } from "next/server"

import {
  createWheelSpinEvent,
  type WheelSpinEvent,
} from "@/lib/overlay/wheel-spin"
import { readKeyFromSearchParams, requireRoomKey } from "@/lib/overlay/room-auth"
import {
  getWheelSpinEvent,
  setWheelSpinEvent,
} from "@/lib/overlay/wheel-spin-server"
import { liveReadErrorResponse, liveWriteErrorResponse } from "@/lib/live/http"
import { safeRecordJournalEvent } from "@/lib/regie/journal"

/** Réutilise l'event client (BroadcastChannel) pour éviter un 2e tirage via le poll. */
function resolveSpinEvent(body: {
  reason?: string
  displayName?: string
  event?: Partial<WheelSpinEvent> | null
  id?: string
  at?: number
}): WheelSpinEvent {
  const raw = body.event ?? body
  const id = typeof raw.id === "string" ? raw.id.trim() : ""
  const at = typeof raw.at === "number" ? raw.at : Number(raw.at)
  if (id && Number.isFinite(at) && at > 0) {
    return {
      id,
      at,
      reason:
        (typeof raw.reason === "string" ? raw.reason.trim() : "") ||
        body.reason?.trim() ||
        undefined,
      displayName:
        (typeof raw.displayName === "string" ? raw.displayName.trim() : "") ||
        body.displayName?.trim() ||
        undefined,
    }
  }
  return createWheelSpinEvent({
    reason: body.reason,
    displayName: body.displayName,
  })
}

export async function POST(req: NextRequest) {
  let body: {
    coopstreamKey?: string
    reason?: string
    displayName?: string
    event?: Partial<WheelSpinEvent> | null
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

  const event = resolveSpinEvent(body)
  try {
    await setWheelSpinEvent(room.key, event)
    await safeRecordJournalEvent(room.key, {
      id: `wheel-${event.id}`,
      type: "wheel",
      at: event.at,
      payload: {
        reason: event.reason ?? null,
        displayName: event.displayName ?? null,
      },
    })
  } catch (error) {
    return liveWriteErrorResponse(error)
  }

  return NextResponse.json({ ok: true, event })
}

export async function GET(req: NextRequest) {
  const scopeKey = readKeyFromSearchParams(req)
  if (!scopeKey) return NextResponse.json({ event: null })
  const sinceRaw = req.nextUrl.searchParams.get("since")
  const since = sinceRaw ? Number(sinceRaw) : 0
  try {
    const event = await getWheelSpinEvent(scopeKey)
    if (!event) return NextResponse.json({ event: null })
    if (Number.isFinite(since) && event.at <= since) {
      return NextResponse.json({ event: null })
    }
    return NextResponse.json({ event })
  } catch (error) {
    return liveReadErrorResponse({ event: null }, error)
  }
}
