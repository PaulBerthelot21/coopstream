import {
  clampPromoTiming,
  parsePromoMessages,
  serializePromoMessages,
} from "@/lib/overlay/promo"
import { prisma } from "@/lib/prisma"
import { scheduleEvent } from "@/lib/regie/engine"
import { listTemplates } from "@/lib/regie/store"

export const LEGACY_PROMO_TEMPLATE_ID = "legacy-room-promo"

function samePromoMessages(left: string, right: string) {
  return serializePromoMessages(parsePromoMessages(left)) === serializePromoMessages(parsePromoMessages(right))
}

/** Reprend la promo room dans la liste Messages, puis coupe le cycle autonome. */
export async function migrateLegacyRoomPromo(roomKey: string): Promise<void> {
  const key = roomKey.trim()
  if (!key) return

  try {
    const room = await prisma.coopStreamRoom.findUnique({
      where: { key },
      select: {
        id: true,
        promoEnabled: true,
        promoMessage: true,
        promoIntervalMs: true,
        promoDurationMs: true,
        promoMigrated: true,
      },
    })
    if (!room) return
    if (room.promoMigrated && !room.promoEnabled) return

    const messages = parsePromoMessages(room.promoMessage)
    const serialized = serializePromoMessages(messages)
    const templates = await listTemplates(key, "twitch")
    const alreadyImported = templates.some((item) => item.templateId === LEGACY_PROMO_TEMPLATE_ID)
    const alreadyListed = Boolean(
      serialized &&
        templates.some((item) => item.kind === "promo" && samePromoMessages(item.message, serialized)),
    )

    if (!room.promoMigrated && !alreadyImported && !alreadyListed && serialized) {
      const timing = clampPromoTiming({
        intervalMs: room.promoIntervalMs,
        durationMs: room.promoDurationMs,
      })
      await scheduleEvent(key, {
        templateId: LEGACY_PROMO_TEMPLATE_ID,
        offsetMs: 0,
        kind: "promo",
        title: "Promo",
        message: serialized,
        durationMs: timing.durationMs,
        intervalMs: timing.intervalMs,
        enabled: Boolean(room.promoEnabled),
        source: "twitch",
      })
    }

    if (!room.promoMigrated || room.promoEnabled) {
      await prisma.coopStreamRoom.update({
        where: { id: room.id },
        data: {
          promoMigrated: true,
          promoEnabled: false,
        },
      })
    }
  } catch (error) {
    // Les tests mémoire et une base sans colonnes promo ne doivent pas bloquer le live.
    console.error("migrateLegacyRoomPromo failed:", error)
  }
}

/** Conserve lien et CTA d’affichage sans relancer le cycle autonome. */
export async function savePromoDisplay(
  roomKey: string,
  input: { link?: unknown; cta?: unknown },
): Promise<void> {
  const key = roomKey.trim()
  if (!key) return
  const link = typeof input.link === "string" ? input.link.trim() : ""
  const cta = typeof input.cta === "string" ? input.cta.trim() : ""
  await prisma.coopStreamRoom.update({
    where: { key },
    data: {
      promoLink: link || null,
      promoCta: cta || null,
    },
  })
}
