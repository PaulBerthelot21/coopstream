import { describe, expect, it } from "vitest"

import {
  baseTemplateId,
  listTemplateOccurrences,
  messageForOccurrence,
} from "@/lib/regie/occurrences"
import { normalizeTemplate } from "@/lib/regie/types"

describe("occurrences programmation", () => {
  it("garde un événement ponctuel identifiable", () => {
    const template = normalizeTemplate({
      templateId: "toast-35",
      source: "twitch",
      offsetMs: 35 * 60_000,
      toastType: "info",
      title: "Pause",
      message: "On revient",
      durationMs: 6_000,
    })
    expect(listTemplateOccurrences(template)).toEqual([
      {
        eventKey: "toast-35",
        occurrence: 0,
        offsetMs: 35 * 60_000,
        message: "On revient",
      },
    ])
  })

  it("alterne les messages d’une récurrence", () => {
    const template = normalizeTemplate({
      templateId: "promo-30",
      source: "twitch",
      offsetMs: 30 * 60_000,
      toastType: "custom",
      title: "Promo",
      message: "Abonne-toi\nRediffs YouTube",
      durationMs: 8_000,
      kind: "promo",
      intervalMs: 30 * 60_000,
    })
    const occurrences = listTemplateOccurrences(template)
    expect(occurrences[0]?.eventKey).toBe("promo-30#0")
    expect(occurrences[1]?.offsetMs).toBe(60 * 60_000)
    expect(messageForOccurrence(template, 0)).toBe("Abonne-toi")
    expect(messageForOccurrence(template, 1)).toBe("Rediffs YouTube")
    expect(baseTemplateId("promo-30#1")).toBe("promo-30")
  })
})
