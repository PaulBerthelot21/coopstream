import { NextRequest } from "next/server"
import { describe, expect, it, vi } from "vitest"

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

import { POST } from "@/app/api/coopstream/rooms/[key]/events/route"

function makeRequest(body: unknown) {
  return new NextRequest("http://localhost/api/coopstream/rooms/room-1/events", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  })
}

describe("POST /api/coopstream/rooms/[key]/events", () => {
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
})
