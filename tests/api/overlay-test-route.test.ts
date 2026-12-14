import { NextRequest } from "next/server"
import { describe, expect, it } from "vitest"

import { POST } from "@/app/api/overlay/test/route"

describe("POST /api/overlay/test", () => {
  it("accepte le kind gage", async () => {
    const request = new NextRequest("http://localhost/api/overlay/test", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        kind: "gage",
        displayName: "Faire 10 pompes",
        scopeKey: "room-1",
      }),
    })

    const response = await POST(request)
    const payload = (await response.json()) as {
      ok?: boolean
      event?: { kind?: string; displayName?: string }
    }

    expect(response.status).toBe(200)
    expect(payload.ok).toBe(true)
    expect(payload.event?.kind).toBe("gage")
    expect(payload.event?.displayName).toBe("Faire 10 pompes")
  })

  it("refuse un kind inconnu", async () => {
    const request = new NextRequest("http://localhost/api/overlay/test", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind: "bits" }),
    })

    const response = await POST(request)
    expect(response.status).toBe(400)
  })
})
