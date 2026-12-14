import { NextRequest } from "next/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/prisma", () => ({
  prisma: {
    coopStreamRoom: { findUnique: vi.fn() },
  },
}))

import { POST } from "@/app/api/gsi/ingest/route"
import { GET } from "@/app/api/gsi/state/route"
import { prisma } from "@/lib/prisma"

const findUnique = vi.mocked(prisma.coopStreamRoom.findUnique)

const payload = {
  map: { name: "de_mirage", round: 3, team_ct: { score: 2 }, team_t: { score: 1 } },
}

function ingest(body: unknown, init?: { headers?: Record<string, string>; query?: string }) {
  return new NextRequest(
    `http://localhost/api/gsi/ingest${init?.query ?? ""}`,
    {
      method: "POST",
      headers: { "content-type": "application/json", ...init?.headers },
      body: JSON.stringify(body),
    },
  )
}

async function readState(qs: string) {
  const res = await GET(new NextRequest(`http://localhost/api/gsi/state?${qs}`))
  return ((await res.json()) as { snapshot: { map?: string } | null }).snapshot
}

describe("/api/gsi", () => {
  beforeEach(() => {
    findUnique.mockReset()
  })

  it("refuse l'ingest sans coopstreamKey", async () => {
    const response = await POST(ingest(payload))
    expect(response.status).toBe(401)
    expect(findUnique).not.toHaveBeenCalled()
  })

  it("refuse l'ingest pour une room inconnue", async () => {
    findUnique.mockResolvedValue(null as never)
    const response = await POST(ingest({ ...payload, coopstreamKey: "nope" }))
    expect(response.status).toBe(401)
  })

  it("refuse un JSON invalide", async () => {
    const response = await POST(
      new NextRequest("http://localhost/api/gsi/ingest", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{",
      }),
    )
    expect(response.status).toBe(400)
  })

  it("scope le snapshot par key (body, header, query, auth.token)", async () => {
    findUnique.mockResolvedValue({ userId: "u" } as never)

    expect(
      (await POST(ingest({ ...payload, coopstreamKey: "gsi-body" }))).status,
    ).toBe(200)
    expect(
      (await POST(ingest(payload, { headers: { "x-coopstream-key": "gsi-header" } }))).status,
    ).toBe(200)
    expect(
      (await POST(ingest(payload, { query: "?coopstreamKey=gsi-query" }))).status,
    ).toBe(200)
    expect(
      (await POST(ingest({ ...payload, auth: { token: "gsi-token" } }))).status,
    ).toBe(200)

    for (const key of ["gsi-body", "gsi-header", "gsi-query", "gsi-token"]) {
      expect((await readState(`coopstreamKey=${key}`))?.map).toBe("de_mirage")
    }
    expect(await readState("coopstreamKey=autre")).toBeNull()
    expect(await readState("")).toBeNull()
  })
})
