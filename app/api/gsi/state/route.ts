import { NextResponse } from "next/server"

import { getCs2Snapshot } from "@/lib/gsi/store"

export const runtime = "nodejs"

export async function GET() {
  const snapshot = getCs2Snapshot()
  return NextResponse.json(
    { snapshot },
    { headers: { "Cache-Control": "no-store" } },
  )
}
