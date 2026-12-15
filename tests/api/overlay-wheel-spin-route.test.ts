import { NextRequest } from "next/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/prisma", () => ({
  prisma: {
    coopStreamRoom: { findUnique: vi.fn() },
  },
}))

import { GET, POST } from "@/app/api/overlay/wheel-spin/route"
import { prisma } from "@/lib/prisma"

const findUnique = vi.mocked(prisma.coopStreamRoom.findUnique)

function makeRequest(body: unknown) {
  return new NextRequest("http://localhost/api/overlay/wheel-spin", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  })
}

async function getEvent(qs: string) {
  const res = await GET(
    new NextRequest(`http://localhost/api/overlay/wheel-spin?${qs}`),
  )
  return ((await res.json()) as { event: unknown }).event
}

describe("/api/overlay/wheel-spin", () => {
  beforeEach(() => {
    findUnique.mockReset()
  })

  it("refuse sans coopstreamKey", async () => {
    const response = await POST(makeRequest({ reason: "remote" }))
    expect(response.status).toBe(401)
  })

  it("refuse une room inconnue", async () => {
    findUnique.mockResolvedValue(null as never)
    const response = await POST(
      makeRequest({ reason: "remote", coopstreamKey: "nope" }),
    )
    expect(response.status).toBe(401)
  })

  it("lance la roue pour la room uniquement (pas de scope global)", async () => {
    findUnique.mockResolvedValue({ userId: "u" } as never)
    const response = await POST(
      makeRequest({
        reason: "remote",
        displayName: "Coop",
        coopstreamKey: "wheel-room",
      }),
    )
    expect(response.status).toBe(200)

    expect(await getEvent("coopstreamKey=wheel-room")).not.toBeNull()
    expect(await getEvent("coopstreamKey=autre")).toBeNull()
    expect(await getEvent("scopeKey=global")).toBeNull()
    expect(await getEvent("")).toBeNull()
  })

  it("réutilise l'event client pour ne pas doubler le tirage (BC + poll)", async () => {
    findUnique.mockResolvedValue({ userId: "u" } as never)
    const event = {
      id: "spin-client-1",
      at: Date.now(),
      reason: "remote",
      displayName: "Coop",
    }
    const response = await POST(
      makeRequest({
        coopstreamKey: "wheel-room",
        reason: "remote",
        displayName: "Coop",
        event,
      }),
    )
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({ ok: true, event })
    expect(await getEvent("coopstreamKey=wheel-room")).toEqual(event)
  })
})
