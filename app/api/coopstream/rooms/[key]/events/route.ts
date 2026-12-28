import { NextRequest, NextResponse } from "next/server"

import { extractSessionUserEmail, extractSessionUserId } from "@/lib/auth-session"
import { auth } from "@/lib/auth"
import {
  clampPromoTiming,
  parsePromoMessages,
  serializePromoMessages,
} from "@/lib/overlay/promo"
import { prisma } from "@/lib/prisma"

function safeNumber(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value
  if (typeof value === "string") {
    const n = Number(value)
    return Number.isFinite(n) ? n : 0
  }
  return 0
}

function safeDateFromMs(value: unknown): Date {
  const ms =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number(value)
        : NaN
  const d = new Date(ms)
  return Number.isFinite(d.getTime()) ? d : new Date()
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object") return null
  return value as Record<string, unknown>
}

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

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ key: string }> },
) {
  const params = await context.params
  const coopstreamKey = (params.key ?? "").trim()
  if (!coopstreamKey) {
    return NextResponse.json({ error: "key requis" }, { status: 400 })
  }

  let body: unknown = null
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "body invalide" }, { status: 400 })
  }

  const event = asRecord(body)
  const type = typeof event?.type === "string" ? event.type : null
  const payload = asRecord(event?.payload) ?? {}

  if (
    !type ||
    ![
      "UPSERT_CHALLENGE",
      "DELETE_CHALLENGE",
      "SELECT_CHALLENGE",
      "UPDATE_PROGRESS",
      "TRIGGER_REWARD",
      "UPSERT_FOLLOWER_GOAL",
      "UPSERT_SOCIAL_LINKS",
      "UPSERT_PROMO",
    ].includes(type)
  ) {
    return NextResponse.json({ error: "type d'event invalide" }, { status: 400 })
  }

  try {
    const session = await auth.api.getSession({ headers: req.headers })
    const userId = await getUserIdFromSession(session)

    if (!userId) {
      return NextResponse.json({ error: "auth requis" }, { status: 401 })
    }

    const existingRoom = await prisma.coopStreamRoom.findUnique({
      where: { key: coopstreamKey },
      select: { id: true, userId: true, promoMigrated: true },
    })

    let roomId: string

    if (existingRoom) {
      if (existingRoom.userId && existingRoom.userId !== userId) {
        return NextResponse.json({ error: "room inaccessible" }, { status: 403 })
      }

      roomId = existingRoom.id

      // Permet de "rattacher" les anciennes rooms (déjà en prod) sans userId.
      if (!existingRoom.userId) {
        await prisma.coopStreamRoom.update({
          where: { id: existingRoom.id },
          data: { userId },
          select: { id: true },
        })
      }
    } else {
      const created = await prisma.coopStreamRoom.create({
        data: { key: coopstreamKey, userId },
        select: { id: true },
      })
      roomId = created.id
    }

    switch (type) {
      case "UPSERT_CHALLENGE": {
        const ch = asRecord(payload.challenge)
        const externalId = typeof ch?.id === "string" ? ch.id : ""
        if (!externalId) {
          return NextResponse.json({ error: "challenge.id requis" }, { status: 400 })
        }

        const updatedAt = safeDateFromMs(ch?.updatedAt)

        await prisma.coopStreamChallenge.upsert({
          where: {
            roomId_externalId: {
              roomId,
              externalId,
            },
          },
          create: {
            roomId,
            externalId,
            title: typeof ch?.title === "string" ? ch.title : "—",
            description: typeof ch?.description === "string" ? ch.description : null,
            reward: typeof ch?.reward === "string" ? ch.reward : null,
            current:
              typeof ch?.current === "number" ? ch.current : null,
            target:
              typeof ch?.target === "number" ? ch.target : null,
            unit: typeof ch?.unit === "string" ? ch.unit : null,
            skinImageUrl:
              typeof ch?.skinImageUrl === "string" ? ch.skinImageUrl : null,
            clientUpdatedAt: updatedAt,
          },
          update: {
            title: typeof ch?.title === "string" ? ch.title : "—",
            description: typeof ch?.description === "string" ? ch.description : null,
            reward: typeof ch?.reward === "string" ? ch.reward : null,
            current:
              typeof ch?.current === "number" ? ch.current : null,
            target:
              typeof ch?.target === "number" ? ch.target : null,
            unit: typeof ch?.unit === "string" ? ch.unit : null,
            skinImageUrl:
              typeof ch?.skinImageUrl === "string" ? ch.skinImageUrl : null,
            clientUpdatedAt: updatedAt,
          },
        })

        return NextResponse.json({ ok: true })
      }

      case "DELETE_CHALLENGE": {
        const externalId = typeof payload?.id === "string" ? payload.id : null
        if (!externalId) {
          return NextResponse.json({ error: "id requis" }, { status: 400 })
        }

        await prisma.coopStreamChallenge.deleteMany({
          where: { roomId, externalId },
        })

        await prisma.coopStreamRoom.updateMany({
          where: { id: roomId, selectedChallengeExternalId: externalId },
          data: { selectedChallengeExternalId: null },
        })

        return NextResponse.json({ ok: true })
      }

      case "SELECT_CHALLENGE": {
        const externalId = payload?.id
        const next =
          typeof externalId === "string"
            ? externalId
            : null
        await prisma.coopStreamRoom.update({
          where: { id: roomId },
          data: { selectedChallengeExternalId: next },
        })
        return NextResponse.json({ ok: true })
      }

      case "UPDATE_PROGRESS": {
        const externalId = typeof payload?.id === "string" ? payload.id : null
        if (!externalId) {
          return NextResponse.json({ error: "id requis" }, { status: 400 })
        }
        const nextCurrent = safeNumber(payload?.current)

        await prisma.coopStreamChallenge.update({
          where: {
            roomId_externalId: {
              roomId,
              externalId,
            },
          },
          data: {
            current: nextCurrent,
            clientUpdatedAt: new Date(),
          },
        })

        return NextResponse.json({ ok: true })
      }

      case "TRIGGER_REWARD": {
        const text = typeof payload?.text === "string" ? payload.text : ""
        await prisma.coopStreamRoom.update({
          where: { id: roomId },
          data: { lastRewardText: text, lastRewardAt: new Date() },
        })
        return NextResponse.json({ ok: true })
      }

      case "UPSERT_FOLLOWER_GOAL": {
        const title =
          typeof payload?.title === "string"
            ? payload.title.trim()
            : ""
        const target =
          typeof payload?.target === "number" && Number.isFinite(payload.target)
            ? payload.target
            : null
        const unit =
          typeof payload?.unit === "string" ? payload.unit.trim() : undefined

        // On autorise : soit un goal complet (title + target), soit un "reset" en envoyant des valeurs vides.
        await prisma.coopStreamRoom.update({
          where: { id: roomId },
          data: {
            followerGoalTitle: title || null,
            followerGoalTarget: target ?? null,
            followerGoalUnit: unit || null,
          },
        })

        return NextResponse.json({ ok: true })
      }

      case "UPSERT_SOCIAL_LINKS": {
        const youtube =
          typeof payload?.youtube === "string" ? payload.youtube.trim() : ""
        const tiktok =
          typeof payload?.tiktok === "string" ? payload.tiktok.trim() : ""
        const instagram =
          typeof payload?.instagram === "string" ? payload.instagram.trim() : ""
        const website =
          typeof payload?.website === "string" ? payload.website.trim() : undefined

        await prisma.coopStreamRoom.update({
          where: { id: roomId },
          data: {
            socialYoutube: youtube || null,
            socialTiktok: tiktok || null,
            socialInstagram: instagram || null,
            ...(website !== undefined ? { socialWebsite: website || null } : {}),
          },
        })

        return NextResponse.json({ ok: true })
      }

      case "UPSERT_PROMO": {
        if (typeof payload?.enabled !== "boolean") {
          return NextResponse.json(
            { error: "enabled (boolean) requis" },
            { status: 400 },
          )
        }

        const messages = parsePromoMessages(
          payload.messages !== undefined ? payload.messages : payload.message,
        )
        const link =
          typeof payload?.link === "string" ? payload.link.trim() : ""
        const cta =
          typeof payload?.cta === "string" ? payload.cta.trim() : ""
        const { intervalMs, durationMs } = clampPromoTiming({
          intervalMs:
            typeof payload?.intervalMs === "number" ? payload.intervalMs : null,
          durationMs:
            typeof payload?.durationMs === "number" ? payload.durationMs : null,
        })

        await prisma.coopStreamRoom.update({
          where: { id: roomId },
          data: {
            promoEnabled: existingRoom?.promoMigrated ? false : payload.enabled,
            promoMessage: serializePromoMessages(messages),
            promoLink: link || null,
            promoCta: cta || null,
            promoIntervalMs: intervalMs,
            promoDurationMs: durationMs,
          },
        })

        return NextResponse.json({ ok: true })
      }
    }

    return NextResponse.json({ ok: true })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error("POST /api/coopstream/rooms/[key]/events failed:", message)
    return NextResponse.json(
      { error: "DB indisponible (migrations manquantes ?)" },
      { status: 503 },
    )
  }
}

