import { describe, expect, it, vi } from "vitest"

const { updateLibrary } = vi.hoisted(() => ({
  updateLibrary: vi.fn(),
}))

vi.mock("@/lib/music/store", () => ({
  updateLibrary,
}))

vi.mock("@/lib/music/types", () => ({
  advanceTrack: <T>(library: T) => library,
}))

import { POST } from "@/app/api/music/player/route"

const VALID_PLAYER_ID = "123e4567-e89b-12d3-a456-426614174000"

describe("POST /api/music/player", () => {
  it("retourne 400 pour un playerId invalide", async () => {
    const request = new Request("http://localhost/api/music/player?key=room-1", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ playerId: "invalid-id" }),
    })

    const response = await POST(request)

    expect(response.status).toBe(400)
    expect(updateLibrary).not.toHaveBeenCalled()
  })

  it("retourne 404 quand la librairie est introuvable", async () => {
    updateLibrary.mockRejectedValueOnce(new Error("missing library"))

    const request = new Request("http://localhost/api/music/player?key=room-1", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ playerId: VALID_PLAYER_ID }),
    })

    const response = await POST(request)

    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toEqual({
      error: "Lien musique introuvable",
    })
  })

  it("retourne 200 et active le lease pour un player valide", async () => {
    updateLibrary.mockImplementationOnce(async (_key, applyUpdate) => {
      return applyUpdate({
        key: "room-1",
        tracks: [],
        currentId: null,
        playing: false,
        volume: 0.5,
        repeat: false,
        shuffle: false,
      })
    })

    const request = new Request("http://localhost/api/music/player?key=room-1", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        playerId: VALID_PLAYER_ID,
        status: "paused",
      }),
    })

    const response = await POST(request)
    const payload = (await response.json()) as {
      lease?: boolean
      library?: { player?: { id?: string } }
    }

    expect(response.status).toBe(200)
    expect(payload.lease).toBe(true)
    expect(payload.library?.player?.id).toBe(VALID_PLAYER_ID)
  })
})
