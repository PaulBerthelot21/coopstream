import { NextRequest } from "next/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/prisma", () => ({
  prisma: {
    coopStreamRoom: { findUnique: vi.fn() },
  },
}))

import { GET, POST } from "@/app/api/overlay/test/route"
import { prisma } from "@/lib/prisma"

const findUnique = vi.mocked(prisma.coopStreamRoom.findUnique)

function makeRequest(body: unknown) {
  return new NextRequest("http://localhost/api/overlay/test", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  })
}

describe("POST /api/overlay/test", () => {
  beforeEach(() => {
    findUnique.mockReset()
  })

  it("refuse sans coopstreamKey", async () => {
    const response = await POST(makeRequest({ kind: "follow" }))

    expect(response.status).toBe(401)
    expect(findUnique).not.toHaveBeenCalled()
  })

  it("refuse une coopstreamKey inconnue", async () => {
    findUnique.mockResolvedValue(null as never)

    const response = await POST(
      makeRequest({ kind: "follow", coopstreamKey: "inconnue" }),
    )

    expect(response.status).toBe(401)
    expect(findUnique).toHaveBeenCalledWith({
      where: { key: "inconnue" },
      select: { userId: true },
    })
  })

  it("accepte le kind gage et scope l'event par key", async () => {
    findUnique.mockResolvedValue({ userId: "user-1" } as never)

    const response = await POST(
      makeRequest({
        kind: "gage",
        displayName: "Faire 10 pompes",
        coopstreamKey: "room-1",
      }),
    )
    const payload = (await response.json()) as {
      ok?: boolean
      event?: { kind?: string; displayName?: string }
    }

    expect(response.status).toBe(200)
    expect(payload.ok).toBe(true)
    expect(payload.event?.kind).toBe("gage")
    expect(payload.event?.displayName).toBe("Faire 10 pompes")

    const own = await GET(
      new NextRequest("http://localhost/api/overlay/test?coopstreamKey=room-1"),
    )
    expect(((await own.json()) as { event: unknown }).event).not.toBeNull()

    const other = await GET(
      new NextRequest("http://localhost/api/overlay/test?coopstreamKey=room-2"),
    )
    expect(((await other.json()) as { event: unknown }).event).toBeNull()

    const global = await GET(
      new NextRequest("http://localhost/api/overlay/test?scopeKey=global"),
    )
    expect(((await global.json()) as { event: unknown }).event).toBeNull()
  })

  it("refuse un kind inconnu", async () => {
    findUnique.mockResolvedValue({ userId: "user-1" } as never)

    const response = await POST(
      makeRequest({ kind: "bits", coopstreamKey: "room-1" }),
    )
    expect(response.status).toBe(400)
  })
})
