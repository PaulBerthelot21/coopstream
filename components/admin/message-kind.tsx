"use client"

import { CsButton } from "@/components/ds/button"
import { IconBell, IconMegaphone } from "@/components/ds/icons"

export type MessageKind = "toast" | "promo"

export function resolveMessageKind(kind: string | null | undefined): MessageKind {
  return kind === "promo" ? "promo" : "toast"
}

export function messageKindLabel(kind: string | null | undefined) {
  return resolveMessageKind(kind) === "promo" ? "Promotion" : "Notification"
}

export function MessageKindIcon({ kind }: { kind: string | null | undefined }) {
  return resolveMessageKind(kind) === "promo" ? <IconMegaphone /> : <IconBell />
}

export function MessageKindBadge({ kind }: { kind: string | null | undefined }) {
  const resolved = resolveMessageKind(kind)
  return (
    <span className="cs-badge cs-message-kind" data-kind={resolved}>
      <MessageKindIcon kind={resolved} />
      {messageKindLabel(resolved)}
    </span>
  )
}

export function MessageKindChoices({
  value,
  onChange,
  disabled = false,
}: {
  value: MessageKind
  onChange: (kind: MessageKind) => void
  disabled?: boolean
}) {
  return (
    <div className="cs-row cs-message-kind-choices" role="group" aria-label="Type de message">
      <CsButton
        size="sm"
        variant={value === "toast" ? "primary" : "secondary"}
        aria-pressed={value === "toast"}
        disabled={disabled}
        onClick={() => onChange("toast")}
      >
        <IconBell />
        Notification
      </CsButton>
      <CsButton
        size="sm"
        variant={value === "promo" ? "primary" : "secondary"}
        aria-pressed={value === "promo"}
        disabled={disabled}
        onClick={() => onChange("promo")}
      >
        <IconMegaphone />
        Promotion
      </CsButton>
    </div>
  )
}
