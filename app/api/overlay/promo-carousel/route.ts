import { NextRequest, NextResponse } from "next/server"

import { prisma } from "@/lib/prisma"
import { promoCarouselItems } from "@/lib/overlay/promo-carousel"
import { readKeyFromSearchParams, requireRoomKey } from "@/lib/overlay/room-auth"
import { migrateLegacyRoomPromo } from "@/lib/regie/legacy-promo"
import { listTemplates } from "@/lib/regie/store"
import { regieReadErrorResponse } from "@/lib/regie/http"

const EMPTY = { items: [], link: null, cta: null }

export async function GET(req: NextRequest) {
  const scopeKey = readKeyFromSearchParams(req)
  if (!scopeKey) return NextResponse.json(EMPTY)
  const room = await requireRoomKey(scopeKey)
  if (!room.ok) return NextResponse.json(EMPTY)

  try {
    await migrateLegacyRoomPromo(room.key)
    const templates = await listTemplates(room.key, "twitch")
    let link: string | null = null
    let cta: string | null = null
    try {
      const display = await prisma.coopStreamRoom.findUnique({
        where: { key: room.key },
        select: { promoLink: true, promoCta: true },
      })
      link = display?.promoLink?.trim() || null
      cta = display?.promoCta?.trim() || null
    } catch {
      // lien / CTA facultatifs
    }
    return NextResponse.json(
      {
        items: promoCarouselItems(templates),
        link,
        cta,
      },
      { headers: { "Cache-Control": "no-store" } },
    )
  } catch (error) {
    return regieReadErrorResponse(EMPTY, error)
  }
}
