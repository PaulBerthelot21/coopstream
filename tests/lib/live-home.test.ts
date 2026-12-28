import { describe, expect, it } from "vitest"

import {
  buildLiveHomeSummary,
  countActiveEvents,
  isTwitchLive,
  nextProgramEvent,
  obsHealthLabel,
} from "@/lib/live-home"
import type { RegieEvent, RegieTemplate } from "@/lib/regie/types"

function template(partial: Partial<RegieTemplate> & Pick<RegieTemplate, "templateId" | "offsetMs" | "title">): RegieTemplate {
  return {
    source: "twitch",
    toastType: "info",
    message: "",
    durationMs: 6000,
    kind: "toast",
    enabled: true,
    intervalMs: null,
    ...partial,
  }
}

function event(partial: Partial<RegieEvent> & Pick<RegieEvent, "templateId" | "dueAt" | "title" | "status">): RegieEvent {
  return {
    id: partial.templateId,
    sessionId: "s1",
    offsetMs: 0,
    toastType: "info",
    message: "",
    durationMs: 6000,
    kind: "toast",
    firedAt: null,
    queuedAt: null,
    playingAt: null,
    displayedAt: null,
    ackedAt: null,
    ...partial,
  }
}

describe("live home status", () => {
  it("ne compte le direct que pour une session Twitch réelle", () => {
    expect(isTwitchLive(true, { source: "twitch", startedAt: 1 })).toBe(true)
    expect(isTwitchLive(true, { source: "simulation", startedAt: 1 })).toBe(false)
    expect(isTwitchLive(false, { source: "twitch", startedAt: 1 })).toBe(false)
  })

  it("n’affiche la santé OBS que lorsqu’elle est connue", () => {
    expect(obsHealthLabel(null)).toBeNull()
    expect(obsHealthLabel({ connected: false, lastPingAt: null })).toBeNull()
    expect(obsHealthLabel({ connected: false, lastPingAt: 10 })).toBe("OBS hors ligne")
    expect(obsHealthLabel({ connected: true, lastPingAt: 10 })).toBe("OBS connecté")
  })
})

describe("live home summary", () => {
  it("compte uniquement les événements actifs", () => {
    expect(
      countActiveEvents([
        template({ templateId: "a", offsetMs: 1, title: "A" }),
        template({ templateId: "b", offsetMs: 2, title: "B", enabled: false }),
      ]),
    ).toBe(1)
  })

  it("prend le prochain événement préparé hors antenne", () => {
    const next = nextProgramEvent({
      program: [
        template({ templateId: "late", offsetMs: 90_000, title: "Plus tard" }),
        template({ templateId: "soon", offsetMs: 35_000, title: "Bientôt" }),
        template({ templateId: "off", offsetMs: 10_000, title: "Coupé", enabled: false }),
      ],
      events: [],
      session: null,
      live: false,
    })
    expect(next).toEqual({ title: "Bientôt", when: "00:00:35", kind: "toast" })
  })

  it("suit l’occurrence réelle pendant le live", () => {
    const next = nextProgramEvent({
      program: [template({ templateId: "toast-1", offsetMs: 10_000, title: "Intro" })],
      events: [
        event({
          templateId: "toast-1",
          dueAt: 50_000,
          title: "Intro",
          status: "scheduled",
        }),
      ],
      session: { source: "twitch", startedAt: 10_000 },
      live: true,
    })
    expect(next).toEqual({ title: "Intro", when: "00:00:40", kind: "toast" })
  })

  it("n’invente aucun résumé lorsque rien n’est prévu", () => {
    expect(
      buildLiveHomeSummary({
        program: [],
        events: [],
        session: null,
        live: false,
        gage: null,
      }),
    ).toBeNull()
  })

  it("garde le gage en cours même sans programme", () => {
    expect(
      buildLiveHomeSummary({
        program: [],
        events: [],
        session: null,
        live: false,
        gage: "Chanter le générique",
      }),
    ).toEqual({ nextEvent: null, activeCount: 0, gage: "Chanter le générique" })
  })
})
