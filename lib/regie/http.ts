import { NextResponse } from "next/server"

import { isRegieSchemaMissingError } from "@/lib/regie/errors"

export function regieWriteErrorResponse(error: unknown) {
  if (isRegieSchemaMissingError(error)) {
    return NextResponse.json(
      {
        error: "regie-degraded",
        degraded: true,
        reason: "regie-migration-missing",
        message: "Migration régie manquante : l’état live n’est pas fiable.",
      },
      { status: 503 },
    )
  }
  return NextResponse.json(
    { error: "DB indisponible (migrations manquantes ?)" },
    { status: 503 },
  )
}

export function regieReadErrorResponse<T extends Record<string, unknown>>(
  fallback: T,
  error: unknown,
) {
  if (isRegieSchemaMissingError(error)) {
    return NextResponse.json({
      ...fallback,
      degraded: true,
      reason: "regie-migration-missing",
    })
  }
  return regieWriteErrorResponse(error)
}
