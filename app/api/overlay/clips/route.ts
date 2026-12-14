import { NextRequest, NextResponse } from "next/server"

import { createClipItem } from "@/lib/overlay/clips"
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
  const scopeKey =
    req.nextUrl.searchParams.get("scopeKey")?.trim() || "global"
  return NextResponse.json({
    items: listClipItems(scopeKey),
  })
}

export async function POST(req: NextRequest) {
  let body: { scopeKey?: string; url?: string; caption?: string; from?: string }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return NextResponse.json({ error: "json invalide" }, { status: 400 })
  }

  const url = body.url?.trim() ?? ""
  if (!url || !isHttpUrl(url)) {
    return NextResponse.json({ error: "url http(s) requise" }, { status: 400 })
  }

  const scopeKey = (body.scopeKey ?? "").trim() || "global"
  const item = createClipItem({
    url,
    caption: body.caption,
    from: body.from,
  })
  const items = pushClipItem(scopeKey, item)
  if (scopeKey !== "global") pushClipItem("global", item)

  return NextResponse.json({ ok: true, item, items })
}
