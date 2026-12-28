import { parsePromoMessages } from "@/lib/overlay/promo"
import { REGIE_MAX_OFFSET_MS, type RegieTemplate } from "@/lib/regie/types"

export const REGIE_OCCURRENCE_MARK = "#"

export function baseTemplateId(eventTemplateId: string): string {
  const mark = eventTemplateId.lastIndexOf(REGIE_OCCURRENCE_MARK)
  if (mark <= 0) return eventTemplateId
  const suffix = eventTemplateId.slice(mark + 1)
  if (!/^\d+$/.test(suffix)) return eventTemplateId
  return eventTemplateId.slice(0, mark)
}

export function occurrenceEventKey(
  templateId: string,
  occurrence: number,
  recurring: boolean,
): string {
  return recurring ? `${templateId}${REGIE_OCCURRENCE_MARK}${occurrence}` : templateId
}

export function templateMessages(template: Pick<RegieTemplate, "message">): string[] {
  const parsed = parsePromoMessages(template.message)
  return parsed.length ? parsed : template.message.trim() ? [template.message.trim()] : []
}

export function messageForOccurrence(
  template: Pick<RegieTemplate, "message">,
  occurrence: number,
): string {
  const messages = templateMessages(template)
  if (!messages.length) return ""
  return messages[occurrence % messages.length] ?? messages[0] ?? ""
}

export type TemplateOccurrence = {
  eventKey: string
  occurrence: number
  offsetMs: number
  message: string
}

export function listTemplateOccurrences(template: RegieTemplate): TemplateOccurrence[] {
  const recurring = Boolean(template.intervalMs && template.intervalMs > 0)
  if (!recurring) {
    return [
      {
        eventKey: occurrenceEventKey(template.templateId, 0, false),
        occurrence: 0,
        offsetMs: template.offsetMs,
        message: messageForOccurrence(template, 0),
      },
    ]
  }

  const intervalMs = template.intervalMs ?? 0
  const out: TemplateOccurrence[] = []
  let occurrence = 0
  for (
    let offsetMs = template.offsetMs;
    offsetMs <= REGIE_MAX_OFFSET_MS;
    offsetMs += intervalMs
  ) {
    out.push({
      eventKey: occurrenceEventKey(template.templateId, occurrence, true),
      occurrence,
      offsetMs,
      message: messageForOccurrence(template, occurrence),
    })
    occurrence += 1
    if (occurrence > 500) break
  }
  return out
}

export function belongsToTemplate(
  eventTemplateId: string,
  templateId: string,
): boolean {
  return eventTemplateId === templateId || baseTemplateId(eventTemplateId) === templateId
}
