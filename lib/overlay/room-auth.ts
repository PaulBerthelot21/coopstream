import { NextRequest, NextResponse } from "next/server"

import { prisma } from "@/lib/prisma"

export const COOPSTREAM_KEY_HEADER = "x-coopstream-key"

type RoomKeyResult =
  | { ok: true; key: string }
  | { ok: false; response: NextResponse }

export function normalizeCoopstreamKey(value: unknown): string {
  return typeof value === "string" ? value.trim() : ""
}

/** Clé pour les routes GET de poll (overlays OBS) : `coopstreamKey` ou `scopeKey` legacy. */
export function readKeyFromSearchParams(req: NextRequest): string {
  return (
    normalizeCoopstreamKey(req.nextUrl.searchParams.get("coopstreamKey")) ||
    normalizeCoopstreamKey(req.nextUrl.searchParams.get("scopeKey"))
  )
}

export function readKeyFromHeaders(req: NextRequest): string {
  return normalizeCoopstreamKey(req.headers.get(COOPSTREAM_KEY_HEADER))
}

/** Exige une `coopstreamKey` correspondant à une room existante (Prisma). */
export async function requireRoomKey(
  rawKey: unknown,
): Promise<RoomKeyResult> {
  const key = normalizeCoopstreamKey(rawKey)
  if (!key) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "auth", message: "`coopstreamKey` requise." },
        { status: 401 },
      ),
    }
  }

  try {
    const room = await prisma.coopStreamRoom.findUnique({
      where: { key },
      select: { userId: true },
    })
    if (!room) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: "auth", message: "`coopstreamKey` invalide." },
          { status: 401 },
        ),
      }
    }
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "config", message: "Validation de la room impossible." },
        { status: 503 },
      ),
    }
  }

  return { ok: true, key }
}
