import {
  PROMO_DEFAULT_DURATION_MS,
  PROMO_DEFAULT_INTERVAL_MS,
  parsePromoMessages,
} from "@/lib/overlay/promo"
import type { RegieTemplate } from "@/lib/regie/types"

export type PromoCarouselItem = {
  id: string
  message: string
  durationMs: number
  intervalMs: number
}

/** Messages Promotion de Live > Messages, dans l’ordre d’apparition, hors notifications. */
export function promoCarouselItems(
  templates: Array<Pick<RegieTemplate, "templateId" | "kind" | "message" | "durationMs" | "intervalMs" | "enabled" | "offsetMs">>,
): PromoCarouselItem[] {
  return templates
    .filter((item) => item.kind === "promo" && item.enabled !== false)
    .slice()
    .sort((a, b) => a.offsetMs - b.offsetMs || a.templateId.localeCompare(b.templateId))
    .flatMap((template) =>
      parsePromoMessages(template.message).map((message, index) => ({
        id: `${template.templateId}:${index}`,
        message,
        durationMs: template.durationMs || PROMO_DEFAULT_DURATION_MS,
        intervalMs: template.intervalMs && template.intervalMs > 0
          ? template.intervalMs
          : PROMO_DEFAULT_INTERVAL_MS,
      })),
    )
}
