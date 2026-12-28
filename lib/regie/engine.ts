import { getHeartbeatStatus } from "@/lib/overlay/heartbeat-server"
import {
  fetchHelixEventSubSubscriptions,
  fetchHelixLiveForRoom,
  type HelixReconcileResult,
  type HelixSubscriptionCheck,
} from "@/lib/regie/helix"
import {
  newMarkerId,
  newSessionId,
  newTemplateId,
  regieEventId,
  sanitizeTemplateId,
  twitchMessageKey,
} from "@/lib/regie/ids"
import {
  belongsToTemplate,
  listTemplateOccurrences,
  messageForOccurrence,
} from "@/lib/regie/occurrences"
import {
  clampPromoTiming,
  parsePromoMessages,
  serializePromoMessages,
} from "@/lib/overlay/promo"
import { recordJournalEvent, listJournalForAdmin } from "@/lib/regie/journal"
import {
  claimPlaying,
  claimQueue,
  clearPreviewCue,
  closeExtraLiveSessions,
  consumeRegieFailAfterDedupe,
  createEventIfAbsent,
  createSession,
  deleteTemplate,
  findSessionByTwitchStreamId,
  getEvent,
  getLatestSession,
  getLiveSession,
  getPlayingEvent,
  getPlayingEventForRoom,
  getPreviewCue,
  getRuntime,
  isRegieTxActive,
  listSessionEvents,
  listTemplates,
  markDisplayed,
  markPreviewDisplayed,
  markStatus,
  patchRuntime,
  rememberTwitchMessage,
  setPreviewCue,
  updateScheduledEvent,
  updateSession,
  upsertTemplate,
  withRegieRoomLock,
  type PreviewCue,
} from "@/lib/regie/store"
import {
  clampDurationMs,
  clampIntervalMs,
  normalizeTemplate,
  REGIE_EVENTSUB_STALE_MS,
  REGIE_HELIX_THROTTLE_MS,
  REGIE_STALE_GRACE_MS,
  REGIE_SUBSCRIPTION_CHECK_MS,
  sanitizeEventKind,
  sanitizeText,
  sanitizeToastType,
  type JournalEvent,
  type RegieEvent,
  type RegieSession,
  type RegieSessionSource,
  type RegieTemplate,
  type RegieToastPayload,
  type StreamEventMeta,
  type StreamOnlineInput,
} from "@/lib/regie/types"

function toastWindowMs(durationMs: number) {
  return durationMs + REGIE_STALE_GRACE_MS
}

function remainingMs(event: RegieEvent, now: number) {
  if (event.displayedAt == null) return event.durationMs
  return Math.max(0, event.displayedAt + event.durationMs - now)
}

function currentSource(session: RegieSession | null): RegieSessionSource {
  return session?.source === "simulation" ? "simulation" : "twitch"
}

function toastPayload(
  event: RegieEvent,
  now: number,
  source: RegieSessionSource,
): RegieToastPayload {
  return {
    id: event.id,
    sessionId: event.sessionId,
    templateId: event.templateId,
    toastType: event.toastType,
    title: event.title,
    message: event.message,
    durationMs: event.durationMs,
    kind: sanitizeEventKind(event.kind),
    source,
    firedAt: event.firedAt ?? event.playingAt ?? now,
    playingAt: event.playingAt ?? now,
    displayedAt: event.displayedAt,
    remainingMs: remainingMs(event, now),
  }
}

async function templatesForSession(
  roomKey: string,
  session: RegieSession,
): Promise<RegieTemplate[]> {
  if (session.source !== "simulation") {
    return listTemplates(roomKey, "twitch")
  }
  const twitch = await listTemplates(roomKey, "twitch")
  const simulation = await listTemplates(roomKey, "simulation")
  const byId = new Map<string, RegieTemplate>()
  for (const template of twitch) byId.set(template.templateId, template)
  for (const template of simulation) byId.set(template.templateId, template)
  return [...byId.values()]
}

function clampEventDuration(kind: string, durationMs: unknown, intervalMs: number | null) {
  if (kind === "promo") {
    return clampPromoTiming({
      durationMs: typeof durationMs === "number" ? durationMs : undefined,
      intervalMs: intervalMs ?? undefined,
    }).durationMs
  }
  return clampDurationMs(durationMs)
}

async function journalSession(
  roomKey: string,
  session: RegieSession,
  type: "start" | "end" | "game" | "event" | "marker",
  id: string,
  at: number,
  payload: Record<string, unknown>,
) {
  await recordJournalEvent(roomKey, {
    id,
    type,
    at,
    payload,
    sessionId: session.id,
    source: session.source,
    test: session.source === "simulation",
  })
}

async function bindTemplatesToSession(
  roomKey: string,
  session: RegieSession,
) {
  const templates = await templatesForSession(roomKey, session)
  const existing = await listSessionEvents(session.id)
  const expected = new Set<string>()

  for (const raw of templates) {
    const template = normalizeTemplate(raw)
    const occurrences = listTemplateOccurrences(template)
    if (!template.enabled) {
      for (const event of existing) {
        if (!belongsToTemplate(event.templateId, template.templateId)) continue
        if (event.status === "scheduled" || event.status === "queued") {
          await markStatus(event.id, [event.status], "cancelled")
        }
      }
      continue
    }

    for (const occurrence of occurrences) {
      expected.add(occurrence.eventKey)
      const dueAt = session.startedAt + occurrence.offsetMs
      const event: RegieEvent = {
        id: regieEventId(session.id, occurrence.eventKey),
        sessionId: session.id,
        templateId: occurrence.eventKey,
        offsetMs: occurrence.offsetMs,
        toastType: template.toastType,
        title: template.title,
        message: occurrence.message,
        durationMs: template.durationMs,
        kind: template.kind,
        status: "scheduled",
        dueAt,
        firedAt: null,
        queuedAt: null,
        playingAt: null,
        displayedAt: null,
        ackedAt: null,
      }
      const stored = await createEventIfAbsent(roomKey, event)
      if (stored.status === "scheduled") {
        await updateScheduledEvent(stored.id, {
          offsetMs: occurrence.offsetMs,
          toastType: template.toastType,
          title: template.title,
          message: occurrence.message,
          durationMs: template.durationMs,
          dueAt,
          kind: template.kind,
        })
      } else if (
        stored.status === "cancelled" &&
        stored.firedAt == null &&
        stored.displayedAt == null
      ) {
        await markStatus(stored.id, "cancelled", "scheduled")
        await updateScheduledEvent(stored.id, {
          offsetMs: occurrence.offsetMs,
          toastType: template.toastType,
          title: template.title,
          message: occurrence.message,
          durationMs: template.durationMs,
          dueAt,
          kind: template.kind,
        })
      }
    }
  }

  for (const event of existing) {
    if (event.status !== "scheduled" && event.status !== "queued") continue
    const templateId = event.templateId
    const stillExpected =
      expected.has(templateId) ||
      templates.some(
        (template) =>
          template.enabled &&
          belongsToTemplate(templateId, template.templateId) &&
          listTemplateOccurrences(normalizeTemplate(template)).some(
            (item) => item.eventKey === templateId,
          ),
      )
    if (!stillExpected) {
      await markStatus(event.id, [event.status], "cancelled")
    }
  }
}

async function enqueueDue(session: RegieSession, now: number) {
  const events = await listSessionEvents(session.id)
  const playingOrQueued = events.some(
    (event) => event.status === "playing" || event.status === "queued",
  )
  for (const event of events) {
    if (event.status !== "scheduled") continue
    if (now < event.dueAt) continue
    const lateBy = now - event.dueAt
    if (!playingOrQueued && lateBy > toastWindowMs(event.durationMs)) {
      await markStatus(event.id, "scheduled", "stale")
      continue
    }
    await claimQueue(event.id, now)
  }
}

async function completeDisplayedIfDue(session: RegieSession, now: number) {
  const playing = await getPlayingEvent(session.id)
  if (!playing || playing.displayedAt == null) return playing
  if (now < playing.displayedAt + playing.durationMs) return playing
  const acked = await markStatus(playing.id, "playing", "acked", {
    ackedAt: now,
  })
  if (acked) {
    await journalSession(
      session.roomKey,
      session,
      "event",
      `event-ack-${playing.id}`,
      now,
      {
        templateId: playing.templateId,
        title: playing.title,
        toastType: playing.toastType,
        phase: "acked",
      },
    )
  }
  return null
}

async function advanceQueue(session: RegieSession, now: number) {
  const stillPlaying = await completeDisplayedIfDue(session, now)
  if (stillPlaying) return

  const roomPlaying = await getPlayingEventForRoom(session.roomKey)
  if (roomPlaying) return

  const events = await listSessionEvents(session.id)
  const next = events
    .filter((event) => event.status === "queued")
    .sort(
      (a, b) =>
        (a.queuedAt ?? a.dueAt) - (b.queuedAt ?? b.dueAt) ||
        a.dueAt - b.dueAt ||
        a.id.localeCompare(b.id),
    )[0]
  if (!next) return
  const claimed = await claimPlaying(session.id, next.id, now)
  if (!claimed) return
  await journalSession(
    session.roomKey,
    session,
    "event",
    `event-play-${next.id}`,
    now,
    {
      templateId: next.templateId,
      title: next.title,
      toastType: next.toastType,
      phase: "playing",
    },
  )
}

async function expireAndAdvance(session: RegieSession, now: number) {
  await bindTemplatesToSession(session.roomKey, session)
  await enqueueDue(session, now)
  await advanceQueue(session, now)
}

async function endLiveSession(session: RegieSession, now: number) {
  const events = await listSessionEvents(session.id)
  for (const event of events) {
    if (
      event.status === "playing" ||
      event.status === "queued" ||
      event.status === "fired"
    ) {
      await markStatus(event.id, [event.status], "stale")
    }
  }
  await updateSession(session.id, { status: "offline", endedAt: now })
  await journalSession(
    session.roomKey,
    session,
    "end",
    `end-${session.id}`,
    now,
    { source: session.source, category: session.category },
  )
}

async function rememberAndOrder(
  roomKey: string,
  type: string,
  meta: StreamEventMeta | undefined,
  now: number,
): Promise<{ duplicate: boolean; stale: boolean; eventAt: number }> {
  const eventAt = meta?.eventAt && meta.eventAt > 0 ? meta.eventAt : now
  if (meta?.messageId?.trim()) {
    const messageId = twitchMessageKey(roomKey, meta.messageId, `${type}:${eventAt}`)
    const fresh = await rememberTwitchMessage(roomKey, messageId, type, eventAt)
    if (!fresh) return { duplicate: true, stale: false, eventAt }
    if (consumeRegieFailAfterDedupe()) {
      throw new Error("échec injecté après déduplication")
    }
  }

  const runtime = await getRuntime(roomKey)
  const last = runtime.lastTwitchEventAt
  if (last != null && eventAt < last) {
    return { duplicate: false, stale: true, eventAt }
  }
  await patchRuntime(roomKey, { lastTwitchEventAt: eventAt })
  return { duplicate: false, stale: false, eventAt }
}

async function ensureSingleLive(roomKey: string, keep: RegieSession, now: number) {
  await closeExtraLiveSessions(roomKey, keep.id, now)
}

async function applyStreamOnlineLocked(
  roomKey: string,
  input: StreamOnlineInput,
  now: number,
): Promise<RegieSession> {
  const fromHelix = Boolean(input.messageId?.startsWith("helix:"))
  const order = fromHelix
    ? {
        duplicate: false,
        stale: false,
        eventAt: input.eventAt ?? input.startedAt,
      }
    : await rememberAndOrder(
        roomKey,
        "stream.online",
        { messageId: input.messageId, eventAt: input.eventAt ?? now },
        now,
      )
  const current = await getLiveSession(roomKey)
  if (order.duplicate || order.stale) {
    if (current) return current
    const latest = await getLatestSession(roomKey)
    if (latest) return latest
  }

  const twitchStreamId = input.twitchStreamId?.trim() || null
  if (current?.source === "simulation") {
    if (twitchStreamId) {
      const ended = await findSessionByTwitchStreamId(roomKey, twitchStreamId)
      if (ended?.status === "offline") {
        return current
      }
    }
    await endLiveSession(current, now)
  }

  if (twitchStreamId) {
    const existing = await findSessionByTwitchStreamId(roomKey, twitchStreamId)
    if (existing) {
      if (existing.status === "offline") {
        if (!fromHelix) {
          return (await getLiveSession(roomKey)) ?? existing
        }
        // Helix constate encore le live : nouvelle session, jamais de réouverture.
      } else {
        const nextCategory = input.category ?? existing.category
        await updateSession(existing.id, {
          startedAt: input.startedAt,
          category: nextCategory,
          title: input.title ?? existing.title,
          lastTwitchEventAt: order.eventAt,
        })
        if (
          input.category &&
          existing.category &&
          input.category !== existing.category
        ) {
          await journalSession(
            roomKey,
            existing,
            "game",
            `game-${existing.id}-${order.eventAt}`,
            now,
            { from: existing.category, to: input.category },
          )
        }
        const live = (await getLiveSession(roomKey)) ?? existing
        await ensureSingleLive(roomKey, live, now)
        await expireAndAdvance({ ...live, status: "live" }, now)
        return (await getLiveSession(roomKey)) ?? live
      }
    }
  }

  const liveCurrent = await getLiveSession(roomKey)
  if (liveCurrent && liveCurrent.source === "twitch") {
    const sameStart = Math.abs(liveCurrent.startedAt - input.startedAt) < 2_000
    const sameStream =
      twitchStreamId && liveCurrent.twitchStreamId === twitchStreamId
    if (sameStart || sameStream) {
      const nextCategory = input.category ?? liveCurrent.category
      await updateSession(liveCurrent.id, {
        twitchStreamId: twitchStreamId ?? liveCurrent.twitchStreamId,
        startedAt: input.startedAt,
        category: nextCategory,
        title: input.title ?? liveCurrent.title,
        lastTwitchEventAt: order.eventAt,
      })
      if (
        input.category &&
        liveCurrent.category &&
        input.category !== liveCurrent.category
      ) {
        await journalSession(
          roomKey,
          liveCurrent,
          "game",
          `game-${liveCurrent.id}-${order.eventAt}`,
          now,
          { from: liveCurrent.category, to: input.category },
        )
      }
      const live = (await getLiveSession(roomKey)) ?? liveCurrent
      await expireAndAdvance(live, now)
      return (await getLiveSession(roomKey)) ?? live
    }
    if (input.startedAt + 1_000 < liveCurrent.startedAt) {
      return liveCurrent
    }
    await endLiveSession(liveCurrent, now)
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
    lastTwitchEventAt: order.eventAt,
  }
  const created = await createSession(session)
  await ensureSingleLive(roomKey, created, now)
  if (created.id === session.id) {
    await journalSession(
      roomKey,
      created,
      "start",
      `start-${created.id}`,
      created.startedAt,
      {
        source: "twitch",
        twitchStreamId,
        category: created.category,
        title: created.title,
      },
    )
  }
  await expireAndAdvance(created, now)
  return (await getLiveSession(roomKey)) ?? created
}

export async function applyStreamOnline(
  roomKey: string,
  input: StreamOnlineInput,
  now = Date.now(),
): Promise<RegieSession> {
  return withRegieRoomLock(roomKey, () =>
    applyStreamOnlineLocked(roomKey, input, now),
  )
}

async function applyStreamOfflineLocked(
  roomKey: string,
  now: number,
  meta?: StreamEventMeta,
): Promise<void> {
  const fromHelix = Boolean(meta?.messageId?.startsWith("helix-offline:"))
  const order = fromHelix
    ? { duplicate: false, stale: false, eventAt: meta?.eventAt ?? now }
    : await rememberAndOrder(roomKey, "stream.offline", meta, now)
  if (order.duplicate || order.stale) return
  const current = await getLiveSession(roomKey)
  if (!current) return
  if (current.source === "simulation") return
  if (order.eventAt + 250 < current.startedAt) return
  await endLiveSession(current, now)
  await patchRuntime(roomKey, { lastTwitchEventAt: order.eventAt })
}

export async function applyStreamOffline(
  roomKey: string,
  now = Date.now(),
  meta?: StreamEventMeta,
): Promise<void> {
  return withRegieRoomLock(roomKey, () =>
    applyStreamOfflineLocked(roomKey, now, meta),
  )
}

export async function startSimulation(
  roomKey: string,
  input: { category?: string | null; title?: string | null; startedAt?: number },
  now = Date.now(),
): Promise<RegieSession> {
  return withRegieRoomLock(roomKey, async () => {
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
      await expireAndAdvance(live, now)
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
      lastTwitchEventAt: null,
    }
    const created = await createSession(session)
    await ensureSingleLive(roomKey, created, now)
    await journalSession(
      roomKey,
      created,
      "start",
      `start-${created.id}`,
      created.startedAt,
      { source: "simulation", category: created.category, title: created.title },
    )
    await expireAndAdvance(created, now)
    return created
  })
}

export async function stopSimulation(
  roomKey: string,
  now = Date.now(),
): Promise<void> {
  return withRegieRoomLock(roomKey, async () => {
    const current = await getLiveSession(roomKey)
    if (!current || current.source !== "simulation") return
    await endLiveSession(current, now)
  })
}

export async function scheduleEvent(
  roomKey: string,
  input: {
    templateId?: string
    offsetMs: number
    toastType?: string
    title: string
    message?: string
    messages?: unknown
    durationMs?: number
    source?: string
    kind?: string
    enabled?: boolean
    intervalMs?: number | null
  },
  now = Date.now(),
): Promise<RegieTemplate> {
  return withRegieRoomLock(roomKey, async () => {
    const session = await getLiveSession(roomKey)
    const source =
      input.source === "simulation" || input.source === "twitch"
        ? input.source
        : currentSource(session)
    const templateId =
      sanitizeTemplateId(input.templateId) ?? newTemplateId()
    const kind = sanitizeEventKind(input.kind)
    const intervalMs = clampIntervalMs(input.intervalMs)
    const serializedMessages = serializePromoMessages(
      parsePromoMessages(input.messages ?? input.message ?? ""),
    )
    const existing = (await listTemplates(roomKey, source)).find(
      (item) => item.templateId === templateId,
    )
    const template = normalizeTemplate({
      templateId,
      source,
      offsetMs: input.offsetMs,
      toastType: sanitizeToastType(input.toastType ?? (kind === "promo" ? "custom" : "info")),
      title: sanitizeText(input.title, 80) || (kind === "promo" ? "Promo" : "Toast"),
      message: sanitizeText(serializedMessages ?? input.message ?? "", 800),
      durationMs: clampEventDuration(kind, input.durationMs, intervalMs),
      kind,
      enabled: input.enabled ?? existing?.enabled ?? true,
      intervalMs,
    })
    await upsertTemplate(roomKey, template)

    if (session && (session.source === source || session.source === "simulation")) {
      await expireAndAdvance(session, now)
    }
    return template
  })
}

export async function setTemplateEnabled(
  roomKey: string,
  templateId: string,
  enabled: boolean,
  source?: RegieSessionSource,
  now = Date.now(),
): Promise<RegieTemplate> {
  return withRegieRoomLock(roomKey, async () => {
    const session = await getLiveSession(roomKey)
    const resolved = source ?? "twitch"
    const templates = await listTemplates(roomKey, resolved)
    const current = templates.find((item) => item.templateId === templateId)
    if (!current) throw new Error("Événement introuvable.")
    const next = normalizeTemplate({ ...current, enabled })
    await upsertTemplate(roomKey, next)
    if (session) await expireAndAdvance(session, now)
    return next
  })
}

export async function cancelEvent(
  roomKey: string,
  templateId: string,
  source?: RegieSessionSource,
): Promise<void> {
  return withRegieRoomLock(roomKey, async () => {
    const session = await getLiveSession(roomKey)
    const resolved = source ?? currentSource(session)
    if (session) {
      const events = await listSessionEvents(session.id)
      for (const event of events) {
        if (!belongsToTemplate(event.templateId, templateId)) continue
        if (
          event.status === "scheduled" ||
          event.status === "queued" ||
          event.status === "playing" ||
          event.status === "fired"
        ) {
          await markStatus(
            event.id,
            ["scheduled", "queued", "playing", "fired"],
            "cancelled",
          )
        }
      }
    }
    await deleteTemplate(roomKey, templateId, resolved)
  })
}

export async function triggerEventNow(
  roomKey: string,
  templateId: string,
  now = Date.now(),
): Promise<RegieEvent> {
  return withRegieRoomLock(roomKey, async () => {
    const session = await getLiveSession(roomKey)
    if (!session) {
      throw new Error("Aucun live en cours.")
    }
    const templates = await templatesForSession(roomKey, session)
    const template = templates.find((item) => item.templateId === templateId)
    if (!template) throw new Error("Événement introuvable.")
    if (!template.enabled) throw new Error("Événement désactivé.")

    await bindTemplatesToSession(roomKey, session)
    const events = await listSessionEvents(session.id)
    const next =
      events.find(
        (item) =>
          belongsToTemplate(item.templateId, templateId) &&
          (item.status === "scheduled" ||
            item.status === "queued" ||
            item.status === "playing"),
      ) ??
      events.find((item) => belongsToTemplate(item.templateId, templateId))
    const id = next?.id ?? regieEventId(session.id, templateId)
    const event = await getEvent(id)
    if (!event) throw new Error("Événement introuvable.")
    if (
      event.status === "queued" ||
      event.status === "playing" ||
      event.status === "acked"
    ) {
      await expireAndAdvance(session, now)
      return (await getEvent(id)) ?? event
    }
    if (event.status === "cancelled" || event.status === "stale") {
      throw new Error("Événement déjà clos.")
    }
    await claimQueue(id, now)
    await expireAndAdvance(session, now)
    const fired = await getEvent(id)
    if (!fired) throw new Error("Événement introuvable.")
    return fired
  })
}

const PREVIEW_PICKUP_MS = 30_000

function previewWindowMs(cue: PreviewCue) {
  return cue.displayedAt != null
    ? cue.durationMs + REGIE_STALE_GRACE_MS
    : cue.durationMs + PREVIEW_PICKUP_MS
}

function previewRemainingMs(cue: PreviewCue, now: number) {
  if (cue.displayedAt == null) return cue.durationMs
  return Math.max(0, cue.displayedAt + cue.durationMs - now)
}

function previewPayload(cue: PreviewCue, now: number): RegieToastPayload {
  return {
    id: cue.id,
    sessionId: "preview",
    templateId: cue.templateId,
    toastType: cue.toastType,
    title: cue.title,
    message: cue.message,
    durationMs: cue.durationMs,
    kind: sanitizeEventKind(cue.kind),
    source: "twitch",
    firedAt: cue.firedAt,
    playingAt: cue.firedAt,
    displayedAt: cue.displayedAt,
    remainingMs: previewRemainingMs(cue, now),
  }
}

async function readActivePreviewCue(
  roomKey: string,
  now: number,
): Promise<PreviewCue | null> {
  const cue = await getPreviewCue(roomKey)
  if (!cue) return null
  const start = cue.displayedAt ?? cue.firedAt
  if (now >= start + previewWindowMs(cue)) {
    await clearPreviewCue(roomKey, cue.id)
    return null
  }
  return cue
}

async function previewContentForTemplate(
  roomKey: string,
  template: RegieTemplate,
): Promise<{
  title: string
  message: string
  durationMs: number
  toastType: string
  kind: RegieTemplate["kind"]
}> {
  const normalized = normalizeTemplate(template)
  const session = await getLiveSession(roomKey)
  if (session) {
    const events = await listSessionEvents(session.id)
    const upcoming = events
      .filter(
        (event) =>
          belongsToTemplate(event.templateId, normalized.templateId) &&
          (event.status === "scheduled" || event.status === "queued"),
      )
      .sort(
        (a, b) =>
          a.dueAt - b.dueAt || a.id.localeCompare(b.id),
      )[0]
    if (upcoming) {
      return {
        title: upcoming.title,
        message: upcoming.message,
        durationMs: upcoming.durationMs,
        toastType: upcoming.toastType,
        kind: sanitizeEventKind(upcoming.kind),
      }
    }
  }
  return {
    title: normalized.title,
    message: messageForOccurrence(normalized, 0) || normalized.message,
    durationMs: normalized.durationMs,
    toastType: normalized.toastType,
    kind: normalized.kind,
  }
}

/** Affiche un message existant sur sa source OBS, sans toucher à la programmation. */
export async function previewTemplateNow(
  roomKey: string,
  templateId: string,
  now = Date.now(),
): Promise<RegieToastPayload> {
  const { migrateLegacyRoomPromo } = await import("@/lib/regie/legacy-promo")
  await migrateLegacyRoomPromo(roomKey)
  return withRegieRoomLock(roomKey, async () => {
    const templates = await listTemplates(roomKey, "twitch")
    const template = templates.find((item) => item.templateId === templateId)
    if (!template) throw new Error("Événement introuvable.")
    const content = await previewContentForTemplate(roomKey, template)
    const cue: PreviewCue = {
      id: `preview-${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      templateId: template.templateId,
      kind: content.kind,
      toastType: content.toastType,
      title: content.title,
      message: content.message,
      durationMs: content.durationMs,
      firedAt: now,
      displayedAt: null,
    }
    await setPreviewCue(roomKey, cue)
    return previewPayload(cue, now)
  })
}

export async function addManualMarker(
  roomKey: string,
  input: { text?: string; id?: string },
  now = Date.now(),
): Promise<JournalEvent> {
  return withRegieRoomLock(roomKey, async () => {
    const session = await getLiveSession(roomKey)
    if (!session) throw new Error("Aucun live en cours.")
    const id = sanitizeTemplateId(input.id) ?? newMarkerId()
    const text = sanitizeText(input.text ?? "Marqueur", 160) || "Marqueur"
    await recordJournalEvent(roomKey, {
      id,
      type: "marker",
      at: now,
      payload: { text },
      sessionId: session.id,
      source: session.source,
      test: session.source === "simulation",
    })
    const events = await listJournalForAdmin(roomKey)
    const found = events.find((event) => event.id === id)
    if (!found) {
      return {
        id,
        at: now,
        offsetMs: Math.max(0, now - session.startedAt),
        type: "marker",
        payload: { text },
      }
    }
    return found
  })
}

type TwitchPrefetch = {
  checkSubs: boolean
  subscriptions: HelixSubscriptionCheck | null
  subscriptionError: boolean
  checkHelix: boolean
  helix: HelixReconcileResult | null
}

function assertNoTwitchNetworkInTx() {
  if (isRegieTxActive()) {
    throw new Error("appel réseau Twitch interdit dans la transaction régie")
  }
}

async function prefetchTwitchForRoom(
  roomKey: string,
  now: number,
  opts?: { force?: boolean; reconcile?: boolean },
): Promise<TwitchPrefetch | null> {
  if (opts?.reconcile === false) return null
  assertNoTwitchNetworkInTx()
  const runtime = await getRuntime(roomKey)
  const session = await getLiveSession(roomKey)
  const force = Boolean(opts?.force)
  const checkSubs =
    force ||
    runtime.lastSubscriptionCheckAt == null ||
    now - runtime.lastSubscriptionCheckAt >= REGIE_SUBSCRIPTION_CHECK_MS
  let subscriptions: HelixSubscriptionCheck | null = null
  let subscriptionError = false
  if (checkSubs) {
    try {
      subscriptions = await fetchHelixEventSubSubscriptions(
        roomKey,
        runtime.eventsubSessionId,
      )
    } catch {
      subscriptionError = true
    }
  }

  const checkHelix =
    session?.source !== "simulation" &&
    (force ||
      runtime.lastHelixAt == null ||
      now - runtime.lastHelixAt >= REGIE_HELIX_THROTTLE_MS)
  let helix: HelixReconcileResult | null = null
  if (checkHelix) {
    try {
      helix = await fetchHelixLiveForRoom(roomKey)
    } catch {
      helix = { ok: false, reason: "helix-error" }
    }
  }

  return {
    checkSubs,
    subscriptions,
    subscriptionError,
    checkHelix,
    helix,
  }
}

async function applyKeepaliveHealthLocked(roomKey: string, now: number) {
  const runtime = await getRuntime(roomKey)
  const lastSignal = runtime.lastKeepaliveAt ?? runtime.lastEventsubAt
  if (
    lastSignal != null &&
    now - lastSignal >
      Math.max(
        REGIE_EVENTSUB_STALE_MS,
        (runtime.keepaliveTimeoutSec ?? 10) * 2_000 + 5_000,
      )
  ) {
    await patchRuntime(roomKey, { eventsubStatus: "reconnecting" })
    const session = await getLiveSession(roomKey)
    if (session) {
      await updateSession(session.id, { eventsubStatus: "reconnecting" })
    }
  }
}

async function applyPrefetchedSubscriptionsLocked(
  roomKey: string,
  now: number,
  prefetch: TwitchPrefetch | null,
) {
  if (!prefetch?.checkSubs) return
  await patchRuntime(roomKey, { lastSubscriptionCheckAt: now })
  if (prefetch.subscriptionError || !prefetch.subscriptions?.ok) return
  const ok =
    prefetch.subscriptions.streamOnline && prefetch.subscriptions.streamOffline
  await patchRuntime(roomKey, { subscriptionsOk: ok })
  if (!ok) {
    await patchRuntime(roomKey, { eventsubStatus: "reconnecting" })
  }
}

export async function checkEventSubHealth(
  roomKey: string,
  now = Date.now(),
  opts?: { force?: boolean },
): Promise<void> {
  const prefetch = await prefetchTwitchForRoom(roomKey, now, {
    force: opts?.force,
    reconcile: true,
  })
  return withRegieRoomLock(roomKey, async () => {
    await applyKeepaliveHealthLocked(roomKey, now)
    await applyPrefetchedSubscriptionsLocked(roomKey, now, prefetch)
  })
}

async function applyPrefetchedHelixLocked(
  roomKey: string,
  now: number,
  prefetch: TwitchPrefetch | null,
): Promise<void> {
  if (!prefetch?.checkHelix) return
  const current = await getLiveSession(roomKey)
  if (current?.source === "simulation") return

  await patchRuntime(roomKey, { lastHelixAt: now })
  const helix = prefetch.helix
  if (!helix?.ok) return

  if (helix.live) {
    await applyStreamOnlineLocked(
      roomKey,
      {
        twitchStreamId: helix.live.twitchStreamId,
        startedAt: helix.live.startedAt,
        category: helix.live.category,
        title: helix.live.title,
        eventAt: now,
        messageId: `helix:${helix.live.twitchStreamId}:${helix.live.startedAt}`,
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
    await applyStreamOfflineLocked(roomKey, now, {
      eventAt: now,
      messageId: `helix-offline:${current.id}:${now}`,
    })
  }
}

export async function reconcileWithHelix(
  roomKey: string,
  now = Date.now(),
  opts?: { force?: boolean },
): Promise<void> {
  const prefetch = await prefetchTwitchForRoom(roomKey, now, {
    force: opts?.force,
    reconcile: true,
  })
  return withRegieRoomLock(roomKey, () =>
    applyPrefetchedHelixLocked(roomKey, now, prefetch),
  )
}

async function tickRoomLocked(
  roomKey: string,
  now: number,
  opts?: { reconcile?: boolean; forceHelix?: boolean },
  prefetch: TwitchPrefetch | null = null,
) {
  if (opts?.reconcile !== false) {
    await applyKeepaliveHealthLocked(roomKey, now)
    try {
      await applyPrefetchedSubscriptionsLocked(roomKey, now, prefetch)
    } catch {
      // Le contrôle EventSub ne bloque pas le tick.
    }
    try {
      await applyPrefetchedHelixLocked(roomKey, now, prefetch)
    } catch {
      // Helix indisponible : on continue avec l’état persisté.
    }
  }
  const session = await getLiveSession(roomKey)
  if (!session) return
  await expireAndAdvance(session, now)
}

export async function tickRoom(
  roomKey: string,
  now = Date.now(),
  opts?: { reconcile?: boolean; forceHelix?: boolean },
): Promise<void> {
  const prefetch = await prefetchTwitchForRoom(roomKey, now, {
    force: opts?.forceHelix,
    reconcile: opts?.reconcile,
  })
  return withRegieRoomLock(roomKey, () =>
    tickRoomLocked(roomKey, now, opts, prefetch),
  )
}

export async function getPendingToast(
  roomKey: string,
  now = Date.now(),
): Promise<RegieToastPayload | null> {
  const prefetch = await prefetchTwitchForRoom(roomKey, now, {
    reconcile: true,
  })
  return withRegieRoomLock(roomKey, async () => {
    await tickRoomLocked(roomKey, now, { reconcile: true }, prefetch)
    const session = await getLiveSession(roomKey)
    if (!session) return null
    const playing = await getPlayingEvent(session.id)
    if (!playing || playing.playingAt == null) return null
    return toastPayload(playing, now, session.source)
  })
}

export async function getPendingOverlayCue(
  roomKey: string,
  kind: "toast" | "promo",
  now = Date.now(),
): Promise<RegieToastPayload | null> {
  try {
    const preview = await withRegieRoomLock(roomKey, () =>
      readActivePreviewCue(roomKey, now),
    )
    if (preview && sanitizeEventKind(preview.kind) === kind) {
      return previewPayload(preview, now)
    }
  } catch {
    // Un test indisponible ne doit pas couper l’overlay programmé.
  }
  const pending = await getPendingToast(roomKey, now)
  if (!pending) return null
  if (pending.source === "simulation") return null
  if (pending.kind !== kind) return null
  return pending
}

export async function ackToast(
  roomKey: string,
  eventId: string,
  now = Date.now(),
): Promise<{ ok: boolean; already?: boolean }> {
  return withRegieRoomLock(roomKey, async () => {
    try {
      const preview = await getPreviewCue(roomKey)
      if (preview?.id === eventId) {
        const displayed = await markPreviewDisplayed(roomKey, eventId, now)
        return displayed ? { ok: true } : { ok: false }
      }
      if (eventId.startsWith("preview-")) {
        return { ok: true, already: true }
      }
    } catch {
      if (eventId.startsWith("preview-")) return { ok: false }
    }
    const event = await getEvent(eventId)
    if (!event) return { ok: false }
    const session = await getLiveSession(roomKey)
    if (!session || event.sessionId !== session.id) {
      if (event.status === "acked" || event.displayedAt != null) {
        return { ok: true, already: true }
      }
      return { ok: false }
    }
    if (event.status === "queued" || event.status === "scheduled") {
      return { ok: false }
    }
    if (event.status === "stale" || event.status === "cancelled") {
      return { ok: false }
    }
    if (event.status === "acked") return { ok: true, already: true }
    if (event.status !== "playing") return { ok: false }
    if (event.displayedAt != null) {
      await advanceQueue(session, now)
      return { ok: true, already: true }
    }
    const displayed = await markDisplayed(event.id, now)
    if (!displayed) {
      const again = await getEvent(eventId)
      if (again?.displayedAt != null || again?.status === "acked") {
        return { ok: true, already: true }
      }
      return { ok: false }
    }
    await journalSession(
      roomKey,
      session,
      "event",
      `event-display-${event.id}`,
      now,
      {
        templateId: event.templateId,
        title: event.title,
        toastType: event.toastType,
        phase: "displayed",
      },
    )
    await advanceQueue(session, now)
    return { ok: true }
  })
}

export async function setEventSubStatus(
  roomKey: string,
  status: string,
  now = Date.now(),
  extra?: {
    sessionId?: string | null
    keepaliveTimeoutSec?: number | null
    keepalive?: boolean
  },
) {
  return withRegieRoomLock(roomKey, async () => {
    await patchRuntime(roomKey, {
      eventsubStatus: status,
      lastEventsubAt: now,
      ...(extra?.keepalive ? { lastKeepaliveAt: now } : {}),
      ...(extra?.sessionId !== undefined
        ? { eventsubSessionId: extra.sessionId }
        : {}),
      ...(extra?.keepaliveTimeoutSec !== undefined
        ? { keepaliveTimeoutSec: extra.keepaliveTimeoutSec }
        : {}),
    })
    const session = await getLiveSession(roomKey)
    if (session) {
      await updateSession(session.id, { eventsubStatus: status })
    }
  })
}

export async function getRegieSnapshot(roomKey: string, now = Date.now()) {
  const { migrateLegacyRoomPromo } = await import("@/lib/regie/legacy-promo")
  await migrateLegacyRoomPromo(roomKey)
  await tickRoom(roomKey, now, { reconcile: true })
  const session = await getLiveSession(roomKey)
  const templates = await listTemplates(
    roomKey,
    session ? session.source : undefined,
  )
  const program = await listTemplates(roomKey, "twitch")
  const events = session ? await listSessionEvents(session.id) : []
  const runtime = await getRuntime(roomKey)
  const journal = await listJournalForAdmin(roomKey)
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
    eventsubSessionId: runtime.eventsubSessionId,
    subscriptionsOk: runtime.subscriptionsOk,
    lastKeepaliveAt: runtime.lastKeepaliveAt,
    templates,
    program,
    events,
    journal,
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
