import { NextRequest, NextResponse } from "next/server"

import { createClipItem, type ClipItem } from "@/lib/overlay/clips"
import { readKeyFromSearchParams, requireRoomKey } from "@/lib/overlay/room-auth"
import { listClipItems, pushClipItem } from "@/lib/overlay/clips-server"
import { liveReadErrorResponse, liveWriteErrorResponse } from "@/lib/live/http"
import { safeRecordJournalEvent } from "@/lib/regie/journal"

function isHttpUrl(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === "http:" || url.protocol === "https:"
  } catch {
    return false
  }
}

function resolveClipItem(body: {
  url: string
  caption?: string
  from?: string
  id?: string
  at?: number
}): ClipItem {
  const created = createClipItem({
    url: body.url,
    caption: body.caption,
    from: body.from,
  })
  const id = typeof body.id === "string" ? body.id.trim() : ""
  const at = typeof body.at === "number" ? body.at : Number(body.at)
  if (id) created.id = id
  if (Number.isFinite(at) && at > 0) created.at = at
  return created
}

export async function GET(req: NextRequest) {
  const scopeKey = readKeyFromSearchParams(req)
  try {
    return NextResponse.json({
      items: scopeKey ? await listClipItems(scopeKey) : [],
    })
  } catch (error) {
    return liveReadErrorResponse({ items: [] }, error)
  }
}

export async function POST(req: NextRequest) {
  let body: {
    coopstreamKey?: string
    url?: string
    caption?: string
    from?: string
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

  const url = body.url?.trim() ?? ""
  if (!url || !isHttpUrl(url)) {
    return NextResponse.json({ error: "url http(s) requise" }, { status: 400 })
  }

  const item = resolveClipItem({
    url,
    caption: body.caption,
    from: body.from,
    id: body.id,
    at: body.at,
  })

  try {
    const items = await pushClipItem(room.key, item)
    await safeRecordJournalEvent(room.key, {
      id: `clip-${item.id}`,
      type: "clip",
      at: item.at,
      payload: { clipId: item.id, caption: item.caption, from: item.from },
    })
    return NextResponse.json({ ok: true, item, items })
  } catch (error) {
    return liveWriteErrorResponse(error)
  }
}
