"use client"

import { CsButton } from "@/components/ds/button"
import { IconNest, IconWarn } from "@/components/ds/icons"
import { CsBone, CsLoad, CsWait } from "@/components/ds/skeleton"

export function CsEmpty({
  title,
  body,
  action,
}: {
  title: string
  body: string
  action?: string
}) {
  return (
    <div className="cs-empty">
      <IconNest />
      <strong className="cs-title" style={{ fontSize: 20 }}>{title}</strong>
      <p className="cs-mute" style={{ margin: 0 }}>{body}</p>
      {action ? <CsButton variant="secondary">{action}</CsButton> : null}
    </div>
  )
}

export function CsErrorState({
  title,
  body,
}: {
  title: string
  body: string
}) {
  return (
    <div className="cs-error-state">
      <IconWarn />
      <strong className="cs-title" style={{ fontSize: 20 }}>{title}</strong>
      <p className="cs-mute" style={{ margin: 0 }}>{body}</p>
      <CsButton variant="danger">Réessayer</CsButton>
    </div>
  )
}

export function CsLoading({
  label = "Chargement de la régie",
  wait = false,
}: {
  label?: string
  wait?: boolean
}) {
  return (
    <CsLoad label={label} wait={wait} className="cs-loading">
      <CsBone style={{ width: "72%", height: 10 }} />
      <CsBone style={{ width: "48%", height: 10 }} />
      {wait ? null : <span className="cs-mute">{label}</span>}
    </CsLoad>
  )
}

export { CsWait }
