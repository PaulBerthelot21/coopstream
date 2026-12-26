import { NextResponse } from "next/server"

import {
  isLiveSchemaMissingError,
  LIVE_DEGRADED_REASON,
} from "@/lib/live/errors"

export function liveWriteErrorResponse(error: unknown) {
  if (isLiveSchemaMissingError(error)) {
    return NextResponse.json(
      {
        error: "live-degraded",
        degraded: true,
        reason: LIVE_DEGRADED_REASON,
        message: "Migration live manquante : l’état live n’est pas fiable.",
      },
      { status: 503 },
    )
  }
  return NextResponse.json(
    { error: "DB indisponible (migrations manquantes ?)" },
    { status: 503 },
  )
}

export function withLiveDegraded<T extends Record<string, unknown>>(
  payload: T,
  error: unknown,
): T & { degraded: true; reason: typeof LIVE_DEGRADED_REASON } | T {
  if (!isLiveSchemaMissingError(error)) return payload
  return {
    ...payload,
    degraded: true,
    reason: LIVE_DEGRADED_REASON,
  }
}

/** GET poll OBS : 200 + degraded si migration absente, 503 sinon. */
export function liveReadErrorResponse<T extends Record<string, unknown>>(
  fallback: T,
  error: unknown,
  init?: { headers?: HeadersInit },
) {
  if (isLiveSchemaMissingError(error)) {
    return NextResponse.json(withLiveDegraded(fallback, error), init)
  }
  return liveWriteErrorResponse(error)
}
