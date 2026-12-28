"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"

import { CsButton } from "@/components/ds/button"
import { CsField, CsInput, CsTextarea, CsToggle } from "@/components/ds/forms"
import { CsMenu, CsModal } from "@/components/ds/overlays"
import { CsLoading } from "@/components/ds/loading"
import { useRegieEventSub } from "@/lib/overlay/use-regie-eventsub"
import { parsePromoMessages } from "@/lib/overlay/promo"
import {
  formatFrenchCue,
  formatFrenchSpan,
  formatOffsetMs,
  parseFriendlyTimeMs,
} from "@/lib/regie/time"
import {
  REGIE_DEFAULT_DURATION_MS,
  type RegieTemplate,
} from "@/lib/regie/types"

type Snapshot = {
  session: {
    source: "twitch" | "simulation"
  } | null
  templates: RegieTemplate[]
  program?: RegieTemplate[]
  degraded?: boolean
}

type Draft = {
  templateId?: string
  repeat: boolean
  kind: "toast" | "promo"
  moment: string
  interval: string
  toastType: string
  title: string
  message: string
  durationSec: string
  enabled: boolean
  link: string
  cta: string
}

const POLL_MS = 4000

const EMPTY_DRAFT: Draft = {
  repeat: false,
  kind: "toast",
  moment: "10 min",
  interval: "30 min",
  toastType: "info",
  title: "",
  message: "",
  durationSec: String(Math.round(REGIE_DEFAULT_DURATION_MS / 1000)),
  enabled: true,
  link: "",
  cta: "",
}

export function RegieLiveAdminPanel() {
  const [coopstreamKey, setCoopstreamKey] = React.useState("")
  const [snapshot, setSnapshot] = React.useState<Snapshot | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [busy, setBusy] = React.useState(false)
  const [channel, setChannel] = React.useState("")
  const [draft, setDraft] = React.useState<Draft | null>(null)
  const [preview, setPreview] = React.useState(false)
  const [promoLink, setPromoLink] = React.useState("")
  const [promoCta, setPromoCta] = React.useState("")

  useRegieEventSub({
    coopstreamKey,
    channel,
    enabled: Boolean(coopstreamKey) && snapshot?.session?.source !== "simulation",
  })

  const loadMe = React.useCallback(async () => {
    const res = await fetch("/api/coopstream/rooms/me", { cache: "no-store" })
    if (!res.ok) return ""
    const data = (await res.json()) as { coopstreamKey?: string }
    return data.coopstreamKey?.trim() ?? ""
  }, [])

  const refresh = React.useCallback(async (key: string) => {
    if (!key) return
    const res = await fetch(
      `/api/coopstream/rooms/${encodeURIComponent(key)}/live`,
      { cache: "no-store" },
    )
    if (!res.ok) return
    const data = (await res.json()) as Snapshot
    setSnapshot(data)
    try {
      const roomRes = await fetch(`/api/coopstream/rooms/${encodeURIComponent(key)}`, {
        cache: "no-store",
      })
      if (!roomRes.ok) return
      const room = (await roomRes.json()) as { promoLink?: string | null; promoCta?: string | null }
      setPromoLink(room.promoLink?.trim() ?? "")
      setPromoCta(room.promoCta?.trim() ?? "")
    } catch {
      // l’affichage overlay garde le dernier lien / CTA connus
    }
  }, [])

  React.useEffect(() => {
    try {
      setChannel(window.localStorage.getItem("coopstream-twitch-channel") ?? "")
    } catch {
      // ignore
    }
  }, [])

  React.useEffect(() => {
    let alive = true
    const boot = async () => {
      setLoading(true)
      try {
        const key = await loadMe()
        if (!alive) return
        setCoopstreamKey(key)
        if (key) await refresh(key)
      } catch {
        if (alive) toast.error("Impossible de charger les messages.")
      } finally {
        if (alive) setLoading(false)
      }
    }
    void boot()
    return () => {
      alive = false
    }
  }, [loadMe, refresh])

  React.useEffect(() => {
    if (!coopstreamKey) return
    const id = window.setInterval(() => {
      void refresh(coopstreamKey)
    }, POLL_MS)
    return () => window.clearInterval(id)
  }, [coopstreamKey, refresh])

  const post = React.useCallback(
    async (body: Record<string, unknown>) => {
      if (!coopstreamKey) return false
      setBusy(true)
      try {
        const res = await fetch(
          `/api/coopstream/rooms/${encodeURIComponent(coopstreamKey)}/live`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...body, source: "twitch" }),
          },
        )
        const data = (await res.json().catch(() => ({}))) as { error?: string }
        if (!res.ok) {
          toast.error(friendlyLiveError(data.error) || "Impossible d’enregistrer ce message.")
          return false
        }
        await refresh(coopstreamKey)
        return true
      } catch {
        toast.error("Impossible d’enregistrer ce message.")
        return false
      } finally {
        setBusy(false)
      }
    },
    [coopstreamKey, refresh],
  )

  const program = snapshot?.program ?? snapshot?.templates.filter((item) => item.source === "twitch") ?? []

  const openCreate = () => {
    setPreview(false)
    setDraft({ ...EMPTY_DRAFT, link: promoLink, cta: promoCta })
  }

  const openEdit = (template: RegieTemplate) => {
    setPreview(false)
    setDraft({
      templateId: template.templateId,
      repeat: Boolean(template.intervalMs),
      kind: template.kind === "promo" ? "promo" : "toast",
      moment: formatFrenchSpan(template.offsetMs),
      interval: formatFrenchSpan(template.intervalMs ?? 30 * 60_000),
      toastType: template.toastType || "info",
      title: template.title,
      message: template.message,
      durationSec: String(Math.round(template.durationMs / 1000)),
      enabled: template.enabled !== false,
      link: promoLink,
      cta: promoCta,
    })
  }

  const saveDraft = async () => {
    if (!draft) return
    if (draft.kind === "toast" && !draft.title.trim()) {
      toast.error("Le message est requis.")
      return
    }
    if (draft.kind === "promo" && parsePromoMessages(draft.message).length === 0) {
      toast.error("Ajoute au moins un message de promotion.")
      return
    }
    const offsetMs = parseFriendlyTimeMs(draft.moment)
    if (offsetMs == null) {
      toast.error("Indique un moment comme 10 min.")
      return
    }
    let interval: string | undefined
    if (draft.repeat) {
      const intervalMs = parseFriendlyTimeMs(draft.interval)
      if (intervalMs == null || intervalMs <= 0) {
        toast.error("Indique une répétition comme 30 min.")
        return
      }
      interval = formatOffsetMs(intervalMs)
    }
    const ok = await post({
      action: "schedule",
      templateId: draft.templateId,
      offset: formatOffsetMs(offsetMs),
      interval,
      kind: draft.kind,
      toastType: draft.toastType,
      title: draft.title.trim() || (draft.kind === "promo" ? "Promo" : ""),
      message: draft.message,
      durationMs: Math.max(2, Number(draft.durationSec) || 6) * 1000,
      enabled: draft.enabled,
    })
    if (!ok) return
    if (draft.kind === "promo") {
      const displayOk = await post({
        action: "promo-display",
        link: draft.link,
        cta: draft.cta,
      })
      if (!displayOk) return
    }
    toast.success(draft.templateId ? "Message mis à jour." : "Message ajouté.")
    setDraft(null)
  }

  return (
    <main className="cs-page cs-messages-page">
      <header className="cs-page-header">
        <div>
          <p className="cs-kicker">Live</p>
          <h1 className="cs-display" style={{ fontSize: "clamp(28px, 4vw, 38px)", margin: "8px 0" }}>
            Messages
          </h1>
        </div>
        <div className="cs-row" style={{ gap: 8 }}>
          <Link className="cs-btn cs-btn-secondary cs-btn-sm" href="/admin/regie/outils">
            Historique
          </Link>
          <CsButton size="sm" onClick={openCreate} disabled={busy || !coopstreamKey}>
            Nouveau message
          </CsButton>
        </div>
      </header>

      {loading ? (
        <CsLoading label="Chargement des messages" variant="page" bird />
      ) : (
        <>
          {snapshot?.degraded ? (
            <p className="cs-error">Les messages n’ont pas pu être chargés correctement.</p>
          ) : null}

          <section className="cs-messages-list" aria-label="Messages du live">
            {program.length === 0 ? (
              <p className="cs-mute">Aucun message. Ajoute-en un pour le stream.</p>
            ) : (
              program
                .slice()
                .sort((a, b) => a.offsetMs - b.offsetMs || a.templateId.localeCompare(b.templateId))
                .map((template) => {
                  const enabled = template.enabled !== false
                  const text = messageText(template)
                  return (
                    <article
                      key={template.templateId}
                      className="cs-message-row"
                      data-enabled={enabled}
                    >
                      <div className="cs-message-copy">
                        <strong>{text.primary}</strong>
                        {text.secondary ? <p>{text.secondary}</p> : null}
                        <p className="cs-message-meta">
                          <span>{template.kind === "promo" ? "Promotion" : "Notification"}</span>
                          <span>{formatFrenchCue(template.offsetMs, template.intervalMs)}</span>
                          <span>{enabled ? "Actif" : "Désactivé"}</span>
                        </p>
                      </div>
                      <div className="cs-message-controls">
                        <CsToggle
                          label={enabled ? "Désactiver le message" : "Activer le message"}
                          hideLabel
                          checked={enabled}
                          disabled={busy}
                          onChange={(next) =>
                            void post({
                              action: next ? "enable" : "disable",
                              templateId: template.templateId,
                            })
                          }
                        />
                        <CsMenu
                          compact
                          disabled={busy}
                          label={`Actions pour ${text.primary}`}
                          items={[
                            {
                              id: "edit",
                              label: "Modifier",
                              onSelect: () => openEdit(template),
                            },
                            {
                              id: "delete",
                              label: "Supprimer",
                              onSelect: () => {
                                if (!window.confirm("Supprimer ce message ?")) return
                                void post({ action: "cancel", templateId: template.templateId }).then((ok) => {
                                  if (ok) toast.success("Message supprimé.")
                                })
                              },
                            },
                          ]}
                        />
                      </div>
                    </article>
                  )
                })
            )}
          </section>

          <CsModal
            open={Boolean(draft)}
            title={draft?.templateId ? "Modifier le message" : "Nouveau message"}
            onClose={() => setDraft(null)}
          >
            {draft ? (
              <div className="cs-program-form">
                <div className="cs-row" style={{ gap: 8 }}>
                  <CsButton
                    size="sm"
                    variant={draft.kind === "toast" ? "primary" : "secondary"}
                    onClick={() => setDraft({ ...draft, kind: "toast" })}
                  >
                    Notification
                  </CsButton>
                  <CsButton
                    size="sm"
                    variant={draft.kind === "promo" ? "primary" : "secondary"}
                    onClick={() => setDraft({ ...draft, kind: "promo" })}
                  >
                    Promotion
                  </CsButton>
                </div>
                {draft.kind === "toast" ? (
                  <>
                    <CsField label="Message">
                      <CsInput
                        value={draft.title}
                        onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                      />
                    </CsField>
                    <CsField label="Détail" hint="Facultatif, affiché sous le message.">
                      <CsTextarea
                        value={draft.message}
                        onChange={(e) => setDraft({ ...draft, message: e.target.value })}
                      />
                    </CsField>
                  </>
                ) : (
                  <>
                    <CsField
                      label="Message"
                      hint="Une ligne par texte. Plusieurs lignes s’alternent à l’écran."
                    >
                      <CsTextarea
                        value={draft.message}
                        onChange={(e) => setDraft({ ...draft, message: e.target.value })}
                      />
                    </CsField>
                    <CsField label="Lien" hint="Facultatif, affiché sous le message sur /overlay-promo.">
                      <CsInput
                        value={draft.link}
                        onChange={(e) => setDraft({ ...draft, link: e.target.value })}
                        placeholder="https://…"
                      />
                    </CsField>
                    <CsField label="Label CTA" hint="Facultatif.">
                      <CsInput
                        value={draft.cta}
                        onChange={(e) => setDraft({ ...draft, cta: e.target.value })}
                        placeholder="Voir les rediffs"
                      />
                    </CsField>
                  </>
                )}
                <CsField label="Moment" hint="Depuis le début du live, par exemple 10 min.">
                  <CsInput
                    value={draft.moment}
                    onChange={(e) => setDraft({ ...draft, moment: e.target.value })}
                  />
                </CsField>
                <CsToggle
                  label="Répéter"
                  checked={draft.repeat}
                  onChange={(repeat) => setDraft({ ...draft, repeat })}
                />
                {draft.repeat ? (
                  <CsField label="Répétition" hint="Par exemple 30 min.">
                    <CsInput
                      value={draft.interval}
                      onChange={(e) => setDraft({ ...draft, interval: e.target.value })}
                    />
                  </CsField>
                ) : null}
                <CsField label="Durée (secondes)">
                  <CsInput
                    value={draft.durationSec}
                    onChange={(e) => setDraft({ ...draft, durationSec: e.target.value })}
                  />
                </CsField>
                <CsToggle
                  label="Activer le message"
                  checked={draft.enabled}
                  onChange={(enabled) => setDraft({ ...draft, enabled })}
                />
                <div className="cs-row" style={{ gap: 8, flexWrap: "wrap" }}>
                  <CsButton size="sm" variant="secondary" onClick={() => setPreview((value) => !value)}>
                    {preview ? "Masquer l’aperçu" : "Aperçu"}
                  </CsButton>
                  <CsButton size="sm" disabled={busy} onClick={() => void saveDraft()}>
                    Enregistrer
                  </CsButton>
                </div>
                {preview ? <IsolatedPreview draft={draft} /> : null}
              </div>
            ) : null}
          </CsModal>
        </>
      )}
    </main>
  )
}

function friendlyLiveError(error?: string) {
  if (!error) return ""
  if (error.includes("offset") || error.includes("intervalle")) {
    return "Le moment ou la répétition n’est pas valide."
  }
  if (error.includes("titre")) return "Le message est requis."
  return error
}

function messageText(template: RegieTemplate): { primary: string; secondary?: string } {
  if (template.kind === "promo") {
    const lines = parsePromoMessages(template.message)
    const primary = lines[0] || template.title || "Promotion"
    const rest = lines.slice(1)
    return rest.length ? { primary, secondary: rest.join(" · ") } : { primary }
  }
  const primary = template.title.trim() || template.message.trim() || "Notification"
  const secondary = template.message.trim()
  if (secondary && secondary !== primary) return { primary, secondary }
  return { primary }
}

function IsolatedPreview({ draft }: { draft: Draft }) {
  const messages = parsePromoMessages(draft.message)
  if (draft.kind === "promo") {
    return (
      <div className="cs-program-preview" aria-label="Aperçu de la promotion">
        <p className="cs-kicker">Aperçu</p>
        <div className="cs-program-preview-promo">
          <strong>{messages[0] || "Message de promotion"}</strong>
          {messages.length > 1 ? (
            <span>Puis : {messages.slice(1).join(" · ")}</span>
          ) : null}
          {draft.cta ? <span>{draft.cta}</span> : null}
          {draft.link ? <span>{draft.link.replace(/^https?:\/\//i, "")}</span> : null}
        </div>
      </div>
    )
  }
  return (
    <div className="cs-program-preview" aria-label="Aperçu de la notification">
      <p className="cs-kicker">Aperçu</p>
      <div className="cs-program-preview-toast">
        <strong>{draft.title || "Message"}</strong>
        {draft.message ? <p>{draft.message}</p> : null}
      </div>
    </div>
  )
}
