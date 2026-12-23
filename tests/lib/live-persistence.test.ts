import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const fake = vi.hoisted(() => {
  return {
    findUnique: vi.fn(),
  }
})

vi.mock("@/lib/prisma", async () => {
  const { createFakeLivePrisma } = await import("../helpers/fake-live-prisma")
  return {
    prisma: {
      coopStreamRoom: { findUnique: fake.findUnique },
      ...createFakeLivePrisma(),
    },
  }
})

import { NextRequest } from "next/server"
import { GET as getHype, POST as postHype } from "@/app/api/overlay/hype/route"
import { GET as getClips, POST as postClips } from "@/app/api/overlay/clips/route"
import {
  GET as getWheel,
  POST as postWheel,
} from "@/app/api/overlay/wheel-spin/route"
import {
  GET as getHeartbeat,
  POST as postHeartbeat,
} from "@/app/api/overlay/heartbeat/route"
import { POST as ingestGsi } from "@/app/api/gsi/ingest/route"
import { GET as getGsi } from "@/app/api/gsi/state/route"
import { resetFakeLiveDb } from "../helpers/fake-live-prisma"

function jsonPost(url: string, body: unknown) {
  return new NextRequest(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  })
}

describe("persistance live Prisma", () => {
  beforeEach(() => {
    fake.findUnique.mockReset()
    fake.findUnique.mockResolvedValue({ userId: "u" })
    resetFakeLiveDb()
    vi.useRealTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("partage l'état entre deux instances indépendantes", async () => {
    const write = await postHype(
      jsonPost("http://localhost/api/overlay/hype", {
        enabled: true,
        coopstreamKey: "room-a",
        at: 1_700_000_000_000,
      }),
    )
    expect(write.status).toBe(200)

    vi.resetModules()
    const instanceB = await import("@/app/api/overlay/hype/route")
    const read = await instanceB.GET(
      new NextRequest("http://localhost/api/overlay/hype?coopstreamKey=room-a"),
    )
    expect(((await read.json()) as { state: { enabled: boolean } }).state.enabled).toBe(
      true,
    )
  })

  it("survit à un redémarrage de process", async () => {
    await postClips(
      jsonPost("http://localhost/api/overlay/clips", {
        coopstreamKey: "room-a",
        url: "https://example.com/clip.png",
        caption: "Ace",
        from: "pote",
        id: "clip-stable-1",
        at: Date.now(),
      }),
    )

    vi.resetModules()
    const restarted = await import("@/app/api/overlay/clips/route")
    const res = await restarted.GET(
      new NextRequest("http://localhost/api/overlay/clips?coopstreamKey=room-a"),
    )
    const items = ((await res.json()) as { items: { id: string }[] }).items
    expect(items.map((item) => item.id)).toEqual(["clip-stable-1"])
  })

  it("déduplique le même event reçu deux fois", async () => {
    const spin = {
      id: "spin-dup-1",
      at: Date.now(),
      reason: "remote",
      displayName: "Coop",
    }
    const first = await postWheel(
      jsonPost("http://localhost/api/overlay/wheel-spin", {
        coopstreamKey: "room-a",
        event: spin,
      }),
    )
    const second = await postWheel(
      jsonPost("http://localhost/api/overlay/wheel-spin", {
        coopstreamKey: "room-a",
        event: spin,
      }),
    )
    expect(first.status).toBe(200)
    expect(second.status).toBe(200)

    const clipBody = {
      coopstreamKey: "room-a",
      url: "https://example.com/same.png",
      id: "clip-dup-1",
      at: Date.now(),
    }
    await postClips(jsonPost("http://localhost/api/overlay/clips", clipBody))
    await postClips(jsonPost("http://localhost/api/overlay/clips", clipBody))
    const clips = await getClips(
      new NextRequest("http://localhost/api/overlay/clips?coopstreamKey=room-a"),
    )
    expect(((await clips.json()) as { items: unknown[] }).items).toHaveLength(1)

    const gsiPayload = {
      coopstreamKey: "room-a",
      map: { name: "de_nuke", round: 1, team_ct: { score: 1 }, team_t: { score: 0 } },
    }
    await ingestGsi(jsonPost("http://localhost/api/gsi/ingest", gsiPayload))
    await ingestGsi(jsonPost("http://localhost/api/gsi/ingest", gsiPayload))
    const gsi = await getGsi(
      new NextRequest("http://localhost/api/gsi/state?coopstreamKey=room-a"),
    )
    expect(((await gsi.json()) as { snapshot: { map?: string } }).snapshot.map).toBe(
      "de_nuke",
    )

    const wheel = await getWheel(
      new NextRequest("http://localhost/api/overlay/wheel-spin?coopstreamKey=room-a"),
    )
    expect(((await wheel.json()) as { event: { id: string } }).event.id).toBe(
      "spin-dup-1",
    )
  })

  it("ignore un état plus ancien arrivé après un plus récent", async () => {
    const newer = 1_800_000_000_000
    await postHype(
      jsonPost("http://localhost/api/overlay/hype", {
        enabled: true,
        coopstreamKey: "room-a",
        at: newer,
      }),
    )
    await postHype(
      jsonPost("http://localhost/api/overlay/hype", {
        enabled: false,
        coopstreamKey: "room-a",
        at: newer - 10_000,
      }),
    )
    const res = await getHype(
      new NextRequest("http://localhost/api/overlay/hype?coopstreamKey=room-a"),
    )
    expect(((await res.json()) as { state: { enabled: boolean; at: number } }).state).toEqual(
      { enabled: true, at: newer },
    )
  })

  it("isole deux rooms distinctes", async () => {
    await postHype(
      jsonPost("http://localhost/api/overlay/hype", {
        enabled: true,
        coopstreamKey: "room-a",
      }),
    )
    await postHype(
      jsonPost("http://localhost/api/overlay/hype", {
        enabled: false,
        coopstreamKey: "room-b",
      }),
    )
    await postHeartbeat(
      jsonPost("http://localhost/api/overlay/heartbeat", {
        coopstreamKey: "room-a",
        overlay: "/overlay-chat",
      }),
    )
    await ingestGsi(
      jsonPost("http://localhost/api/gsi/ingest", {
        coopstreamKey: "room-b",
        map: { name: "de_inferno" },
      }),
    )

    const hypeA = await getHype(
      new NextRequest("http://localhost/api/overlay/hype?coopstreamKey=room-a"),
    )
    const hypeB = await getHype(
      new NextRequest("http://localhost/api/overlay/hype?coopstreamKey=room-b"),
    )
    expect(((await hypeA.json()) as { state: { enabled: boolean } }).state.enabled).toBe(
      true,
    )
    expect(((await hypeB.json()) as { state: { enabled: boolean } }).state.enabled).toBe(
      false,
    )

    const hbB = await getHeartbeat(
      new NextRequest("http://localhost/api/overlay/heartbeat?coopstreamKey=room-b"),
    )
    expect(((await hbB.json()) as { connected: boolean }).connected).toBe(false)

    const gsiA = await getGsi(
      new NextRequest("http://localhost/api/gsi/state?coopstreamKey=room-a"),
    )
    expect(((await gsiA.json()) as { snapshot: unknown }).snapshot).toBeNull()
  })

  it("passe hors ligne à la déconnexion puis revient à la reconnexion", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-01-01T12:00:00Z"))

    await postHeartbeat(
      jsonPost("http://localhost/api/overlay/heartbeat", {
        coopstreamKey: "room-a",
        overlay: "/overlay-chat",
        wheel: "subscribed",
      }),
    )
    const online = await getHeartbeat(
      new NextRequest("http://localhost/api/overlay/heartbeat?coopstreamKey=room-a"),
    )
    expect(((await online.json()) as { connected: boolean }).connected).toBe(true)

    vi.advanceTimersByTime(31_000)
    const stale = await getHeartbeat(
      new NextRequest("http://localhost/api/overlay/heartbeat?coopstreamKey=room-a"),
    )
    const staleBody = (await stale.json()) as {
      connected: boolean
      lastPingAt: number | null
      wheel: unknown
    }
    expect(staleBody.connected).toBe(false)
    expect(staleBody.lastPingAt).not.toBeNull()
    expect(staleBody.wheel).toBeNull()

    await postHeartbeat(
      jsonPost("http://localhost/api/overlay/heartbeat", {
        coopstreamKey: "room-a",
        overlay: "/overlay-chat",
        wheel: "subscribed",
      }),
    )
    const back = await getHeartbeat(
      new NextRequest("http://localhost/api/overlay/heartbeat?coopstreamKey=room-a"),
    )
    expect(((await back.json()) as { connected: boolean }).connected).toBe(true)
  })

  it("respecte le TTL et la limite des clips", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-01-01T12:00:00Z"))
    const now = Date.now()

    for (let i = 0; i < 14; i += 1) {
      await postClips(
        jsonPost("http://localhost/api/overlay/clips", {
          coopstreamKey: "room-a",
          url: `https://example.com/${i}.png`,
          id: `clip-${i}`,
          at: now,
        }),
      )
    }
    const listed = await getClips(
      new NextRequest("http://localhost/api/overlay/clips?coopstreamKey=room-a"),
    )
    expect(((await listed.json()) as { items: unknown[] }).items).toHaveLength(12)

    vi.advanceTimersByTime(10 * 60_000 + 1)
    const expired = await getClips(
      new NextRequest("http://localhost/api/overlay/clips?coopstreamKey=room-a"),
    )
    expect(((await expired.json()) as { items: unknown[] }).items).toHaveLength(0)
  })
})
