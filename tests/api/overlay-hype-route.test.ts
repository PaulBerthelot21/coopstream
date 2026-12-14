import { NextRequest } from "next/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/prisma", () => ({
  prisma: {
    coopStreamRoom: { findUnique: vi.fn() },
  },
}))

import { GET, POST } from "@/app/api/overlay/hype/route"
import { prisma } from "@/lib/prisma"

const findUnique = vi.mocked(prisma.coopStreamRoom.findUnique)

function makeRequest(body: unknown) {
  return new NextRequest("http://localhost/api/overlay/hype", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  })
}

describe("/api/overlay/hype", () => {
  beforeEach(() => {
    findUnique.mockReset()
  })

  it("refuse sans coopstreamKey", async () => {
    const response = await POST(makeRequest({ enabled: true }))
    expect(response.status).toBe(401)
  })

  it("refuse une room inconnue", async () => {
    findUnique.mockResolvedValue(null as never)
    const response = await POST(
      makeRequest({ enabled: true, coopstreamKey: "nope" }),
    )
    expect(response.status).toBe(401)
  })

  it("refuse un enabled invalide", async () => {
    findUnique.mockResolvedValue({ userId: "u" } as never)
    const response = await POST(
      makeRequest({ enabled: "oui", coopstreamKey: "room-1" }),
    )
    expect(response.status).toBe(400)
  })

  it("active le hype pour la room uniquement (pas de scope global)", async () => {
    findUnique.mockResolvedValue({ userId: "u" } as never)
    const response = await POST(
      makeRequest({ enabled: true, coopstreamKey: "hype-room" }),
    )
    expect(response.status).toBe(200)

    const own = await GET(
      new NextRequest("http://localhost/api/overlay/hype?coopstreamKey=hype-room"),
    )
    expect(((await own.json()) as { state: { enabled: boolean } }).state.enabled).toBe(true)

    for (const qs of ["scopeKey=global", "coopstreamKey=autre", ""]) {
      const res = await GET(new NextRequest(`http://localhost/api/overlay/hype?${qs}`))
      expect(((await res.json()) as { state: { enabled: boolean } }).state.enabled).toBe(false)
    }
  })
})
