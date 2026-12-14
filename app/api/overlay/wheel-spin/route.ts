import { NextRequest, NextResponse } from "next/server"

import { createWheelSpinEvent } from "@/lib/overlay/wheel-spin"
import {
  getWheelSpinEvent,
  setWheelSpinEvent,
} from "@/lib/overlay/wheel-spin-server"

export async function POST(req: NextRequest) {
  let body: { scopeKey?: string; reason?: string; displayName?: string }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return NextResponse.json({ error: "json invalide" }, { status: 400 })
  }

  const scopeKey = (body.scopeKey ?? "").trim() || "global"
  const event = createWheelSpinEvent({
    reason: body.reason,
    displayName: body.displayName,
  })
  setWheelSpinEvent(scopeKey, event)
  if (scopeKey !== "global") setWheelSpinEvent("global", event)

  return NextResponse.json({ ok: true, event })
}

export async function GET(req: NextRequest) {
  const scopeKey =
    req.nextUrl.searchParams.get("scopeKey")?.trim() || "global"
  const sinceRaw = req.nextUrl.searchParams.get("since")
  const since = sinceRaw ? Number(sinceRaw) : 0
  const event = getWheelSpinEvent(scopeKey)
  if (!event) return NextResponse.json({ event: null })
  if (Number.isFinite(since) && event.at <= since) {
    return NextResponse.json({ event: null })
  }
  return NextResponse.json({ event })
}
