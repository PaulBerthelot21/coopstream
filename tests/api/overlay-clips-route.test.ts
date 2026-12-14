import { NextRequest } from "next/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/prisma", () => ({
  prisma: {
    coopStreamRoom: { findUnique: vi.fn() },
  },
}))

import { GET, POST } from "@/app/api/overlay/clips/route"
import { prisma } from "@/lib/prisma"

const findUnique = vi.mocked(prisma.coopStreamRoom.findUnique)

function makeRequest(body: unknown) {
  return new NextRequest("http://localhost/api/overlay/clips", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  })
}

async function listItems(qs: string) {
  const res = await GET(new NextRequest(`http://localhost/api/overlay/clips?${qs}`))
  return ((await res.json()) as { items: unknown[] }).items
}

describe("/api/overlay/clips", () => {
  beforeEach(() => {
    findUnique.mockReset()
  })

  it("refuse sans coopstreamKey", async () => {
    const response = await POST(makeRequest({ url: "https://example.com/a.png" }))
    expect(response.status).toBe(401)
  })

  it("refuse une room inconnue", async () => {
    findUnique.mockResolvedValue(null as never)
    const response = await POST(
      makeRequest({ url: "https://example.com/a.png", coopstreamKey: "nope" }),
    )
    expect(response.status).toBe(401)
  })

  it("refuse une url invalide", async () => {
    findUnique.mockResolvedValue({ userId: "u" } as never)
    const response = await POST(
      makeRequest({ url: "javascript:alert(1)", coopstreamKey: "room-1" }),
    )
    expect(response.status).toBe(400)
  })

  it("ajoute le clip à la room uniquement (pas de scope global)", async () => {
    findUnique.mockResolvedValue({ userId: "u" } as never)
    const response = await POST(
      makeRequest({ url: "https://example.com/a.png", coopstreamKey: "clip-room" }),
    )
    expect(response.status).toBe(200)

    expect(await listItems("coopstreamKey=clip-room")).toHaveLength(1)
    expect(await listItems("coopstreamKey=autre")).toHaveLength(0)
    expect(await listItems("scopeKey=global")).toHaveLength(0)
    expect(await listItems("")).toHaveLength(0)
  })
})
