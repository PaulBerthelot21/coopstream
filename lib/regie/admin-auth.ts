import { NextRequest, NextResponse } from "next/server"

import { extractSessionUserEmail, extractSessionUserId } from "@/lib/auth-session"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

async function getUserIdFromSession(session: unknown): Promise<string | undefined> {
  const direct = extractSessionUserId(session)
  if (direct) return direct
  const email = extractSessionUserEmail(session)
  if (!email) return undefined
  const dbUser = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  })
  return dbUser?.id
}

export async function requireRoomOwner(
  req: NextRequest,
  roomKey: string,
): Promise<
  | { ok: true; userId: string }
  | { ok: false; response: NextResponse }
> {
  const session = await auth.api.getSession({ headers: req.headers })
  const userId = await getUserIdFromSession(session)
  if (!userId) {
    return {
      ok: false,
      response: NextResponse.json({ error: "auth requis" }, { status: 401 }),
    }
  }

  try {
    const room = await prisma.coopStreamRoom.findUnique({
      where: { key: roomKey },
      select: { userId: true },
    })
    if (!room) {
      return {
        ok: false,
        response: NextResponse.json({ error: "room introuvable" }, { status: 404 }),
      }
    }
    if (room.userId && room.userId !== userId) {
      return {
        ok: false,
        response: NextResponse.json({ error: "room inaccessible" }, { status: 403 }),
      }
    }
    if (!room.userId) {
      await prisma.coopStreamRoom.update({
        where: { key: roomKey },
        data: { userId },
      })
    }
    return { ok: true, userId }
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "DB indisponible (migrations manquantes ?)" },
        { status: 503 },
      ),
    }
  }
}
