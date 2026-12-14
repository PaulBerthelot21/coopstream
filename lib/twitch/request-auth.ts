import { NextRequest, NextResponse } from "next/server"

import { extractSessionUserId } from "@/lib/auth-session"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { ensureValidTwitchAccessToken } from "@/lib/twitch-token-refresh"

type TwitchAuthContext = {
  userId: string
  clientId: string
  bearer: string
  envToken?: string
  canUseGlobalFallback: boolean
}

type TwitchAuthResult =
  | { ok: true; value: TwitchAuthContext }
  | { ok: false; response: NextResponse }

function isGlobalFallbackEnabled(): boolean {
  return process.env.TWITCH_ALLOW_GLOBAL_TOKEN_FALLBACK === "1"
}

function normalizeOptionalKey(value: string | null | undefined): string | undefined {
  const normalized = value?.trim()
  return normalized ? normalized : undefined
}

async function resolveUserIdFromCoopstreamKey(
  coopstreamKey: string | undefined,
): Promise<string | undefined> {
  if (!coopstreamKey) return undefined
  try {
    const room = await prisma.coopStreamRoom.findUnique({
      where: { key: coopstreamKey },
      select: { userId: true },
    })
    return room?.userId ?? undefined
  } catch {
    return undefined
  }
}

export async function resolveTwitchAuthContext(
  req: NextRequest,
  coopstreamKeyRaw?: string | null,
): Promise<TwitchAuthResult> {
  const clientId = process.env.TWITCH_CLIENT_ID?.trim()
  if (!clientId) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: "config",
          message: "TWITCH_CLIENT_ID manquant.",
        },
        { status: 503 },
      ),
    }
  }

  const coopstreamKey = normalizeOptionalKey(coopstreamKeyRaw)

  let userId: string | undefined
  try {
    const session = await auth.api.getSession({ headers: req.headers })
    userId = extractSessionUserId(session)
  } catch {
    // ignore
  }

  if (!userId) {
    userId = await resolveUserIdFromCoopstreamKey(coopstreamKey)
  }

  if (!userId) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: "auth",
          message:
            "Authentification requise: connecte-toi ou passe une `coopstreamKey` valide.",
        },
        { status: 401 },
      ),
    }
  }

  const envToken = process.env.TWITCH_ACCESS_TOKEN?.trim() || undefined
  const canUseGlobalFallback = isGlobalFallbackEnabled()

  let bearer = (await ensureValidTwitchAccessToken(userId)) ?? undefined
  if (!bearer && canUseGlobalFallback && envToken) {
    bearer = envToken
  }

  if (!bearer) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: "config",
          message: canUseGlobalFallback
            ? "Token Twitch introuvable. Connecte ton compte Twitch pour cette room."
            : "Token Twitch introuvable. Connecte ton compte Twitch pour cette room (fallback global désactivé).",
        },
        { status: 503 },
      ),
    }
  }

  return {
    ok: true,
    value: {
      userId,
      clientId,
      bearer,
      envToken,
      canUseGlobalFallback,
    },
  }
}
