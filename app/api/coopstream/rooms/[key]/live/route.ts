import { NextRequest, NextResponse } from "next/server"

import { requireRoomOwner } from "@/lib/regie/admin-auth"
import {
  addManualMarker,
  applyStreamOffline,
  applyStreamOnline,
  cancelEvent,
  getRegieSnapshot,
  reconcileWithHelix,
  scheduleEvent,
  setEventSubStatus,
  setTemplateEnabled,
  previewTemplateNow,
  startSimulation,
  stopSimulation,
  triggerEventNow,
} from "@/lib/regie/engine"
import { exportLiveJournal } from "@/lib/regie/journal"
import { savePromoDisplay } from "@/lib/regie/legacy-promo"
import { isRegieEventSubStatus } from "@/lib/regie/types"
import { parseOffsetMs, parseRfc3339Ms } from "@/lib/regie/time"
import { sanitizeTemplateId } from "@/lib/regie/ids"
import { regieReadErrorResponse, regieWriteErrorResponse } from "@/lib/regie/http"

const EMPTY_SNAPSHOT = {
  serverTime: 0,
  twitchLive: false,
  session: null,
  eventsubStatus: null,
  templates: [],
  program: [],
  events: [],
  journal: [],
  overlays: { connected: false, lastPingAt: null, overlays: [], wheel: null },
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ key: string }> },
) {
  const { key } = await context.params
  const roomKey = (key ?? "").trim()
  if (!roomKey) {
    return NextResponse.json({ error: "key requis" }, { status: 400 })
  }
  const owner = await requireRoomOwner(req, roomKey)
  if (!owner.ok) return owner.response

  try {
    if (req.nextUrl.searchParams.get("export") === "journal") {
      const journal = await exportLiveJournal(roomKey)
      return new NextResponse(JSON.stringify(journal, null, 2), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="coopstream-live-journal-${roomKey}.json"`,
          "Cache-Control": "no-store",
        },
      })
    }
    const snapshot = await getRegieSnapshot(roomKey)
    return NextResponse.json(snapshot, {
      headers: { "Cache-Control": "no-store" },
    })
  } catch (error) {
    return regieReadErrorResponse(
      { ...EMPTY_SNAPSHOT, serverTime: Date.now() },
      error,
    )
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ key: string }> },
) {
  const { key } = await context.params
  const roomKey = (key ?? "").trim()
  if (!roomKey) {
    return NextResponse.json({ error: "key requis" }, { status: 400 })
  }
  const owner = await requireRoomOwner(req, roomKey)
  if (!owner.ok) return owner.response

  let body: Record<string, unknown>
  try {
    body = (await req.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: "json invalide" }, { status: 400 })
  }

  const action = typeof body.action === "string" ? body.action : ""

  try {
    switch (action) {
      case "simulate-start": {
        const session = await startSimulation(roomKey, {
          category: typeof body.category === "string" ? body.category : null,
          title: typeof body.title === "string" ? body.title : null,
        })
        return NextResponse.json({ ok: true, session })
      }
      case "simulate-stop": {
        await stopSimulation(roomKey)
        return NextResponse.json({ ok: true })
      }
      case "schedule": {
        const offsetMs = parseOffsetMs(body.offset ?? body.offsetMs)
        if (offsetMs == null) {
          return NextResponse.json(
            { error: "offset invalide (attendu HH:MM:SS)" },
            { status: 400 },
          )
        }
        const title = typeof body.title === "string" ? body.title.trim() : ""
        const kindHint = body.kind === "promo" ? "promo" : "toast"
        if (!title && kindHint !== "promo") {
          return NextResponse.json({ error: "titre requis" }, { status: 400 })
        }
        const intervalMs =
          body.intervalMs == null && body.interval == null
            ? null
            : parseOffsetMs(body.interval ?? body.intervalMs)
        if ((body.intervalMs != null || body.interval != null) && intervalMs == null) {
          return NextResponse.json(
            { error: "intervalle invalide (attendu HH:MM:SS)" },
            { status: 400 },
          )
        }
        const kind = body.kind === "promo" ? "promo" : "toast"
        const template = await scheduleEvent(roomKey, {
          templateId:
            typeof body.templateId === "string" ? body.templateId : undefined,
          offsetMs,
          toastType: typeof body.toastType === "string" ? body.toastType : "info",
          title: title || (kind === "promo" ? "Promo" : ""),
          message: typeof body.message === "string" ? body.message : "",
          messages: body.messages,
          durationMs:
            typeof body.durationMs === "number" ? body.durationMs : undefined,
          source: body.source === "simulation" ? "simulation" : "twitch",
          kind,
          enabled: body.enabled !== false,
          intervalMs,
        })
        return NextResponse.json({ ok: true, template })
      }
      case "promo-display": {
        await savePromoDisplay(roomKey, {
          link: body.link,
          cta: body.cta,
        })
        return NextResponse.json({ ok: true })
      }
      case "enable":
      case "disable": {
        const templateId = sanitizeTemplateId(body.templateId)
        if (!templateId) {
          return NextResponse.json({ error: "templateId requis" }, { status: 400 })
        }
        const template = await setTemplateEnabled(
          roomKey,
          templateId,
          action === "enable",
          body.source === "simulation" ? "simulation" : "twitch",
        )
        return NextResponse.json({ ok: true, template })
      }
      case "trigger": {
        const templateId = sanitizeTemplateId(body.templateId)
        if (!templateId) {
          return NextResponse.json({ error: "templateId requis" }, { status: 400 })
        }
        const event = await triggerEventNow(roomKey, templateId)
        return NextResponse.json({ ok: true, event })
      }
      case "preview": {
        const templateId = sanitizeTemplateId(body.templateId)
        if (!templateId) {
          return NextResponse.json({ error: "templateId requis" }, { status: 400 })
        }
        const cue = await previewTemplateNow(roomKey, templateId)
        return NextResponse.json({ ok: true, cue })
      }
      case "cancel": {
        const templateId = sanitizeTemplateId(body.templateId)
        if (!templateId) {
          return NextResponse.json({ error: "templateId requis" }, { status: 400 })
        }
        await cancelEvent(
          roomKey,
          templateId,
          body.source === "simulation" ? "simulation" : "twitch",
        )
        return NextResponse.json({ ok: true })
      }
      case "reconcile": {
        await reconcileWithHelix(roomKey, Date.now(), { force: true })
        const snapshot = await getRegieSnapshot(roomKey)
        return NextResponse.json({ ok: true, snapshot })
      }
      case "eventsub-status": {
        if (!isRegieEventSubStatus(body.status)) {
          return NextResponse.json({ error: "status invalide" }, { status: 400 })
        }
        await setEventSubStatus(roomKey, body.status)
        if (body.status === "subscribed" || body.status === "reconnecting") {
          await reconcileWithHelix(roomKey, Date.now(), { force: true })
        }
        return NextResponse.json({ ok: true })
      }
      case "stream-online": {
        const startedAt =
          typeof body.startedAt === "number"
            ? body.startedAt
            : parseRfc3339Ms(body.startedAt) ?? Date.now()
        const session = await applyStreamOnline(roomKey, {
          twitchStreamId:
            typeof body.twitchStreamId === "string" ? body.twitchStreamId : null,
          startedAt,
          category: typeof body.category === "string" ? body.category : null,
          title: typeof body.title === "string" ? body.title : null,
        })
        await reconcileWithHelix(roomKey, Date.now(), { force: true })
        return NextResponse.json({ ok: true, session })
      }
      case "stream-offline": {
        await applyStreamOffline(roomKey)
        await reconcileWithHelix(roomKey, Date.now(), { force: true })
        return NextResponse.json({ ok: true })
      }
      case "marker": {
        const marker = await addManualMarker(roomKey, {
          text: typeof body.text === "string" ? body.text : "Marqueur",
          id: typeof body.id === "string" ? body.id : undefined,
        })
        return NextResponse.json({ ok: true, marker })
      }
      case "export-journal": {
        const journal = await exportLiveJournal(roomKey, {
          includeTest: body.includeTest === true,
        })
        return NextResponse.json({ ok: true, journal })
      }
      default:
        return NextResponse.json({ error: "action invalide" }, { status: 400 })
    }
  } catch (error) {
    if (error instanceof Error && error.message) {
      if (
        error.message.includes("live") ||
        error.message.includes("Événement") ||
        error.message.includes("Aucun")
      ) {
        return NextResponse.json({ error: error.message }, { status: 409 })
      }
    }
    return regieWriteErrorResponse(error)
  }
}
