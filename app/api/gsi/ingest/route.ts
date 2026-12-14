import { NextRequest, NextResponse } from "next/server"

import { parseCs2GsiPayload } from "@/lib/gsi/parse"
import { setCs2Snapshot } from "@/lib/gsi/store"

export const runtime = "nodejs"

export async function POST(req: NextRequest) {
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "json invalide" }, { status: 400 })
  }

  const snapshot = parseCs2GsiPayload(body)
  setCs2Snapshot(snapshot)
  return NextResponse.json({ ok: true, snapshot })
}
