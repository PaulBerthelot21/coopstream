import { NextRequest, NextResponse } from "next/server"

import {
  GAGE_DONE_VISIBLE_MS,
  normalizeGageStatus,
  type GageSnapshot,
  type GageState,
} from "@/lib/overlay/gage"
import { prisma } from "@/lib/prisma"
import { requireRoomKey } from "@/lib/overlay/room-auth"
import { safeRecordJournalEvent } from "@/lib/regie/journal"

type Row = {
  id: string
  text: string
  status: string
  drawnAt: Date | null
  doneAt: Date | null
}

const SELECT = {
  id: true,
  text: true,
  status: true,
  drawnAt: true,
  doneAt: true,
} as const

const EMPTY: GageSnapshot = {
  pending: null,
  recentlyDone: null,
  doneCount: 0,
  totalCount: 0,
}

function toState(row: Row): GageState {
  return {
    id: row.id,
    text: row.text,
    status: normalizeGageStatus(row.status),
    drawnAt: row.drawnAt ? row.drawnAt.getTime() : null,
    doneAt: row.doneAt ? row.doneAt.getTime() : null,
  }
}

async function buildSnapshot(roomId: string): Promise<GageSnapshot> {
  const [pending, lastDone, doneCount, totalCount] = await Promise.all([
    prisma.wheelTextChallenge.findFirst({
      where: { roomId, status: "PENDING" },
      orderBy: { drawnAt: "desc" },
      select: SELECT,
    }),
    prisma.wheelTextChallenge.findFirst({
      where: { roomId, status: "DONE" },
      orderBy: { doneAt: "desc" },
      select: SELECT,
    }),
    prisma.wheelTextChallenge.count({ where: { roomId, status: "DONE" } }),
    prisma.wheelTextChallenge.count({ where: { roomId } }),
  ])

  const done = lastDone ? toState(lastDone) : null
  const recentlyDone =
    done?.doneAt != null && Date.now() - done.doneAt <= GAGE_DONE_VISIBLE_MS
      ? done
      : null

  return {
    pending: pending ? toState(pending) : null,
    recentlyDone,
    doneCount,
    totalCount,
  }
}

/** État du gage en cours pour la room (overlay défis, /remote, admin). */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ key: string }> },
) {
  const params = await context.params
  const key = (params.key ?? "").trim()
  if (!key) return NextResponse.json(EMPTY)

  try {
    const room = await prisma.coopStreamRoom.findUnique({
      where: { key },
      select: { id: true },
    })
    if (!room) return NextResponse.json(EMPTY)
    return NextResponse.json(await buildSnapshot(room.id))
  } catch {
    return NextResponse.json({ error: "DB indisponible" }, { status: 503 })
  }
}

const GAGE_ACTIONS = ["done", "cancel", "restore", "reset"] as const
type GageAction = (typeof GAGE_ACTIONS)[number]

function isGageAction(value: unknown): value is GageAction {
  return typeof value === "string" && (GAGE_ACTIONS as readonly string[]).includes(value)
}

/**
 * Cycle des gages :
 * - `done` / `cancel` : gage en attente → Fait ou Disponible
 * - `restore` : un gage Fait redevient Disponible
 * - `reset` : annule le gage en attente et remet tous les gages Disponibles
 *   (textes et historique conservés, aucun tirage)
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ key: string }> },
) {
  const params = await context.params
  const authResult = await requireRoomKey(params.key)
  if (!authResult.ok) return authResult.response

  let body: { action?: unknown; id?: unknown }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return NextResponse.json({ error: "json invalide" }, { status: 400 })
  }

  const action = body.action
  if (!isGageAction(action)) {
    return NextResponse.json({ error: "action invalide" }, { status: 400 })
  }
  const id =
    typeof body.id === "string" && body.id.trim() ? body.id.trim() : undefined

  if (action === "restore" && !id) {
    return NextResponse.json({ error: "id requis" }, { status: 400 })
  }

  try {
    const room = await prisma.coopStreamRoom.findUnique({
      where: { key: authResult.key },
      select: { id: true },
    })
    if (!room) {
      return NextResponse.json({ error: "room introuvable" }, { status: 404 })
    }

    if (action === "reset") {
      await prisma.wheelTextChallenge.updateMany({
        where: { roomId: room.id },
        data: { status: "IDLE", drawnAt: null, doneAt: null },
      })
    } else if (action === "restore") {
      const result = await prisma.wheelTextChallenge.updateMany({
        where: { roomId: room.id, id, status: "DONE" },
        data: { status: "IDLE", drawnAt: null, doneAt: null },
      })
      if (result.count === 0) {
        return NextResponse.json(
          { error: "gage introuvable ou pas encore fait", ...(await buildSnapshot(room.id)) },
          { status: 409 },
        )
      }
    } else {
      const result = await prisma.wheelTextChallenge.updateMany({
        where: { roomId: room.id, status: "PENDING", ...(id ? { id } : {}) },
        data:
          action === "done"
            ? { status: "DONE", doneAt: new Date() }
            : { status: "IDLE", drawnAt: null, doneAt: null },
      })

      if (result.count === 0) {
        return NextResponse.json(
          { error: "aucun gage en attente", ...(await buildSnapshot(room.id)) },
          { status: 409 },
        )
      }
    }

    await safeRecordJournalEvent(authResult.key, {
      id: `gage-${action}-${id ?? "all"}-${Date.now()}`,
      type: "gage",
      payload: { action, id: id ?? null },
    })

    return NextResponse.json({ ok: true, ...(await buildSnapshot(room.id)) })
  } catch {
    return NextResponse.json({ error: "DB indisponible" }, { status: 503 })
  }
}
