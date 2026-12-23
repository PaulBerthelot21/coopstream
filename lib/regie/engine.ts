import { getHeartbeatStatus } from "@/lib/overlay/heartbeat-server"
import { fetchHelixLiveForRoom } from "@/lib/regie/helix"
import { newSessionId, newTemplateId, regieEventId, sanitizeTemplateId } from "@/lib/regie/ids"
import {
  claimFire,
  createEventIfAbsent,
  createSession,
  deleteTemplate,
  findSessionByTwitchStreamId,
  getEvent,
  getLiveSession,
  getRuntime,
  listSessionEvents,
  listTemplates,
  markStatus,
  patchRuntime,
  updateScheduledEvent,
  updateSession,
  upsertTemplate,
} from "@/lib/regie/store"
import {
  clampDurationMs,
  REGIE_HELIX_THROTTLE_MS,
  REGIE_STALE_GRACE_MS,
  sanitizeText,
  sanitizeToastType,
  type RegieEvent,
  type RegieSession,
  type RegieTemplate,
  type RegieToastPayload,
  type StreamOnlineInput,
} from "@/lib/regie/types"

function toastWindowMs(durationMs: number) {
  return durationMs + REGIE_STALE_GRACE_MS
}

function isToastFresh(event: RegieEvent, now: number) {
  if (event.status !== "fired" || event.firedAt == null) return false
  return now <= event.firedAt + toastWindowMs(event.durationMs)
}

async function bindTemplatesToSession(
  roomKey: string,
  session: RegieSession,
  now: number,
) {
  const templates = await listTemplates(roomKey)
  for (const template of templates) {
    const dueAt = session.startedAt + template.offsetMs
    const event: RegieEvent = {
      id: regieEventId(session.id, template.templateId),
      sessionId: session.id,
      templateId: template.templateId,
      offsetMs: template.offsetMs,
      toastType: template.toastType,
      title: template.title,
      message: template.message,
      durationMs: template.durationMs,
      status: "scheduled",
      dueAt,
      firedAt: null,
      ackedAt: null,
    }
    const stored = await createEventIfAbsent(roomKey, event)
    if (stored.status === "scheduled") {
      await updateScheduledEvent(stored.id, {
        offsetMs: template.offsetMs,
        toastType: template.toastType,
        title: template.title,
        message: template.message,
        durationMs: template.durationMs,
        dueAt,
      })
    }
  }
  await expireAndFire(session, now)
}

async function expireAndFire(session: RegieSession, now: number) {
  const events = await listSessionEvents(session.id)
  for (const event of events) {
    if (event.status === "fired" && !isToastFresh(event, now)) {
      await markStatus(event.id, "fired", "stale")
      continue
    }
    if (event.status !== "scheduled") continue
    if (now < event.dueAt) continue
    const lateBy = now - event.dueAt
    if (lateBy > toastWindowMs(event.durationMs)) {
      await markStatus(event.id, "scheduled", "stale")
      continue
    }
    await claimFire(event.id, now)
  }
}

async function endLiveSession(session: RegieSession, now: number) {
  const events = await listSessionEvents(session.id)
  for (const event of events) {
    if (event.status === "fired") {
      await markStatus(event.id, "fired", "stale")
    }
  }
  await updateSession(session.id, { status: "offline", endedAt: now })
}

export async function applyStreamOnline(
  roomKey: string,
  input: StreamOnlineInput,
  now = Date.now(),
): Promise<RegieSession> {
  const current = await getLiveSession(roomKey)
  if (current?.source === "simulation") return current

  const twitchStreamId = input.twitchStreamId?.trim() || null
  if (twitchStreamId) {
    const existing = await findSessionByTwitchStreamId(roomKey, twitchStreamId)
    if (existing) {
      if (existing.status === "offline") {
        await updateSession(existing.id, {
          status: "live",
          endedAt: null,
          startedAt: input.startedAt,
          category: input.category ?? existing.category,
          title: input.title ?? existing.title,
        })
      } else {
        await updateSession(existing.id, {
          startedAt: input.startedAt,
          category: input.category ?? existing.category,
          title: input.title ?? existing.title,
        })
      }
      const live = (await getLiveSession(roomKey)) ?? existing
      await bindTemplatesToSession(roomKey, { ...live, status: "live" }, now)
      return (await getLiveSession(roomKey)) ?? live
    }
  }

  if (current && current.source === "twitch") {
    const sameStart = Math.abs(current.startedAt - input.startedAt) < 2_000
    const sameStream =
      twitchStreamId && current.twitchStreamId === twitchStreamId
    if (sameStart || sameStream) {
      await updateSession(current.id, {
        twitchStreamId: twitchStreamId ?? current.twitchStreamId,
        startedAt: input.startedAt,
        category: input.category ?? current.category,
        title: input.title ?? current.title,
      })
      const live = (await getLiveSession(roomKey)) ?? current
      await bindTemplatesToSession(roomKey, live, now)
      return (await getLiveSession(roomKey)) ?? live
    }
    await endLiveSession(current, now)
  }

  const session: RegieSession = {
    id: newSessionId("twitch"),
    roomKey,
    source: "twitch",
    twitchStreamId,
    startedAt: input.startedAt,
    endedAt: null,
    status: "live",
    category: input.category ?? null,
    title: input.title ?? null,
    eventsubStatus: null,
  }
  const created = await createSession(session)
  await bindTemplatesToSession(roomKey, created, now)
  return created
}

export async function applyStreamOffline(
  roomKey: string,
  now = Date.now(),
): Promise<void> {
  const current = await getLiveSession(roomKey)
  if (!current) return
  if (current.source === "simulation") return
  await endLiveSession(current, now)
}

export async function startSimulation(
  roomKey: string,
  input: { category?: string | null; title?: string | null; startedAt?: number },
  now = Date.now(),
): Promise<RegieSession> {
  const current = await getLiveSession(roomKey)
  if (current?.source === "twitch") {
    throw new Error("Un live Twitch est déjà en cours.")
  }
  if (current?.source === "simulation") {
    await updateSession(current.id, {
      category: input.category ?? current.category,
      title: input.title ?? current.title,
    })
    const live = (await getLiveSession(roomKey)) ?? current
    await bindTemplatesToSession(roomKey, live, now)
    return live
  }

  const session: RegieSession = {
    id: newSessionId("simulation"),
    roomKey,
    source: "simulation",
    twitchStreamId: null,
    startedAt: input.startedAt ?? now,
    endedAt: null,
    status: "live",
    category: input.category?.trim() || "Simulation",
    title: input.title?.trim() || "Session simulée",
    eventsubStatus: null,
  }
  const created = await createSession(session)
  await bindTemplatesToSession(roomKey, created, now)
  return created
}

export async function stopSimulation(
  roomKey: string,
  now = Date.now(),
): Promise<void> {
  const current = await getLiveSession(roomKey)
  if (!current || current.source !== "simulation") return
  await endLiveSession(current, now)
}

export async function scheduleEvent(
  roomKey: string,
  input: {
    templateId?: string
    offsetMs: number
    toastType?: string
    title: string
    message?: string
    durationMs?: number
  },
  now = Date.now(),
): Promise<RegieTemplate> {
  const templateId =
    sanitizeTemplateId(input.templateId) ?? newTemplateId()
  const template: RegieTemplate = {
    templateId,
    offsetMs: input.offsetMs,
    toastType: sanitizeToastType(input.toastType),
    title: sanitizeText(input.title, 80) || "Toast",
    message: sanitizeText(input.message ?? "", 240),
    durationMs: clampDurationMs(input.durationMs),
  }
  await upsertTemplate(roomKey, template)

  const session = await getLiveSession(roomKey)
  if (session) {
    await bindTemplatesToSession(roomKey, session, now)
  }
  return template
}

export async function cancelEvent(
  roomKey: string,
  templateId: string,
): Promise<void> {
  const session = await getLiveSession(roomKey)
  if (session) {
    const id = regieEventId(session.id, templateId)
    const event = await getEvent(id)
    if (event && (event.status === "scheduled" || event.status === "fired")) {
      await markStatus(id, ["scheduled", "fired"], "cancelled")
    }
  }
  await deleteTemplate(roomKey, templateId)
}

export async function triggerEventNow(
  roomKey: string,
  templateId: string,
  now = Date.now(),
): Promise<RegieEvent> {
  const session = await getLiveSession(roomKey)
  if (!session) {
    throw new Error("Aucun live en cours.")
  }
  const templates = await listTemplates(roomKey)
  const template = templates.find((item) => item.templateId === templateId)
  if (!template) throw new Error("Événement introuvable.")

  await bindTemplatesToSession(roomKey, session, now)
  const id = regieEventId(session.id, templateId)
  const event = await getEvent(id)
  if (!event) throw new Error("Événement introuvable.")
  if (event.status === "fired" || event.status === "acked") return event
  if (event.status === "cancelled" || event.status === "stale") {
    throw new Error("Événement déjà clos.")
  }
  await claimFire(id, now)
  const fired = await getEvent(id)
  if (!fired) throw new Error("Événement introuvable.")
  return fired
}

export async function reconcileWithHelix(
  roomKey: string,
  now = Date.now(),
  opts?: { force?: boolean },
): Promise<void> {
  const current = await getLiveSession(roomKey)
  if (current?.source === "simulation") return

  const runtime = await getRuntime(roomKey)
  if (
    !opts?.force &&
    runtime.lastHelixAt != null &&
    now - runtime.lastHelixAt < REGIE_HELIX_THROTTLE_MS
  ) {
    return
  }

  const helix = await fetchHelixLiveForRoom(roomKey)
  await patchRuntime(roomKey, { lastHelixAt: now })
  if (!helix.ok) return

  if (helix.live) {
    await applyStreamOnline(
      roomKey,
      {
        twitchStreamId: helix.live.twitchStreamId,
        startedAt: helix.live.startedAt,
        category: helix.live.category,
        title: helix.live.title,
      },
      now,
    )
    const live = await getLiveSession(roomKey)
    if (live) {
      await updateSession(live.id, { lastReconciledAt: now })
    }
    return
  }

  if (current?.source === "twitch") {
    await applyStreamOffline(roomKey, now)
  }
}

export async function tickRoom(
  roomKey: string,
  now = Date.now(),
  opts?: { reconcile?: boolean; forceHelix?: boolean },
): Promise<void> {
  if (opts?.reconcile !== false) {
    try {
      await reconcileWithHelix(roomKey, now, { force: opts?.forceHelix })
    } catch {
      // Helix indisponible : on continue avec l’état persisté.
    }
  }
  const session = await getLiveSession(roomKey)
  if (!session) return
  await bindTemplatesToSession(roomKey, session, now)
}

export async function getPendingToast(
  roomKey: string,
  now = Date.now(),
): Promise<RegieToastPayload | null> {
  await tickRoom(roomKey, now, { reconcile: true })
  const session = await getLiveSession(roomKey)
  if (!session) return null
  const events = await listSessionEvents(session.id)
  const pending = events
    .filter((event) => isToastFresh(event, now))
    .sort((a, b) => (a.firedAt ?? 0) - (b.firedAt ?? 0))[0]
  if (!pending || pending.firedAt == null) return null
  return {
    id: pending.id,
    sessionId: pending.sessionId,
    templateId: pending.templateId,
    toastType: pending.toastType,
    title: pending.title,
    message: pending.message,
    durationMs: pending.durationMs,
    firedAt: pending.firedAt,
  }
}

export async function ackToast(
  roomKey: string,
  eventId: string,
  now = Date.now(),
): Promise<{ ok: boolean; already?: boolean }> {
  const event = await getEvent(eventId)
  if (!event) return { ok: false }
  const session = await getLiveSession(roomKey)
  if (!session || event.sessionId !== session.id) {
    if (event.status === "acked") return { ok: true, already: true }
    return { ok: false }
  }
  if (event.status === "acked") return { ok: true, already: true }
  if (event.status === "stale" || event.status === "cancelled") {
    return { ok: false }
  }
  if (event.status !== "fired") return { ok: false }
  if (!isToastFresh(event, now)) {
    await markStatus(event.id, "fired", "stale")
    return { ok: false }
  }
  const acked = await markStatus(event.id, "fired", "acked", { ackedAt: now })
  if (!acked) {
    const again = await getEvent(eventId)
    if (again?.status === "acked") return { ok: true, already: true }
    return { ok: false }
  }
  return { ok: true }
}

export async function setEventSubStatus(
  roomKey: string,
  status: string,
  now = Date.now(),
) {
  await patchRuntime(roomKey, {
    eventsubStatus: status,
    lastEventsubAt: now,
  })
  const session = await getLiveSession(roomKey)
  if (session) {
    await updateSession(session.id, { eventsubStatus: status })
  }
}

export async function getRegieSnapshot(roomKey: string, now = Date.now()) {
  await tickRoom(roomKey, now, { reconcile: true })
  const session = await getLiveSession(roomKey)
  const templates = await listTemplates(roomKey)
  const events = session ? await listSessionEvents(session.id) : []
  const runtime = await getRuntime(roomKey)
  let overlays: Awaited<ReturnType<typeof getHeartbeatStatus>> | null = null
  try {
    overlays = await getHeartbeatStatus(roomKey, now)
  } catch {
    overlays = null
  }

  return {
    serverTime: now,
    twitchLive: session?.status === "live",
    session: session
      ? {
          id: session.id,
          source: session.source,
          startedAt: session.startedAt,
          elapsedMs: Math.max(0, now - session.startedAt),
          category: session.category,
          title: session.title,
          twitchStreamId: session.twitchStreamId,
          eventsubStatus: session.eventsubStatus ?? runtime.eventsubStatus,
        }
      : null,
    eventsubStatus: runtime.eventsubStatus,
    templates,
    events,
    overlays: overlays
      ? {
          connected: overlays.connected,
          lastPingAt: overlays.lastPingAt,
          overlays: overlays.overlays,
          wheel: overlays.wheel,
        }
      : { connected: false, lastPingAt: null, overlays: [], wheel: null },
  }
}
