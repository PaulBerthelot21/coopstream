import { NextRequest, NextResponse } from "next/server"

import { parseCs2GsiPayload } from "@/lib/gsi/parse"
import { setCs2Snapshot } from "@/lib/gsi/store"
import {
  normalizeCoopstreamKey,
  readKeyFromHeaders,
  readKeyFromSearchParams,
  requireRoomKey,
} from "@/lib/overlay/room-auth"

export const runtime = "nodejs"

function readKeyFromBody(body: unknown): string {
  if (!body || typeof body !== "object") return ""
  const record = body as Record<string, unknown>
  const direct = normalizeCoopstreamKey(record.coopstreamKey)
  if (direct) return direct
  const auth = record.auth
  if (auth && typeof auth === "object") {
    return normalizeCoopstreamKey((auth as Record<string, unknown>).token)
  }
  return ""
}

/**
 * Ingest GSI CS2. Clé room : `coopstreamKey` (body, query, header `x-coopstream-key`)
 * ou `auth.token` du payload CS2.
 */
export async function POST(req: NextRequest) {
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "json invalide" }, { status: 400 })
  }

  const room = await requireRoomKey(
    readKeyFromBody(body) ||
      readKeyFromHeaders(req) ||
      readKeyFromSearchParams(req),
  )
  if (!room.ok) return room.response

  const snapshot = parseCs2GsiPayload(body)
  try {
    await setCs2Snapshot(room.key, snapshot)
  } catch {
    return NextResponse.json(
      { error: "DB indisponible (migrations manquantes ?)" },
      { status: 503 },
    )
  }
  return NextResponse.json({ ok: true, snapshot })
}
