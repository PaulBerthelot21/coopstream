"use client"

import * as React from "react"

import { CsButton } from "@/components/ds/button"
import { IconClose } from "@/components/ds/icons"

export type CsToast = {
  id: string
  title: string
  body: string
  tone?: "info" | "error" | "live"
}

export function CsToastStack({
  toasts,
  onDismiss,
}: {
  toasts: CsToast[]
  onDismiss: (id: string) => void
}) {
  return (
    <div className="cs-toast-stack" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className="cs-toast" data-tone={toast.tone ?? "info"} role="status">
          <div>
            <strong>{toast.title}</strong>
            <div className="cs-mute">{toast.body}</div>
          </div>
          <CsButton variant="icon" size="sm" aria-label="Fermer" onClick={() => onDismiss(toast.id)}>
            <IconClose />
          </CsButton>
        </div>
      ))}
    </div>
  )
}

export function CsModal({
  open,
  title,
  children,
  onClose,
}: {
  open: boolean
  title: string
  children: React.ReactNode
  onClose: () => void
}) {
  const ref = React.useRef<HTMLDialogElement>(null)

  React.useEffect(() => {
    const node = ref.current
    if (!node) return
    if (open && !node.open) node.showModal()
    if (!open && node.open) node.close()
  }, [open])

  if (!open) return null

  return (
    <dialog ref={ref} className="cs-dialog" onClose={onClose}>
      <div className="cs-dialog-card">
        <div className="cs-row" style={{ justifyContent: "space-between" }}>
          <h3 className="cs-title" style={{ margin: 0, fontSize: 22 }}>{title}</h3>
          <CsButton variant="icon" size="sm" aria-label="Fermer la fenêtre" onClick={onClose}>
            <IconClose />
          </CsButton>
        </div>
        <div style={{ marginTop: 12 }}>{children}</div>
      </div>
    </dialog>
  )
}

export function CsMenu({
  label,
  items,
  compact,
  disabled,
}: {
  label: string
  items: { id: string; label: string; hint?: string; onSelect: () => void }[]
  compact?: boolean
  disabled?: boolean
}) {
  const [open, setOpen] = React.useState(false)
  const rootRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    if (!open) return
    const onDoc = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false)
    }
    document.addEventListener("mousedown", onDoc)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", onDoc)
      document.removeEventListener("keydown", onKey)
    }
  }, [open])

  return (
    <div className="cs-menu" ref={rootRef}>
      <CsButton
        variant={compact ? "icon" : "secondary"}
        size={compact ? "sm" : "md"}
        aria-label={compact ? label : undefined}
        aria-expanded={open}
        aria-haspopup="menu"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
      >
        {compact ? "⋯" : label}
      </CsButton>
      {open ? (
        <ul className={compact ? "cs-menu-list cs-menu-list-end cs-menu-list-compact" : "cs-menu-list"} role="menu">
          {items.map((item) => (
            <li key={item.id} role="none">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  item.onSelect()
                  setOpen(false)
                }}
              >
                <span>{item.label}</span>
                {item.hint ? <span className="cs-mono cs-mute">{item.hint}</span> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

export function CsCommand({
  open,
  onClose,
  onPick,
}: {
  open: boolean
  onClose: () => void
  onPick: (id: string) => void
}) {
  const [query, setQuery] = React.useState("")
  const commands = [
    { id: "live", label: "Passer en live", hint: "L" },
    { id: "toast", label: "Envoyer un toast régie", hint: "T" },
    { id: "studio", label: "Ouvrir le studio", hint: "S" },
    { id: "off", label: "Couper l’antenne", hint: "X" },
  ].filter((item) => item.label.toLowerCase().includes(query.toLowerCase()))

  React.useEffect(() => {
    if (!open) setQuery("")
  }, [open])

  if (!open) return null

  return (
    <div className="cs-command" role="dialog" aria-modal="true" aria-label="Commandes rapides">
      <div className="cs-command-card">
        <input
          className="cs-input"
          autoFocus
          placeholder="Chercher une commande…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") onClose()
            if (event.key === "Enter" && commands[0]) {
              onPick(commands[0].id)
              onClose()
            }
          }}
          style={{ border: 0, borderRadius: 0, borderBottom: "1px solid rgb(28 20 14 / 12%)", boxShadow: "none" }}
        />
        <ul className="cs-menu-list" style={{ position: "static", boxShadow: "none", border: 0 }}>
          {commands.length === 0 ? (
            <li className="cs-mute" style={{ padding: 12 }}>Aucune commande</li>
          ) : (
            commands.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    onPick(item.id)
                    onClose()
                  }}
                >
                  <span>{item.label}</span>
                  <span className="cs-mono cs-mute">{item.hint}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
      <button type="button" className="sr-only" onClick={onClose}>
        Fermer
      </button>
    </div>
  )
}
