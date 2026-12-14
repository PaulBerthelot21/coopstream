import { NextRequest, NextResponse } from "next/server"

import { createClipItem } from "@/lib/overlay/clips"
import { readKeyFromSearchParams, requireRoomKey } from "@/lib/overlay/room-auth"
import { listClipItems, pushClipItem } from "@/lib/overlay/clips-server"

function isHttpUrl(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === "http:" || url.protocol === "https:"
  } catch {
    return false
  }
}

export async function GET(req: NextRequest) {
  const scopeKey = readKeyFromSearchParams(req)
  return NextResponse.json({
    items: scopeKey ? listClipItems(scopeKey) : [],
  })
}

export async function POST(req: NextRequest) {
  let body: { coopstreamKey?: string; url?: string; caption?: string; from?: string }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return NextResponse.json({ error: "json invalide" }, { status: 400 })
  }

  const room = await requireRoomKey(body.coopstreamKey)
  if (!room.ok) return room.response

  const url = body.url?.trim() ?? ""
  if (!url || !isHttpUrl(url)) {
    return NextResponse.json({ error: "url http(s) requise" }, { status: 400 })
  }

  const item = createClipItem({
    url,
    caption: body.caption,
    from: body.from,
  })
  const items = pushClipItem(room.key, item)

  return NextResponse.json({ ok: true, item, items })
}
