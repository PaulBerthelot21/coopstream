import { NextRequest, NextResponse } from "next/server"
import { afterEach, describe, expect, it, vi } from "vitest"

const { resolveTwitchAuthContext, forceRefreshTwitchAccessToken } = vi.hoisted(() => ({
  resolveTwitchAuthContext: vi.fn(),
  forceRefreshTwitchAccessToken: vi.fn(),
}))

vi.mock("@/lib/twitch/request-auth", () => ({
  resolveTwitchAuthContext,
}))

vi.mock("@/lib/twitch-token-refresh", () => ({
  forceRefreshTwitchAccessToken,
}))

import { GET } from "@/app/api/twitch/last-follower/route"

describe("GET /api/twitch/last-follower", () => {
  afterEach(() => {
    vi.restoreAllMocks()
    resolveTwitchAuthContext.mockReset()
    forceRefreshTwitchAccessToken.mockReset()
  })

  it("retourne 400 quand le paramètre channel est manquant", async () => {
    const request = new NextRequest("http://localhost/api/twitch/last-follower")
    const response = await GET(request)

    expect(response.status).toBe(400)
    expect(resolveTwitchAuthContext).not.toHaveBeenCalled()
    await expect(response.json()).resolves.toEqual({ error: "channel requis" })
  })

  it("propage la réponse d'auth quand session/coopstreamKey absente", async () => {
    resolveTwitchAuthContext.mockResolvedValueOnce({
      ok: false,
      response: NextResponse.json(
        { error: "auth", message: "auth requise" },
        { status: 401 },
      ),
    })

    const request = new NextRequest(
      "http://localhost/api/twitch/last-follower?channel=streamer&coopstreamKey=room-1",
    )
    const response = await GET(request)

    expect(response.status).toBe(401)
    expect(resolveTwitchAuthContext).toHaveBeenCalledTimes(1)
    expect(resolveTwitchAuthContext).toHaveBeenCalledWith(request, "room-1")
    await expect(response.json()).resolves.toEqual({
      error: "auth",
      message: "auth requise",
    })
  })

  it("rafraîchit le token utilisateur après un 401 Helix", async () => {
    resolveTwitchAuthContext.mockResolvedValueOnce({
      ok: true,
      value: {
        userId: "user-1",
        clientId: "client-id",
        bearer: "token-initial",
        envToken: undefined,
        canUseGlobalFallback: false,
      },
    })
    forceRefreshTwitchAccessToken.mockResolvedValueOnce("token-refreshed")

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({}), {
          status: 401,
          headers: { "content-type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: [{ id: "broadcaster-1" }] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [
              {
                user_login: "viewer_1",
                user_name: "Viewer 1",
                followed_at: "2026-01-01T00:00:00.000Z",
              },
            ],
            total: 42,
          }),
          {
            status: 200,
            headers: { "content-type": "application/json" },
          },
        ),
      )

    vi.stubGlobal("fetch", fetchMock)

    const request = new NextRequest(
      "http://localhost/api/twitch/last-follower?channel=streamer",
    )
    const response = await GET(request)
    const payload = (await response.json()) as {
      follower?: { login?: string }
      total?: number
    }

    expect(response.status).toBe(200)
    expect(forceRefreshTwitchAccessToken).toHaveBeenCalledWith("user-1")
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(payload.follower?.login).toBe("viewer_1")
    expect(payload.total).toBe(42)
  })
})
