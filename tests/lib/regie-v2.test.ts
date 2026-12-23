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
    ok: true,
    sessionId: "ws-1",
    streamOnline: true,
    streamOffline: true,
    channelUpdate: true,
  })),
}))

vi.mock("@/lib/overlay/heartbeat-server", () => ({
  getHeartbeatStatus: vi.fn(async () => ({
    connected: true,
    lastPingAt: Date.now(),
    serverTime: Date.now(),
    overlays: [],
    wheel: null,
  })),
}))

import {
  ackToast,
  addManualMarker,
  applyStreamOffline,
  applyStreamOnline,
  getPendingToast,
  getRegieSnapshot,
  scheduleEvent,
  startSimulation,
  tickRoom,
} from "@/lib/regie/engine"
import { exportLiveJournal } from "@/lib/regie/journal"
import { getLiveSession, listLiveSessions, resetMemoryRegieStore } from "@/lib/regie/store"

describe("régie live v2", () => {
  beforeEach(() => {
    resetMemoryRegieStore()
  })
  afterEach(() => {
    resetMemoryRegieStore()
  })

  it("une seule session live même si plusieurs online arrivent ensemble", async () => {
    const t0 = 1_800_000_000_000
    const results = await Promise.all([
      applyStreamOnline(
        "room-a",
        {
          twitchStreamId: "s1",
          startedAt: t0,
          messageId: "m-online-1",
          eventAt: t0,
        },
        t0,
      ),
      applyStreamOnline(
        "room-a",
        {
          twitchStreamId: "s1",
          startedAt: t0,
          messageId: "m-online-2",
          eventAt: t0 + 10,
        },
        t0 + 10,
      ),
    ])
    expect(results[0]?.id).toBe(results[1]?.id)
    expect(await listLiveSessions("room-a")).toHaveLength(1)
  })

  it("déduplique un message Twitch et ignore un offline périmé", async () => {
    const t0 = 1_800_000_100_000
    await applyStreamOnline(
      "room-a",
      {
        twitchStreamId: "s-new",
        startedAt: t0 + 5_000,
        messageId: "online-new",
        eventAt: t0 + 5_000,
      },
      t0 + 5_000,
    )
    await applyStreamOnline(
      "room-a",
      {
        twitchStreamId: "s-new",
        startedAt: t0 + 5_000,
        messageId: "online-new",
        eventAt: t0 + 5_000,
      },
      t0 + 5_100,
    )
    await applyStreamOffline("room-a", t0 + 5_200, {
      messageId: "offline-old",
      eventAt: t0 + 1_000,
    })
    const live = await getLiveSession("room-a")
    expect(live?.twitchStreamId).toBe("s-new")
    expect(live?.status).toBe("live")
  })

  it("file FIFO : le second toast attend la fin du premier", async () => {
    const t0 = 1_800_000_200_000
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
    expect(first?.title).toBe("Un")
    const stillFirst = await getPendingToast("room-a", t0 + 1_000)
    expect(stillFirst?.id).toBe(first?.id)
    expect(stillFirst?.title).toBe("Un")
    await tickRoom("room-a", t0 + 4_000, { reconcile: false })
    const stillWaitingAck = await getPendingToast("room-a", t0 + 4_000)
    expect(stillWaitingAck?.title).toBe("Un")
    const ackFirst = await ackToast("room-a", first!.id, t0 + 4_100)
    expect(ackFirst.ok).toBe(true)
    await tickRoom("room-a", t0 + 8_100, { reconcile: false })
    const second = await getPendingToast("room-a", t0 + 8_100)
    expect(second?.title).toBe("Deux")
    const ack = await ackToast("room-a", second!.id, t0 + 8_200)
    expect(ack.ok).toBe(true)
  })

  it("simulation et live Twitch restent séparés", async () => {
    const t0 = 1_800_000_300_000
    await startSimulation("room-a", { category: "Sim" }, t0)
    await scheduleEvent(
      "room-a",
      { templateId: "sim-only", offsetMs: 0, title: "SimToast", durationMs: 4_000 },
      t0,
    )
    expect((await getPendingToast("room-a", t0))?.title).toBe("SimToast")

    await applyStreamOnline(
      "room-b",
      { twitchStreamId: "live-b", startedAt: t0, category: "CS2" },
      t0,
    )
    await scheduleEvent(
      "room-b",
      { templateId: "live-only", offsetMs: 0, title: "LiveToast", durationMs: 4_000 },
      t0,
    )
    expect((await getPendingToast("room-b", t0))?.title).toBe("LiveToast")
    const snapA = await getRegieSnapshot("room-a", t0)
    expect(snapA.templates.map((item) => item.templateId)).toEqual(["sim-only"])
    const snapB = await getRegieSnapshot("room-b", t0)
    expect(snapB.templates.map((item) => item.templateId)).toEqual(["live-only"])
  })

  it("journal : start, marqueur, export JSON sans secrets", async () => {
    const t0 = 1_800_000_400_000
    await startSimulation("room-a", { category: "Just Chatting" }, t0)
    await addManualMarker("room-a", { text: "Highlight", id: "mk-1" }, t0 + 12_000)
    const journal = await exportLiveJournal("room-a")
    expect(journal.kind).toBe("coopstream.live-journal")
    expect(journal.version).toBe(1)
    expect(journal.timezone).toBe("Europe/Paris")
    expect(journal.events.some((event) => event.type === "start")).toBe(true)
    const marker = journal.events.find((event) => event.id === "mk-1")
    expect(marker?.offsetMs).toBe(12_000)
    expect(JSON.stringify(journal)).not.toMatch(/token|secret|Bearer/i)
  })
})
