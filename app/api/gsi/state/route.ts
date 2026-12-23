import { NextRequest, NextResponse } from "next/server"

import { getCs2Snapshot } from "@/lib/gsi/store"
import { readKeyFromSearchParams } from "@/lib/overlay/room-auth"
import { liveReadErrorResponse } from "@/lib/live/http"

export const runtime = "nodejs"

export async function GET(req: NextRequest) {
  const coopstreamKey = readKeyFromSearchParams(req)
  try {
    const snapshot = coopstreamKey ? await getCs2Snapshot(coopstreamKey) : null
    return NextResponse.json(
      { snapshot },
      { headers: { "Cache-Control": "no-store" } },
    )
  } catch (error) {
    return liveReadErrorResponse({ snapshot: null }, error, {
      headers: { "Cache-Control": "no-store" },
    })
  }
}
