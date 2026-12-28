import { NextRequest } from "next/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/auth", () => ({
  auth: { api: { getSession: vi.fn() } },
}))

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    coopStreamRoom: { findUnique: vi.fn(), update: vi.fn(), findFirst: vi.fn() },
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

import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { GET, POST } from "@/app/api/coopstream/rooms/[key]/live/route"
import {
  GET as getToast,
  POST as postToast,
} from "@/app/api/overlay/regie-toast/route"
import { GET as getPromo } from "@/app/api/overlay/regie-promo/route"
import { GET as getCarousel } from "@/app/api/overlay/promo-carousel/route"
import { resetMemoryRegieStore } from "@/lib/regie/store"

const getSession = vi.mocked(auth.api.getSession)
const findRoom = vi.mocked(prisma.coopStreamRoom.findUnique)
const updateRoom = vi.mocked(prisma.coopStreamRoom.update)

function livePost(key: string, body: unknown) {
  return POST(
    new NextRequest(`http://localhost/api/coopstream/rooms/${key}/live`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ key }) },
  )
}

describe("API régie live", () => {
  beforeEach(() => {
    resetMemoryRegieStore()
    vi.clearAllMocks()
    getSession.mockResolvedValue({
      user: { id: "bryan" },
    } as never)
    findRoom.mockResolvedValue({ userId: "bryan" } as never)
  })

  it("refuse sans session", async () => {
    getSession.mockResolvedValue(null as never)
    const res = await GET(
      new NextRequest("http://localhost/api/coopstream/rooms/room-a/live"),
      { params: Promise.resolve({ key: "room-a" }) },
    )
    expect(res.status).toBe(401)
  })

  it("live Twitch + toast overlay + ack", async () => {
    const startedAt = Date.now()
    const start = await livePost("room-a", {
      action: "stream-online",
      twitchStreamId: "stream-hello",
      startedAt,
      category: "Just Chatting",
    })
    expect(start.status).toBe(200)

    const scheduled = await livePost("room-a", {
      action: "schedule",
      offset: "00:00:00",
      title: "Hello",
      toastType: "info",
      durationMs: 5000,
      templateId: "hello",
    })
    expect(scheduled.status).toBe(200)

    const toastRes = await getToast(
      new NextRequest(
        "http://localhost/api/overlay/regie-toast?coopstreamKey=room-a",
      ),
    )
    expect(toastRes.status).toBe(200)
    const payload = (await toastRes.json()) as {
      toast: { id: string; title: string } | null
    }
    expect(payload.toast?.title).toBe("Hello")

    const ack = await postToast(
      new NextRequest("http://localhost/api/overlay/regie-toast", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          coopstreamKey: "room-a",
          eventId: payload.toast?.id,
        }),
      }),
    )
    expect(ack.status).toBe(200)
  })

  it("simulation : l’overlay de production reste silencieux", async () => {
    await livePost("room-a", { action: "simulate-start", category: "Sim" })
    await livePost("room-a", {
      action: "schedule",
      offset: "00:00:00",
      title: "Hello",
      templateId: "hello-sim",
      durationMs: 5000,
      source: "simulation",
    })
    const toastRes = await getToast(
      new NextRequest(
        "http://localhost/api/overlay/regie-toast?coopstreamKey=room-a",
      ),
    )
    const payload = (await toastRes.json()) as { toast: unknown }
    expect(payload.toast).toBeNull()
  })

  it("isole deux rooms côté overlay", async () => {
    findRoom.mockImplementation((async (args: { where: { key: string } }) => {
      const key = args.where.key
      if (key === "room-a") return { userId: "bryan" }
      if (key === "room-b") return { userId: "bryan" }
      return null
    }) as never)

    const startedAt = Date.now()
    await livePost("room-a", {
      action: "stream-online",
      twitchStreamId: "a",
      startedAt,
    })
    await livePost("room-b", {
      action: "stream-online",
      twitchStreamId: "b",
      startedAt,
    })
    await livePost("room-a", {
      action: "schedule",
      offset: "00:00:00",
      title: "OnlyA",
      templateId: "a",
      durationMs: 5000,
    })

    const toastB = await getToast(
      new NextRequest(
        "http://localhost/api/overlay/regie-toast?coopstreamKey=room-b",
      ),
    )
    const bodyB = (await toastB.json()) as { toast: { title: string } | null }
    expect(bodyB.toast).toBeNull()
  })

  it("prévisualise un message hors live sur l’overlay correspondant", async () => {
    const scheduled = await livePost("room-a", {
      action: "schedule",
      offset: "00:10:00",
      title: "Hello",
      message: "Détail",
      templateId: "hello",
      durationMs: 5000,
      enabled: false,
    })
    expect(scheduled.status).toBe(200)

    const preview = await livePost("room-a", {
      action: "preview",
      templateId: "hello",
    })
    expect(preview.status).toBe(200)
    const previewBody = (await preview.json()) as {
      cue: { id: string; title: string; durationMs: number }
    }
    expect(previewBody.cue.title).toBe("Hello")
    expect(previewBody.cue.durationMs).toBe(5000)

    const toastRes = await getToast(
      new NextRequest(
        "http://localhost/api/overlay/regie-toast?coopstreamKey=room-a",
      ),
    )
    const toastBody = (await toastRes.json()) as {
      toast: { id: string; title: string } | null
    }
    expect(toastBody.toast?.id).toBe(previewBody.cue.id)
    expect(toastBody.toast?.title).toBe("Hello")

    const snapRes = await GET(
      new NextRequest("http://localhost/api/coopstream/rooms/room-a/live"),
      { params: Promise.resolve({ key: "room-a" }) },
    )
    const snap = (await snapRes.json()) as {
      session: unknown
      program: { templateId: string; enabled: boolean }[]
      events: unknown[]
    }
    expect(snap.session).toBeNull()
    expect(snap.program.find((item) => item.templateId === "hello")?.enabled).toBe(
      false,
    )
    expect(snap.events).toHaveLength(0)
  })

  it("prévisualise une promotion sur la source promo", async () => {
    const scheduled = await livePost("room-a", {
      action: "schedule",
      offset: "00:00:00",
      kind: "promo",
      title: "Promo",
      message: "abonne-toi\nrediffs",
      templateId: "promo-1",
      durationMs: 8000,
    })
    expect(scheduled.status).toBe(200)

    const preview = await livePost("room-a", {
      action: "preview",
      templateId: "promo-1",
    })
    expect(preview.status).toBe(200)

    const promoRes = await getPromo(
      new NextRequest(
        "http://localhost/api/overlay/regie-promo?coopstreamKey=room-a",
      ),
    )
    const promoBody = (await promoRes.json()) as {
      promo: { message: string; durationMs: number } | null
      programOwned: boolean
    }
    expect(promoBody.programOwned).toBe(true)
    expect(promoBody.promo?.message).toBe("abonne-toi")
    expect(promoBody.promo?.durationMs).toBe(8000)

    const toastRes = await getToast(
      new NextRequest(
        "http://localhost/api/overlay/regie-toast?coopstreamKey=room-a",
      ),
    )
    const toastBody = (await toastRes.json()) as { toast: unknown }
    expect(toastBody.toast).toBeNull()

    const carouselRes = await getCarousel(
      new NextRequest(
        "http://localhost/api/overlay/promo-carousel?coopstreamKey=room-a",
      ),
    )
    const carouselBody = (await carouselRes.json()) as {
      items: Array<{ message: string }>
      promo?: unknown
    }
    expect(carouselBody.items.map((item) => item.message)).toEqual([
      "abonne-toi",
      "rediffs",
    ])
    expect(carouselBody.promo).toBeUndefined()
  })

  it("enregistre le lien et le CTA d’affichage promo", async () => {
    updateRoom.mockResolvedValue({} as never)
    const res = await livePost("room-a", {
      action: "promo-display",
      link: "https://youtube.com/@x",
      cta: "Voir",
    })
    expect(res.status).toBe(200)
    expect(updateRoom).toHaveBeenCalledWith({
      where: { key: "room-a" },
      data: {
        promoLink: "https://youtube.com/@x",
        promoCta: "Voir",
      },
    })
  })
})
