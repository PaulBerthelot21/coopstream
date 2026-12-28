import { NextRequest } from "next/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/auth", () => ({
  auth: {
    api: {
      getSession: vi.fn(),
    },
  },
}))

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    coopStreamRoom: {
      findUnique: vi.fn(),
      update: vi.fn(),
      create: vi.fn(),
      updateMany: vi.fn(),
    },
    coopStreamChallenge: {
      upsert: vi.fn(),
      deleteMany: vi.fn(),
      update: vi.fn(),
    },
  },
}))

import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { POST } from "@/app/api/coopstream/rooms/[key]/events/route"

const getSession = vi.mocked(auth.api.getSession)
const findUnique = vi.mocked(prisma.coopStreamRoom.findUnique)
const updateRoom = vi.mocked(prisma.coopStreamRoom.update)

function makeRequest(body: unknown) {
  return new NextRequest("http://localhost/api/coopstream/rooms/room-1/events", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  })
}

describe("POST /api/coopstream/rooms/[key]/events", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("retourne 400 si la key est vide", async () => {
    const response = await POST(makeRequest({ type: "DELETE_CHALLENGE" }), {
      params: Promise.resolve({ key: "   " }),
    })

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "key requis" })
  })

  it("retourne 400 si le type d'événement est invalide", async () => {
    const response = await POST(makeRequest({ type: "UNKNOWN", payload: {} }), {
      params: Promise.resolve({ key: "room-1" }),
    })

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      error: "type d'event invalide",
    })
  })

  it("retourne 400 si le body JSON est invalide", async () => {
    const invalidJsonRequest = new NextRequest(
      "http://localhost/api/coopstream/rooms/room-1/events",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{not-valid-json",
      },
    )

    const response = await POST(invalidJsonRequest, {
      params: Promise.resolve({ key: "room-1" }),
    })

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "body invalide" })
  })

  it("refuse UPSERT_PROMO sans session", async () => {
    getSession.mockResolvedValue(null as never)

    const response = await POST(
      makeRequest({
        type: "UPSERT_PROMO",
        payload: { enabled: true, messages: ["abonne-toi"] },
      }),
      { params: Promise.resolve({ key: "room-1" }) },
    )

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "auth requis" })
  })

  it("refuse UPSERT_PROMO sans enabled boolean", async () => {
    getSession.mockResolvedValue({
      user: { id: "user-1", email: "a@b.c" },
    } as never)
    findUnique.mockResolvedValue({ id: "rid", userId: "user-1" } as never)

    const response = await POST(
      makeRequest({
        type: "UPSERT_PROMO",
        payload: { messages: ["hello"] },
      }),
      { params: Promise.resolve({ key: "room-1" }) },
    )

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      error: "enabled (boolean) requis",
    })
  })

  it("persiste UPSERT_PROMO pour la room authentifiée", async () => {
    getSession.mockResolvedValue({
      user: { id: "user-1", email: "a@b.c" },
    } as never)
    findUnique.mockResolvedValue({ id: "rid", userId: "user-1" } as never)
    updateRoom.mockResolvedValue({} as never)

    const response = await POST(
      makeRequest({
        type: "UPSERT_PROMO",
        payload: {
          enabled: true,
          messages: ["abonne-toi", "rediffs sur YouTube"],
          link: "https://youtube.com/@x",
          cta: "Voir",
          intervalMs: 120_000,
          durationMs: 10_000,
        },
      }),
      { params: Promise.resolve({ key: "promo-room" }) },
    )

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ ok: true })
    expect(updateRoom).toHaveBeenCalledWith({
      where: { id: "rid" },
      data: {
        promoEnabled: true,
        promoMessage: "abonne-toi\nrediffs sur YouTube",
        promoLink: "https://youtube.com/@x",
        promoCta: "Voir",
        promoIntervalMs: 120_000,
        promoDurationMs: 10_000,
      },
    })
  })

  it("conserve lien et CTA sans relancer le cycle après reprise", async () => {
    getSession.mockResolvedValue({
      user: { id: "user-1", email: "a@b.c" },
    } as never)
    findUnique.mockResolvedValue({
      id: "rid",
      userId: "user-1",
      promoMigrated: true,
    } as never)
    updateRoom.mockResolvedValue({} as never)

    const response = await POST(
      makeRequest({
        type: "UPSERT_PROMO",
        payload: {
          enabled: true,
          messages: ["abonne-toi"],
          link: "https://youtube.com/@x",
          cta: "Voir",
          intervalMs: 120_000,
          durationMs: 10_000,
        },
      }),
      { params: Promise.resolve({ key: "promo-room" }) },
    )

    expect(response.status).toBe(200)
    expect(updateRoom).toHaveBeenCalledWith({
      where: { id: "rid" },
      data: {
        promoEnabled: false,
        promoMessage: "abonne-toi",
        promoLink: "https://youtube.com/@x",
        promoCta: "Voir",
        promoIntervalMs: 120_000,
        promoDurationMs: 10_000,
      },
    })
  })

  it("retourne 503 si UPSERT_PROMO échoue côté DB (ex. colonnes promo absentes)", async () => {
    getSession.mockResolvedValue({
      user: { id: "user-1", email: "a@b.c" },
    } as never)
    findUnique.mockResolvedValue({ id: "rid", userId: "user-1" } as never)
    updateRoom.mockRejectedValue(
      new Error('column "promoEnabled" does not exist'),
    )

    const response = await POST(
      makeRequest({
        type: "UPSERT_PROMO",
        payload: { enabled: false, messages: [] },
      }),
      { params: Promise.resolve({ key: "promo-room" }) },
    )

    expect(response.status).toBe(503)
    await expect(response.json()).resolves.toEqual({
      error: "DB indisponible (migrations manquantes ?)",
    })
  })
})
