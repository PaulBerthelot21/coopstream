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
    connected: false,
    lastPingAt: null,
    serverTime: Date.now(),
    overlays: [],
    wheel: null,
  })),
}))

import {
  ackToast,
  applyStreamOffline,
  applyStreamOnline,
  getPendingToast,
  getRegieSnapshot,
  scheduleEvent,
  startSimulation,
  tickRoom,
} from "@/lib/regie/engine"
import { fetchHelixLiveForRoom } from "@/lib/regie/helix"
import {
  getEvent,
  getLiveSession,
  listLiveSessions,
  listSessionEvents,
  resetMemoryRegieStore,
  setRegieFailAfterDedupe,
} from "@/lib/regie/store"

describe("régie live durcissement", () => {
  beforeEach(() => {
    resetMemoryRegieStore()
  })
  afterEach(() => {
    resetMemoryRegieStore()
  })

  it("un online tardif ne réouvre pas un live terminé", async () => {
    const t0 = 1_810_000_000_000
    const first = await applyStreamOnline(
      "room-a",
      {
        twitchStreamId: "s-end",
        startedAt: t0,
        messageId: "on-1",
        eventAt: t0,
      },
      t0,
    )
    await applyStreamOffline("room-a", t0 + 5_000, {
      messageId: "off-1",
      eventAt: t0 + 5_000,
    })
    expect(await getLiveSession("room-a")).toBeNull()

    await applyStreamOnline(
      "room-a",
      {
        twitchStreamId: "s-end",
        startedAt: t0,
        messageId: "on-late",
        eventAt: t0 + 1_000,
      },
      t0 + 6_000,
    )
    expect(await getLiveSession("room-a")).toBeNull()
    expect(await listLiveSessions("room-a")).toHaveLength(0)

    await applyStreamOnline(
      "room-a",
      {
        twitchStreamId: "s-end",
        startedAt: t0,
        messageId: "on-replay",
        eventAt: t0 + 5_500,
      },
      t0 + 6_100,
    )
    const live = await getLiveSession("room-a")
    expect(live).toBeNull()
    expect(first.id).toBeTruthy()
  })

  it("un événement hors ordre plus ancien est ignoré (watermark)", async () => {
    const t0 = 1_810_000_100_000
    await applyStreamOnline(
      "room-a",
      {
        twitchStreamId: "s-w",
        startedAt: t0,
        messageId: "on-w",
        eventAt: t0 + 2_000,
      },
      t0 + 2_000,
    )
    await applyStreamOffline("room-a", t0 + 3_000, {
      messageId: "off-old",
      eventAt: t0 + 500,
    })
    expect((await getLiveSession("room-a"))?.status).toBe("live")
  })

  it("le timer n’ACK pas un toast sans overlay", async () => {
    const t0 = 1_810_000_200_000
    await startSimulation("room-a", {}, t0)
    await scheduleEvent(
      "room-a",
      { templateId: "hold", offsetMs: 0, title: "Hold", durationMs: 3_000 },
      t0,
    )
    const toast = await getPendingToast("room-a", t0)
    expect(toast?.title).toBe("Hold")
    await tickRoom("room-a", t0 + 10_000, { reconcile: false })
    const again = await getPendingToast("room-a", t0 + 10_000)
    expect(again?.id).toBe(toast?.id)
    const event = await getEvent(toast!.id)
    expect(event?.status).toBe("playing")
    expect(event?.displayedAt).toBeNull()
    expect(event?.ackedAt).toBeNull()
  })

  it("refuse un ACK sur un toast encore en file", async () => {
    const t0 = 1_810_000_300_000
    await startSimulation("room-a", {}, t0)
    await scheduleEvent(
      "room-a",
      { templateId: "a", offsetMs: 0, title: "A", durationMs: 4_000 },
      t0,
    )
    await scheduleEvent(
      "room-a",
      { templateId: "b", offsetMs: 0, title: "B", durationMs: 4_000 },
      t0,
    )
    const playing = await getPendingToast("room-a", t0)
    const snap = await getRegieSnapshot("room-a", t0)
    const queued = snap.events.find((event) => event.status === "queued")
    expect(playing?.title).toBe("A")
    expect(queued?.title).toBe("B")
    const refused = await ackToast("room-a", queued!.id, t0 + 10)
    expect(refused.ok).toBe(false)
    expect((await getEvent(queued!.id))?.status).toBe("queued")
  })

  it("événement à +35 min : pas de fire anticipé", async () => {
    const t0 = 1_810_000_400_000
    await startSimulation("room-a", {}, t0)
    await scheduleEvent(
      "room-a",
      {
        templateId: "plus35",
        offsetMs: 35 * 60_000,
        title: "Plus tard",
        durationMs: 4_000,
      },
      t0,
    )
    expect(await getPendingToast("room-a", t0 + 10_000)).toBeNull()
    const later = await getPendingToast("room-a", t0 + 35 * 60_000)
    expect(later?.title).toBe("Plus tard")
  })

  it("deux rooms restent indépendantes sous transitions concurrentes", async () => {
    const t0 = 1_810_000_500_000
    await Promise.all([
      applyStreamOnline(
        "room-a",
        { twitchStreamId: "sa", startedAt: t0, messageId: "a1", eventAt: t0 },
        t0,
      ),
      applyStreamOnline(
        "room-b",
        { twitchStreamId: "sb", startedAt: t0, messageId: "b1", eventAt: t0 },
        t0,
      ),
      applyStreamOffline("room-a", t0 + 1, {
        messageId: "a-off-stale",
        eventAt: t0 - 50,
      }),
    ])
    expect(await listLiveSessions("room-a")).toHaveLength(1)
    expect(await listLiveSessions("room-b")).toHaveLength(1)
  })

  it("absence d’overlay : la file est conservée après reconnexion", async () => {
    const t0 = 1_810_000_600_000
    await startSimulation("room-a", {}, t0)
    await scheduleEvent(
      "room-a",
      { templateId: "one", offsetMs: 0, title: "Un", durationMs: 4_000 },
      t0,
    )
    await scheduleEvent(
      "room-a",
      { templateId: "two", offsetMs: 0, title: "Deux", durationMs: 4_000 },
      t0,
    )
    const first = await getPendingToast("room-a", t0)
    await tickRoom("room-a", t0 + 30_000, { reconcile: false })
    const resumed = await getPendingToast("room-a", t0 + 30_000)
    expect(resumed?.id).toBe(first?.id)
    const events = await listSessionEvents(first!.sessionId)
    expect(events.filter((event) => event.status === "queued")).toHaveLength(1)
  })

  it("échec après déduplication : le retry réussit sans doublon", async () => {
    const t0 = 1_810_000_700_000
    setRegieFailAfterDedupe(true)
    await expect(
      applyStreamOnline(
        "room-a",
        {
          twitchStreamId: "s-retry",
          startedAt: t0,
          messageId: "on-retry",
          eventAt: t0,
        },
        t0,
      ),
    ).rejects.toThrow(/échec injecté/)
    expect(await getLiveSession("room-a")).toBeNull()

    const session = await applyStreamOnline(
      "room-a",
      {
        twitchStreamId: "s-retry",
        startedAt: t0,
        messageId: "on-retry",
        eventAt: t0,
      },
      t0,
    )
    expect(session.status).toBe("live")
    expect(await listLiveSessions("room-a")).toHaveLength(1)

    await applyStreamOnline(
      "room-a",
      {
        twitchStreamId: "s-retry",
        startedAt: t0,
        messageId: "on-retry",
        eventAt: t0,
      },
      t0 + 10,
    )
    expect(await listLiveSessions("room-a")).toHaveLength(1)
  })

  it("un stream.online ancien ne clôture pas une simulation", async () => {
    const t0 = 1_810_000_800_000
    await applyStreamOnline(
      "room-a",
      {
        twitchStreamId: "s-old",
        startedAt: t0,
        messageId: "on-old",
        eventAt: t0,
      },
      t0,
    )
    await applyStreamOffline("room-a", t0 + 2_000, {
      messageId: "off-old",
      eventAt: t0 + 2_000,
    })
    const simulation = await startSimulation("room-a", { category: "Sim" }, t0 + 3_000)
    await applyStreamOnline(
      "room-a",
      {
        twitchStreamId: "s-old",
        startedAt: t0,
        messageId: "on-old-replay",
        eventAt: t0 + 3_500,
      },
      t0 + 3_500,
    )
    const live = await getLiveSession("room-a")
    expect(live?.id).toBe(simulation.id)
    expect(live?.source).toBe("simulation")
    expect(live?.status).toBe("live")
  })

  it("le poll régie interroge Helix hors verrou", async () => {
    vi.mocked(fetchHelixLiveForRoom).mockClear()
    const t0 = 1_810_000_900_000
    await startSimulation("room-a", {}, t0)
    await getPendingToast("room-a", t0)
    expect(fetchHelixLiveForRoom).not.toHaveBeenCalled()
  })
})
