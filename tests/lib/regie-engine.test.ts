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
  cancelEvent,
  getPendingToast,
  getRegieSnapshot,
  scheduleEvent,
  startSimulation,
  stopSimulation,
  tickRoom,
  triggerEventNow,
} from "@/lib/regie/engine"
import { resetMemoryRegieStore } from "@/lib/regie/store"
import { fetchHelixLiveForRoom } from "@/lib/regie/helix"

describe("régie live engine", () => {
  beforeEach(() => {
    resetMemoryRegieStore()
    vi.mocked(fetchHelixLiveForRoom).mockResolvedValue({
      ok: false,
      reason: "test",
    })
  })

  afterEach(() => {
    resetMemoryRegieStore()
  })

  it("session simulée : programme, fire, ack, pas de toast périmé", async () => {
    const t0 = 1_700_000_000_000
    await startSimulation("room-a", { category: "Just Chatting" }, t0)
    await scheduleEvent(
      "room-a",
      {
        templateId: "intro",
        offsetMs: 5_000,
        toastType: "hype",
        title: "Go",
        message: "C'est parti",
        durationMs: 4_000,
      },
      t0,
    )

    expect(await getPendingToast("room-a", t0 + 1_000)).toBeNull()

    const pending = await getPendingToast("room-a", t0 + 5_000)
    expect(pending?.id).toBeTruthy()
    expect(pending?.title).toBe("Go")
    expect(pending?.toastType).toBe("hype")

    const early = await ackToast("room-a", pending!.id, t0 + 5_200)
    expect(early.ok).toBe(false)
    expect((await getPendingToast("room-a", t0 + 5_400))?.id).toBe(pending?.id)

    const ack = await ackToast("room-a", pending!.id, t0 + 9_000)
    expect(ack.ok).toBe(true)
    expect(await getPendingToast("room-a", t0 + 9_100)).toBeNull()

    await scheduleEvent(
      "room-a",
      {
        templateId: "late",
        offsetMs: 10_000,
        title: "Trop tard",
        durationMs: 3_000,
      },
      t0,
    )
    await tickRoom("room-a", t0 + 20_000, { reconcile: false })
    expect(await getPendingToast("room-a", t0 + 20_000)).toBeNull()
    const snap = await getRegieSnapshot("room-a", t0 + 20_000)
    expect(snap.events.find((e) => e.templateId === "late")?.status).toBe("stale")
  })

  it("redémarrage : l'état mémoire process-équivalent survit et ne double pas", async () => {
    const t0 = 1_700_000_100_000
    await startSimulation("room-a", { category: "Sim" }, t0)
    await scheduleEvent(
      "room-a",
      {
        templateId: "cue",
        offsetMs: 0,
        title: "Now",
        durationMs: 6_000,
      },
      t0,
    )
    const first = await getPendingToast("room-a", t0)
    expect(first?.title).toBe("Now")

    vi.resetModules()
    const engine = await import("@/lib/regie/engine")
    const again = await engine.getPendingToast("room-a", t0 + 500)
    expect(again?.id).toBe(first?.id)

    await engine.ackToast("room-a", first!.id, t0 + 6_000)
    await engine.tickRoom("room-a", t0 + 6_100, { reconcile: false })
    expect(await engine.getPendingToast("room-a", t0 + 6_200)).toBeNull()
  })

  it("doublons EventSub / tick : un seul fire", async () => {
    const t0 = 1_700_000_200_000
    await applyStreamOnline(
      "room-a",
      { twitchStreamId: "stream-1", startedAt: t0, category: "CS2" },
      t0,
    )
    await applyStreamOnline(
      "room-a",
      { twitchStreamId: "stream-1", startedAt: t0, category: "CS2" },
      t0 + 100,
    )
    await scheduleEvent(
      "room-a",
      { templateId: "dup", offsetMs: 1_000, title: "Once", durationMs: 5_000 },
      t0,
    )

    await tickRoom("room-a", t0 + 1_000, { reconcile: false })
    await tickRoom("room-a", t0 + 1_100, { reconcile: false })
    const snap = await getRegieSnapshot("room-a", t0 + 1_200)
    const fired = snap.events.filter((e) => e.templateId === "dup")
    expect(fired).toHaveLength(1)
    expect(fired[0]?.status).toBe("playing")

    await applyStreamOffline("room-a", t0 + 1_300)
    await applyStreamOnline(
      "room-a",
      { twitchStreamId: "stream-1", startedAt: t0, category: "CS2" },
      t0 + 1_400,
    )
    const afterReconnect = await getRegieSnapshot("room-a", t0 + 1_500)
    expect(
      afterReconnect.events.filter((e) => e.templateId === "dup" && e.status === "fired"),
    ).toHaveLength(0)
    expect(
      afterReconnect.events.find((e) => e.templateId === "dup")?.status,
    ).toBe("stale")
  })

  it("deux rooms : isolation", async () => {
    const t0 = 1_700_000_300_000
    await startSimulation("room-a", { category: "A" }, t0)
    await startSimulation("room-b", { category: "B" }, t0)
    await scheduleEvent(
      "room-a",
      { templateId: "only-a", offsetMs: 0, title: "A", durationMs: 5_000 },
      t0,
    )
    await scheduleEvent(
      "room-b",
      { templateId: "only-b", offsetMs: 0, title: "B", durationMs: 5_000 },
      t0,
    )

    const toastA = await getPendingToast("room-a", t0)
    const toastB = await getPendingToast("room-b", t0)
    expect(toastA?.title).toBe("A")
    expect(toastB?.title).toBe("B")
    expect(toastA?.id).not.toBe(toastB?.id)

    const snapA = await getRegieSnapshot("room-a", t0)
    const snapB = await getRegieSnapshot("room-b", t0)
    expect(snapA.session?.category).toBe("A")
    expect(snapB.session?.category).toBe("B")
    expect(snapA.templates.map((t) => t.templateId)).toEqual(["only-a"])
    expect(snapB.templates.map((t) => t.templateId)).toEqual(["only-b"])
  })

  it("trigger now et cancel", async () => {
    const t0 = 1_700_000_400_000
    await startSimulation("room-a", {}, t0)
    await scheduleEvent(
      "room-a",
      { templateId: "manual", offsetMs: 60_000, title: "Manuel", durationMs: 5_000 },
      t0,
    )
    const fired = await triggerEventNow("room-a", "manual", t0 + 10)
    expect(["queued", "playing"]).toContain(fired.status)
    await cancelEvent("room-a", "manual")
    const snap = await getRegieSnapshot("room-a", t0 + 20)
    expect(snap.templates).toHaveLength(0)
  })

  it("Helix reconnect restaure ON sans recréer la session", async () => {
    const t0 = 1_700_000_500_000
    await applyStreamOnline(
      "room-a",
      { twitchStreamId: "helix-1", startedAt: t0 },
      t0,
    )
    const first = await getRegieSnapshot("room-a", t0)
    vi.mocked(fetchHelixLiveForRoom).mockResolvedValue({
      ok: true,
      live: {
        twitchStreamId: "helix-1",
        startedAt: t0,
        category: "Just Chatting",
        title: "Live",
        userId: "42",
      },
    })
    await applyStreamOffline("room-a", t0 + 1_000)
    const { reconcileWithHelix } = await import("@/lib/regie/engine")
    await reconcileWithHelix("room-a", t0 + 2_000, { force: true })
    const snap = await getRegieSnapshot("room-a", t0 + 2_000)
    expect(snap.twitchLive).toBe(true)
    expect(snap.session?.id).toBe(first.session?.id)
    expect(snap.session?.category).toBe("Just Chatting")
  })

  it("stop simulation", async () => {
    const t0 = Date.now()
    await startSimulation("room-a", {}, t0)
    await stopSimulation("room-a", t0 + 10)
    const snap = await getRegieSnapshot("room-a", t0 + 20)
    expect(snap.twitchLive).toBe(false)
  })
})
