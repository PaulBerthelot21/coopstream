import { NextRequest } from "next/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

const missing = Object.assign(new Error("table missing"), { code: "P2021" })

vi.mock("@/lib/prisma", () => ({
  prisma: {
    coopStreamRoom: { findUnique: vi.fn() },
    liveHypeState: {
      findUnique: vi.fn(async () => {
        throw missing
      }),
      updateMany: vi.fn(async () => {
        throw missing
      }),
      create: vi.fn(async () => {
        throw missing
      }),
    },
  },
}))

import { GET, POST } from "@/app/api/overlay/hype/route"
import { prisma } from "@/lib/prisma"

const findUnique = vi.mocked(prisma.coopStreamRoom.findUnique)

describe("état live dégradé sans migration", () => {
  beforeEach(() => {
    findUnique.mockReset()
    findUnique.mockResolvedValue({ userId: "u" } as never)
  })

  it("GET signale degraded au lieu de prétendre un live fiable", async () => {
    const res = await GET(
      new NextRequest("http://localhost/api/overlay/hype?coopstreamKey=room-a"),
    )
    expect(res.status).toBe(200)
    await expect(res.json()).resolves.toMatchObject({
      state: { enabled: false, at: 0 },
      degraded: true,
      reason: "live-migration-missing",
    })
  })

  it("POST refuse d'écrire en mémoire process", async () => {
    const res = await POST(
      new NextRequest("http://localhost/api/overlay/hype", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          enabled: true,
          coopstreamKey: "room-a",
          at: Date.now(),
        }),
      }),
    )
    expect(res.status).toBe(503)
    await expect(res.json()).resolves.toMatchObject({
      degraded: true,
      reason: "live-migration-missing",
    })
  })
})
