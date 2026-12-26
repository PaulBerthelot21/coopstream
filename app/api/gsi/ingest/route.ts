import { NextRequest, NextResponse } from "next/server"

import { parseCs2GsiPayload } from "@/lib/gsi/parse"
import { getCs2Snapshot, setCs2Snapshot } from "@/lib/gsi/store"
import { safeRecordJournalEvent } from "@/lib/regie/journal"
import {
  normalizeCoopstreamKey,
  readKeyFromHeaders,
  readKeyFromSearchParams,
  requireRoomKey,
} from "@/lib/overlay/room-auth"
import { liveWriteErrorResponse } from "@/lib/live/http"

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
    const previous = await getCs2Snapshot(room.key)
    await setCs2Snapshot(room.key, snapshot)
    const roundChanged =
      snapshot.round != null && snapshot.round !== previous?.round
    const scoreChanged =
      (snapshot.scoreCt != null && snapshot.scoreCt !== previous?.scoreCt) ||
      (snapshot.scoreT != null && snapshot.scoreT !== previous?.scoreT)
    if (roundChanged || scoreChanged) {
      await safeRecordJournalEvent(room.key, {
        id: `gsi-${snapshot.round ?? "x"}-${snapshot.scoreCt ?? 0}-${snapshot.scoreT ?? 0}-${snapshot.at}`,
        type: "gsi",
        at: snapshot.at,
        payload: {
          round: snapshot.round ?? null,
          scoreCt: snapshot.scoreCt ?? null,
          scoreT: snapshot.scoreT ?? null,
          phase: snapshot.phase ?? null,
        },
      })
    }
  } catch (error) {
    return liveWriteErrorResponse(error)
  }
  return NextResponse.json({ ok: true, snapshot })
}
