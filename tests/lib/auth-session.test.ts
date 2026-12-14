import { describe, expect, it } from "vitest"

import {
  extractAuthSession,
  extractSessionUserEmail,
  extractSessionUserId,
} from "@/lib/auth-session"

describe("extractAuthSession", () => {
  it("retourne null sans user", () => {
    expect(extractAuthSession(null)).toBeNull()
    expect(extractAuthSession(undefined)).toBeNull()
    expect(extractAuthSession({})).toBeNull()
    expect(extractAuthSession({ user: null })).toBeNull()
  })

  it("extrait les champs string utiles pour l'UI", () => {
    expect(
      extractAuthSession({
        user: {
          id: "u1",
          name: "PaulB",
          email: "paul@example.com",
          image: "https://example.com/a.png",
        },
        session: { id: "s1" },
      }),
    ).toEqual({
      user: {
        id: "u1",
        sub: undefined,
        email: "paul@example.com",
        name: "PaulB",
        image: "https://example.com/a.png",
      },
    })
  })

  it("ignore les valeurs non-string / vides", () => {
    expect(
      extractAuthSession({
        user: { id: 42, name: "  ", email: "ok@x.com" },
      }),
    ).toEqual({
      user: {
        id: undefined,
        sub: undefined,
        email: "ok@x.com",
        name: undefined,
        image: undefined,
      },
    })
  })
})

describe("extractSessionUserId / Email", () => {
  it("préfère id puis sub", () => {
    expect(extractSessionUserId({ user: { id: "a", sub: "b" } })).toBe("a")
    expect(extractSessionUserId({ user: { sub: "b" } })).toBe("b")
    expect(extractSessionUserId(null)).toBeUndefined()
  })

  it("lit l'email", () => {
    expect(extractSessionUserEmail({ user: { email: "x@y.z" } })).toBe("x@y.z")
    expect(extractSessionUserEmail({})).toBeUndefined()
  })
})

describe("régression client Better Auth (Proxy function)", () => {
  it("ne doit pas rejeter un client dont typeof === function", async () => {
    const { createAuthClient } = await import("better-auth/client")
    const client = createAuthClient()

    // Le client est un Proxy autour d'une function (trap apply).
    expect(typeof client).toBe("function")

    // Un check `typeof === "object"` (introduit au lot 1) masquait useSession
    // et empêchait l'UI de voir l'utilisateur connecté.
    const rejectedByObjectCheck =
      !client || typeof client !== "object" ? null : client.useSession
    expect(rejectedByObjectCheck).toBeNull()

    expect(client.useSession).toBeTruthy()
    expect(typeof client.useSession.get).toBe("function")
  })

  it("expose useSession comme hook via better-auth/react", async () => {
    const { createAuthClient } = await import("better-auth/react")
    const client = createAuthClient()
    expect(typeof client.useSession).toBe("function")
  })
})
