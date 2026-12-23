export class RegieSchemaMissingError extends Error {
  readonly code = "REGIE_SCHEMA_MISSING"

  constructor() {
    super("Migration régie manquante")
    this.name = "RegieSchemaMissingError"
  }
}

export function isRegieSchemaMissingError(error: unknown): boolean {
  return (
    error instanceof RegieSchemaMissingError ||
    (typeof error === "object" &&
      error !== null &&
      (error as { code?: unknown }).code === "REGIE_SCHEMA_MISSING")
  )
}

export function hasPrismaRegieDelegates(client: unknown): boolean {
  if (!client || typeof client !== "object") return false
  const session = (
    client as {
      liveStreamSession?: { create?: unknown; findFirst?: unknown }
    }
  ).liveStreamSession
  return (
    typeof session?.create === "function" &&
    typeof session?.findFirst === "function"
  )
}

export function isMissingRegieSchema(error: unknown): boolean {
  if (!error || typeof error !== "object") return false
  const code = (error as { code?: unknown }).code
  return code === "P2021" || code === "P2022"
}
