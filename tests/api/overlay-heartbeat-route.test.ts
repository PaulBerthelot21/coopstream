import { NextRequest } from "next/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/prisma", () => ({
  prisma: {
    coopStreamRoom: { findUnique: vi.fn() },
  },
}))

import { GET, POST } from "@/app/api/overlay/heartbeat/route"
import { clearHeartbeats } from "@/lib/overlay/heartbeat-server"
import { prisma } from "@/lib/prisma"

const findUnique = vi.mocked(prisma.coopStreamRoom.findUnique)

function post(body: unknown) {
  return POST(
    new NextRequest("http://localhost/api/overlay/heartbeat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  )
}

async function status(qs: string) {
  const res = await GET(new NextRequest(`http://localhost/api/overlay/heartbeat?${qs}`))
  return (await res.json()) as {
    connected: boolean
    lastPingAt: number | null
    overlays: { overlay: string; lastPingAt: number }[]
    wheel: { status: string } | null
  }
}

describe("/api/overlay/heartbeat", () => {
  beforeEach(async () => {
    findUnique.mockReset()
    findUnique.mockResolvedValue({ userId: "u" } as never)
    await clearHeartbeats()
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-01-01T12:00:00Z"))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("refuse un ping sans coopstreamKey ou avec une room inconnue", async () => {
    expect((await post({ overlay: "/overlay-chat" })).status).toBe(401)
    findUnique.mockResolvedValue(null as never)
    expect((await post({ overlay: "/overlay-chat", coopstreamKey: "nope" })).status).toBe(401)
  })

  it("refuse un json invalide", async () => {
    const res = await POST(
      new NextRequest("http://localhost/api/overlay/heartbeat", {
        method: "POST",
        body: "{",
      }),
    )
    expect(res.status).toBe(400)
  })

  it("renvoie déconnecté sans key ou sans ping", async () => {
    for (const qs of ["", "coopstreamKey=jamais-vu"]) {
      const s = await status(qs)
      expect(s.connected).toBe(false)
      expect(s.lastPingAt).toBeNull()
      expect(s.overlays).toEqual([])
    }
  })

  it("enregistre un ping et le rend visible pour la room uniquement", async () => {
    const res = await post({ coopstreamKey: "room-a", overlay: "/overlay-chat" })
    expect(res.status).toBe(200)

    const own = await status("coopstreamKey=room-a")
    expect(own.connected).toBe(true)
    expect(own.lastPingAt).toBe(Date.now())
    expect(own.overlays.map((o) => o.overlay)).toEqual(["/overlay-chat"])

    expect((await status("coopstreamKey=room-b")).connected).toBe(false)
    expect((await status("scopeKey=global")).connected).toBe(false)
  })

  it("passe hors ligne après le délai sans ping puis revient", async () => {
    await post({ coopstreamKey: "room-a", overlay: "/overlay-chat" })
    const firstPing = Date.now()

    vi.advanceTimersByTime(31_000)
    const stale = await status("coopstreamKey=room-a")
    expect(stale.connected).toBe(false)
    expect(stale.lastPingAt).toBe(firstPing)

    await post({ coopstreamKey: "room-a", overlay: "/overlay-chat" })
    expect((await status("coopstreamKey=room-a")).connected).toBe(true)
  })

  it("agrège plusieurs overlays et normalise leur nom", async () => {
    await post({ coopstreamKey: "room-a", overlay: "/overlay-chat" })
    vi.advanceTimersByTime(1000)
    await post({ coopstreamKey: "room-a", overlay: "/Overlay-Wheel<script>" })
    await post({ coopstreamKey: "room-a" })

    const s = await status("coopstreamKey=room-a")
    expect(s.overlays.map((o) => o.overlay).sort()).toEqual([
      "/overlay-chat",
      "/overlay-wheelscript",
      "unknown",
    ])
  })

  it("expose l'état EventSub de la roue et ignore les valeurs inconnues", async () => {
    await post({ coopstreamKey: "room-a", overlay: "/overlay-wheel-texte", wheel: "reconnecting" })
    expect((await status("coopstreamKey=room-a")).wheel?.status).toBe("reconnecting")

    await post({ coopstreamKey: "room-a", overlay: "/overlay-wheel-texte", wheel: "bogus" })
    expect((await status("coopstreamKey=room-a")).wheel?.status).toBe("reconnecting")

    vi.advanceTimersByTime(31_000)
    expect((await status("coopstreamKey=room-a")).wheel).toBeNull()
  })
})
