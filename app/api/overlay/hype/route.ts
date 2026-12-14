import { NextRequest, NextResponse } from "next/server"

import { createHypeModeState } from "@/lib/overlay/hype-mode"
import { getHypeMode, setHypeMode } from "@/lib/overlay/hype-mode-server"

export async function POST(req: NextRequest) {
  let body: { enabled?: boolean; scopeKey?: string }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return NextResponse.json({ error: "json invalide" }, { status: 400 })
  }

  if (typeof body.enabled !== "boolean") {
    return NextResponse.json({ error: "enabled requis" }, { status: 400 })
  }

  const scopeKey = (body.scopeKey ?? "").trim() || "global"
  const state = createHypeModeState(body.enabled)
  setHypeMode(scopeKey, state)
  if (scopeKey !== "global") setHypeMode("global", state)

  return NextResponse.json({ ok: true, state })
}

export async function GET(req: NextRequest) {
  const scopeKey =
    req.nextUrl.searchParams.get("scopeKey")?.trim() || "global"
  const state = getHypeMode(scopeKey)
  return NextResponse.json({
    state: state ?? { enabled: false, at: 0 },
  })
}
