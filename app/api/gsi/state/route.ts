import { NextRequest, NextResponse } from "next/server"

import { getCs2Snapshot } from "@/lib/gsi/store"
import { readKeyFromSearchParams } from "@/lib/overlay/room-auth"

export const runtime = "nodejs"

export async function GET(req: NextRequest) {
  const coopstreamKey = readKeyFromSearchParams(req)
  const snapshot = coopstreamKey ? getCs2Snapshot(coopstreamKey) : null
  return NextResponse.json(
    { snapshot },
    { headers: { "Cache-Control": "no-store" } },
  )
}
