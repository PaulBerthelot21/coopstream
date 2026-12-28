"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

type ButtonVariant = "primary" | "secondary" | "danger" | "ghost" | "icon" | "regie"
type ButtonSize = "sm" | "md" | "lg"

export type CsButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
  armed?: boolean
}

export function CsButton({
  className,
  variant = "primary",
  size = "md",
  loading = false,
  armed = false,
  disabled,
  children,
  type = "button",
  ...props
}: CsButtonProps) {
  const iconOnly = variant === "icon"
  return (
    <button
      type={type}
      className={cn(
        "cs-btn",
        variant === "primary" && "cs-btn-primary",
        variant === "secondary" && "cs-btn-secondary",
        variant === "danger" && "cs-btn-danger",
        variant === "ghost" && "cs-btn-ghost",
        variant === "icon" && "cs-btn-icon cs-btn-secondary",
        variant === "regie" && "cs-btn-regie",
        size === "sm" && "cs-btn-sm",
        size === "lg" && "cs-btn-lg",
        iconOnly && size === "md" && "cs-btn-icon",
        className,
      )}
      disabled={disabled}
      aria-disabled={loading || undefined}
      aria-busy={loading || undefined}
      data-loading={loading || undefined}
      data-armed={variant === "regie" ? armed : undefined}
      {...props}
    >
      {loading ? <span className="cs-spinner" aria-hidden="true" /> : null}
      {loading ? <span className="sr-only">Chargement</span> : null}
      {children}
    </button>
  )
}
