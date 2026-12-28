import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

export function CsPage({
  children,
  className,
  width = "default",
}: {
  children: ReactNode
  className?: string
  width?: "default" | "narrow" | "wide"
}) {
  return (
    <main
      className={cn(
        "cs-page",
        width === "narrow" && "cs-page-narrow",
        width === "wide" && "cs-page-wide",
        className,
      )}
    >
      {children}
    </main>
  )
}

export function CsPageHeader({
  kicker,
  title,
  description,
  actions,
}: {
  kicker?: string
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
}) {
  return (
    <header className="cs-page-header">
      <div>
        {kicker ? <p className="cs-kicker">{kicker}</p> : null}
        <h1 className="cs-display">{title}</h1>
        {description ? <p className="cs-mute">{description}</p> : null}
      </div>
      {actions ? <div className="cs-row">{actions}</div> : null}
    </header>
  )
}
