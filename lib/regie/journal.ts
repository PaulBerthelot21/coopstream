import {
  appendJournalEvent,
  getLatestSession,
  getLiveSession,
  isRegieTxActive,
  listJournalEvents,
} from "@/lib/regie/store"
import {
  JOURNAL_TIMEZONE,
  type JournalEvent,
  type JournalEventType,
} from "@/lib/regie/types"

function offsetMs(startedAt: number | null | undefined, at: number) {
  if (startedAt == null) return 0
  return Math.max(0, at - startedAt)
}

export async function recordJournalEvent(
  roomKey: string,
  input: {
    id: string
    type: JournalEventType | string
    at?: number
    payload?: Record<string, unknown>
    test?: boolean
    sessionId?: string | null
    source?: string
  },
): Promise<boolean> {
  const at = input.at ?? Date.now()
  const session =
    (await getLiveSession(roomKey)) ?? (await getLatestSession(roomKey))
  const event: JournalEvent = {
    id: input.id.slice(0, 180),
    at,
    offsetMs: offsetMs(session?.startedAt, at),
    type: input.type,
    payload: input.payload ?? {},
    test: Boolean(input.test),
    sessionId: input.sessionId ?? session?.id ?? null,
    source: input.source ?? session?.source ?? "twitch",
  }
  try {
    return await appendJournalEvent(roomKey, event)
  } catch (error) {
    if (isRegieTxActive()) throw error
    return false
  }
}

export async function safeRecordJournalEvent(
  roomKey: string,
  input: Parameters<typeof recordJournalEvent>[1],
) {
  try {
    await recordJournalEvent(roomKey, input)
  } catch {
    // Le journal ne doit jamais casser un overlay ou un poll.
  }
}

export async function exportLiveJournal(
  roomKey: string,
  opts?: { sessionId?: string | null; includeTest?: boolean },
) {
  const session = opts?.sessionId
    ? null
    : ((await getLiveSession(roomKey)) ?? (await getLatestSession(roomKey)))
  const sessionId = opts?.sessionId ?? session?.id ?? null
  const events = await listJournalEvents(roomKey, sessionId)
  const filtered = opts?.includeTest
    ? events
    : events.filter((event) => event.type !== "test")
  const startedAt =
    session?.startedAt ??
    filtered.find((event) => event.type === "start")?.at ??
    filtered[0]?.at ??
    0
  const endedAt =
    session?.endedAt ??
    [...filtered].reverse().find((event) => event.type === "end")?.at ??
    null

  return {
    kind: "coopstream.live-journal" as const,
    version: 1 as const,
    coopstreamKey: roomKey,
    startedAt,
    endedAt,
    timezone: JOURNAL_TIMEZONE,
    source: session?.source ?? filtered[0]?.source ?? null,
    sessionId,
    events: filtered.map((event) => ({
      id: event.id,
      at: event.at,
      offsetMs: event.offsetMs,
      type: event.type,
      payload: event.payload,
    })),
  }
}

export async function listJournalForAdmin(roomKey: string) {
  const session =
    (await getLiveSession(roomKey)) ?? (await getLatestSession(roomKey))
  return listJournalEvents(roomKey, session?.id ?? null)
}
