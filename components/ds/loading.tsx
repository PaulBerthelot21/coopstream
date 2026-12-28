"use client"

import { DsBird } from "@/components/ds/ds-bird"
import { cn } from "@/lib/utils"

export type CsLoadingVariant = "inline" | "block" | "page"

export function CsLoading({
  label = "Chargement",
  variant = "block",
  bird = false,
  className,
}: {
  label?: string
  variant?: CsLoadingVariant
  bird?: boolean
  className?: string
}) {
  const showBird = bird && variant === "page"

  return (
    <div
      className={cn("cs-loading", className)}
      data-variant={variant}
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label={label}
    >
      {showBird ? (
        <span aria-hidden="true">
          <DsBird pixel={3} mood="wait" title="Moineau en attente" />
        </span>
      ) : null}
      <span className="cs-load-px" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      {variant === "inline" ? (
        <span className="cs-sr-only">{label}</span>
      ) : (
        <span className="cs-loading-label">{label}</span>
      )}
    </div>
  )
}
