/** Id unique et stable pour une session + un événement préparé. */
export function regieEventId(sessionId: string, templateId: string): string {
  return `${sessionId}:${templateId}`
}

export function newTemplateId(): string {
  return `evt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export function newSessionId(source: "twitch" | "simulation"): string {
  return `${source}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export function newMarkerId(): string {
  return `marker-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export function twitchMessageKey(
  roomKey: string,
  messageId: string | null | undefined,
  fallback: string,
): string {
  const id = messageId?.trim()
  if (id) return `${roomKey}:${id}`.slice(0, 180)
  return `${roomKey}:${fallback}`.slice(0, 180)
}

export function sanitizeTemplateId(value: unknown): string | null {
  if (typeof value !== "string") return null
  const cleaned = value.trim().slice(0, 80)
  if (!cleaned) return null
  if (!/^[a-zA-Z0-9:_-]+$/.test(cleaned)) return null
  return cleaned
}
