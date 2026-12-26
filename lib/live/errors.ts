/** Prisma : table absente (P2021) ou colonne absente (P2022). */
export function isMissingLiveSchema(error: unknown): boolean {
  if (!error || typeof error !== "object") return false
  const code = (error as { code?: unknown }).code
  return code === "P2021" || code === "P2022"
}

export function isUniqueConstraint(error: unknown): boolean {
  if (!error || typeof error !== "object") return false
  return (error as { code?: unknown }).code === "P2002"
}

export function hasPrismaLiveDelegates(client: unknown): boolean {
  if (!client || typeof client !== "object") return false
  const live = (client as { liveHypeState?: { updateMany?: unknown; create?: unknown } })
    .liveHypeState
  return typeof live?.updateMany === "function" && typeof live?.create === "function"
}

export class LiveSchemaMissingError extends Error {
  readonly code = "LIVE_SCHEMA_MISSING"

  constructor() {
    super("Migration live manquante")
    this.name = "LiveSchemaMissingError"
  }
}

export function isLiveSchemaMissingError(error: unknown): boolean {
  return (
    error instanceof LiveSchemaMissingError ||
    (typeof error === "object" &&
      error !== null &&
      (error as { code?: unknown }).code === "LIVE_SCHEMA_MISSING")
  )
}

export const LIVE_DEGRADED_REASON = "live-migration-missing" as const
