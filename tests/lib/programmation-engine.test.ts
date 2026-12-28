import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/prisma", () => ({
  prisma: {
    coopStreamRoom: { findUnique: vi.fn(), findFirst: vi.fn() },
    account: { findFirst: vi.fn() },
  },
}))

vi.mock("@/lib/regie/helix", () => ({
  fetchHelixLiveForRoom: vi.fn(async () => ({ ok: false, reason: "test" })),
  fetchHelixEventSubSubscriptions: vi.fn(async () => ({
    ok: false,
    reason: "test",
  })),
}))

vi.mock("@/lib/overlay/heartbeat-server", () => ({
  getHeartbeatStatus: vi.fn(async () => ({
    connected: true,
    lastPingAt: Date.now(),
    serverTime: Date.now(),
    overlays: [{ overlay: "/overlay-regie-toast", lastPingAt: Date.now() }],
    wheel: null,
  })),
}))

import {
  ackToast,
  applyStreamOffline,
  applyStreamOnline,
  getPendingOverlayCue,
  getPendingToast,
  getRegieSnapshot,
  previewTemplateNow,
  scheduleEvent,
  setTemplateEnabled,
  startSimulation,
  tickRoom,
} from "@/lib/regie/engine"
import { resetMemoryRegieStore } from "@/lib/regie/store"

describe("programmation live", () => {
  beforeEach(() => {
    resetMemoryRegieStore()
  })

  afterEach(() => {
    resetMemoryRegieStore()
  })

  it("toast ponctuel à +35 min", async () => {
    const t0 = 1_700_100_000_000
    await applyStreamOnline(
      "room-a",
      { twitchStreamId: "s1", startedAt: t0, category: "Just Chatting" },
      t0,
    )
    await scheduleEvent(
      "room-a",
      {
        templateId: "plus-35",
        offsetMs: 35 * 60_000,
        title: "Milieu",
        message: "On continue",
        durationMs: 6_000,
        source: "twitch",
      },
      t0,
    )

    expect(await getPendingToast("room-a", t0 + 34 * 60_000)).toBeNull()
    const pending = await getPendingToast("room-a", t0 + 35 * 60_000)
    expect(pending?.title).toBe("Milieu")
    expect(pending?.templateId).toBe("plus-35")
    await ackToast("room-a", pending!.id, t0 + 35 * 60_000 + 200)
    await tickRoom("room-a", t0 + 35 * 60_000 + 6_500, { reconcile: false })
    const snap = await getRegieSnapshot("room-a", t0 + 35 * 60_000 + 6_600)
    expect(snap.events.find((event) => event.templateId === "plus-35")?.status).toBe(
      "acked",
    )
  })

  it("récurrence toutes les 30 min sans rattrapage", async () => {
    const t0 = 1_700_200_000_000
    await applyStreamOnline(
      "room-a",
      { twitchStreamId: "s-rec", startedAt: t0 },
      t0,
    )
    await scheduleEvent(
      "room-a",
      {
        templateId: "every-30",
        offsetMs: 30 * 60_000,
        intervalMs: 30 * 60_000,
        title: "Relance",
        message: "A\nB",
        durationMs: 6_000,
        source: "twitch",
      },
      t0,
    )

    const first = await getPendingToast("room-a", t0 + 30 * 60_000)
    expect(first?.templateId).toBe("every-30#0")
    expect(first?.message).toBe("A")
    await ackToast("room-a", first!.id, t0 + 30 * 60_000 + 100)
    await tickRoom("room-a", t0 + 30 * 60_000 + 6_500, { reconcile: false })

    await tickRoom("room-a", t0 + 61 * 60_000, { reconcile: false })
    const missed = await getRegieSnapshot("room-a", t0 + 61 * 60_000)
    expect(missed.events.find((event) => event.templateId === "every-30#1")?.status).toBe(
      "stale",
    )
    expect(await getPendingToast("room-a", t0 + 61 * 60_000)).toBeNull()

    const third = await getPendingToast("room-a", t0 + 90 * 60_000)
    expect(third?.templateId).toBe("every-30#2")
    expect(third?.message).toBe("A")
  })

  it("deux sessions distinctes rejouent le programme sans partager l’occurrence", async () => {
    const t0 = 1_700_300_000_000
    await scheduleEvent(
      "room-a",
      {
        templateId: "open",
        offsetMs: 1_000,
        title: "Go",
        durationMs: 5_000,
        source: "twitch",
      },
      t0,
    )
    await applyStreamOnline(
      "room-a",
      { twitchStreamId: "stream-a", startedAt: t0 },
      t0,
    )
    const first = await getPendingToast("room-a", t0 + 1_000)
    expect(first?.sessionId).toBeTruthy()
    await ackToast("room-a", first!.id, t0 + 1_200)
    await applyStreamOffline("room-a", t0 + 8_000)

    const t1 = t0 + 60_000
    await applyStreamOnline(
      "room-a",
      { twitchStreamId: "stream-b", startedAt: t1 },
      t1,
    )
    const second = await getPendingToast("room-a", t1 + 1_000)
    expect(second?.title).toBe("Go")
    expect(second?.sessionId).not.toBe(first?.sessionId)
    expect(second?.id).not.toBe(first?.id)
  })

  it("redémarrage et reconnexion : pas de doublon", async () => {
    const t0 = 1_700_400_000_000
    await applyStreamOnline(
      "room-a",
      { twitchStreamId: "same", startedAt: t0 },
      t0,
    )
    await scheduleEvent(
      "room-a",
      {
        templateId: "cue",
        offsetMs: 2_000,
        title: "Cue",
        durationMs: 5_000,
        source: "twitch",
      },
      t0,
    )
    const first = await getPendingToast("room-a", t0 + 2_000)
    expect(first?.id).toBeTruthy()

    vi.resetModules()
    const engine = await import("@/lib/regie/engine")
    const again = await engine.getPendingToast("room-a", t0 + 2_200)
    expect(again?.id).toBe(first?.id)

    await applyStreamOnline(
      "room-a",
      { twitchStreamId: "same", startedAt: t0 },
      t0 + 2_400,
    )
    const snap = await getRegieSnapshot("room-a", t0 + 2_500)
    expect(snap.events.filter((event) => event.templateId === "cue")).toHaveLength(1)
  })

  it("pas d’envoi hors live, événement désactivé ignoré", async () => {
    const t0 = 1_700_500_000_000
    await scheduleEvent(
      "room-a",
      {
        templateId: "off",
        offsetMs: 5_000,
        title: "Nope",
        durationMs: 5_000,
        source: "twitch",
      },
      t0,
    )
    expect(await getPendingToast("room-a", t0 + 10)).toBeNull()

    await applyStreamOnline(
      "room-a",
      { twitchStreamId: "live-off", startedAt: t0 },
      t0,
    )
    await setTemplateEnabled("room-a", "off", false, "twitch", t0 + 10)
    await tickRoom("room-a", t0 + 5_000, { reconcile: false })
    expect(await getPendingToast("room-a", t0 + 5_000)).toBeNull()
  })

  it("teste un message hors live sans toucher à la programmation", async () => {
    const t0 = 1_700_700_000_000
    await scheduleEvent(
      "room-a",
      {
        templateId: "hello",
        offsetMs: 10 * 60_000,
        title: "Hello",
        message: "Détail",
        durationMs: 5_000,
        source: "twitch",
        enabled: false,
      },
      t0,
    )
    await scheduleEvent(
      "room-a",
      {
        templateId: "promo-1",
        offsetMs: 0,
        kind: "promo",
        title: "Promo",
        message: "abonne-toi\nrediffs",
        durationMs: 8_000,
        intervalMs: 30_000,
        source: "twitch",
      },
      t0,
    )

    const toastCue = await previewTemplateNow("room-a", "hello", t0 + 10)
    expect(toastCue.title).toBe("Hello")
    expect(toastCue.message).toBe("Détail")
    expect(toastCue.durationMs).toBe(5_000)
    expect(toastCue.kind).toBe("toast")
    expect(await getPendingOverlayCue("room-a", "toast", t0 + 20)).toMatchObject({
      id: toastCue.id,
      title: "Hello",
      remainingMs: 5_000,
    })
    expect(await getPendingOverlayCue("room-a", "promo", t0 + 20)).toBeNull()
    expect(await getPendingToast("room-a", t0 + 20)).toBeNull()

    await ackToast("room-a", toastCue.id, t0 + 40)
    const afterAck = await getPendingOverlayCue("room-a", "toast", t0 + 1_040)
    expect(afterAck?.remainingMs).toBe(4_000)

    const promoCue = await previewTemplateNow("room-a", "promo-1", t0 + 50)
    expect(promoCue.kind).toBe("promo")
    expect(promoCue.message).toBe("abonne-toi")
    expect(promoCue.durationMs).toBe(8_000)
    expect(await getPendingOverlayCue("room-a", "promo", t0 + 60)).toMatchObject({
      id: promoCue.id,
      message: "abonne-toi",
    })

    const snap = await getRegieSnapshot("room-a", t0 + 70)
    expect(snap.session).toBeNull()
    expect(snap.program.find((item) => item.templateId === "hello")).toMatchObject({
      enabled: false,
      offsetMs: 10 * 60_000,
    })
    expect(snap.program.find((item) => item.templateId === "promo-1")).toMatchObject({
      enabled: true,
      intervalMs: 30_000,
    })
    expect(snap.events).toHaveLength(0)
  })

  it("teste un message en live sans consommer la prochaine occurrence", async () => {
    const t0 = 1_700_800_000_000
    await applyStreamOnline(
      "room-a",
      { twitchStreamId: "live-preview", startedAt: t0 },
      t0,
    )
    await scheduleEvent(
      "room-a",
      {
        templateId: "later",
        offsetMs: 60_000,
        title: "Plus tard",
        message: "Suite",
        durationMs: 5_000,
        source: "twitch",
      },
      t0,
    )
    const before = await getRegieSnapshot("room-a", t0 + 10)
    const scheduled = before.events.find((event) => event.templateId === "later")
    expect(scheduled?.status).toBe("scheduled")

    const cue = await previewTemplateNow("room-a", "later", t0 + 20)
    expect(cue.title).toBe("Plus tard")
    expect(await getPendingOverlayCue("room-a", "toast", t0 + 30)).toMatchObject({
      id: cue.id,
      title: "Plus tard",
    })

    const after = await getRegieSnapshot("room-a", t0 + 40)
    expect(after.events.find((event) => event.templateId === "later")).toMatchObject({
      status: "scheduled",
      dueAt: scheduled?.dueAt,
    })
    expect(after.program[0]?.enabled).toBe(true)
  })

  it("la simulation ne sort pas sur l’overlay de production", async () => {
    const t0 = 1_700_600_000_000
    await startSimulation("room-a", {}, t0)
    await scheduleEvent(
      "room-a",
      {
        templateId: "sim-toast",
        offsetMs: 0,
        title: "Sim",
        durationMs: 5_000,
      },
      t0,
    )
    expect(await getPendingToast("room-a", t0)).toBeTruthy()
    expect(await getPendingOverlayCue("room-a", "toast", t0)).toBeNull()
  })
})
