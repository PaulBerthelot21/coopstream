"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"

import { CsButton } from "@/components/ds/button"
import { CsField, CsInput, CsSelect, CsTextarea } from "@/components/ds/forms"
import { CsModal } from "@/components/ds/overlays"
import { CsLoading } from "@/components/ds/loading"
import { useRegieEventSub } from "@/lib/overlay/use-regie-eventsub"
import { parsePromoMessages } from "@/lib/overlay/promo"
import { formatElapsedMs, formatOffsetMs } from "@/lib/regie/time"
import {
  REGIE_DEFAULT_DURATION_MS,
  REGIE_TOAST_TYPES,
  type RegieEvent,
  type RegieTemplate,
} from "@/lib/regie/types"
import { formatPingAge } from "@/lib/overlay/heartbeat"
import { belongsToTemplate } from "@/lib/regie/occurrences"

type Snapshot = {
  serverTime: number
  twitchLive: boolean
  session: {
    id: string
    source: "twitch" | "simulation"
    startedAt: number
    elapsedMs: number
    category: string | null
    title: string | null
    eventsubStatus: string | null
  } | null
  eventsubStatus: string | null
  templates: RegieTemplate[]
  program?: RegieTemplate[]
  events: RegieEvent[]
  subscriptionsOk?: boolean | null
  overlays: {
    connected: boolean
    lastPingAt: number | null
    overlays: { overlay: string; lastPingAt: number }[]
  }
  degraded?: boolean
}

type Draft = {
  templateId?: string
  mode: "ponctuel" | "recurrent"
  kind: "toast" | "promo"
  offset: string
  interval: string
  toastType: string
  title: string
  message: string
  durationSec: string
  enabled: boolean
}

const POLL_MS = 2000

const EMPTY_DRAFT: Draft = {
  mode: "ponctuel",
  kind: "toast",
  offset: "00:35:00",
  interval: "00:30:00",
  toastType: "info",
  title: "",
  message: "",
  durationSec: String(Math.round(REGIE_DEFAULT_DURATION_MS / 1000)),
  enabled: true,
}

export function RegieLiveAdminPanel() {
  const [coopstreamKey, setCoopstreamKey] = React.useState("")
  const [snapshot, setSnapshot] = React.useState<Snapshot | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [busy, setBusy] = React.useState(false)
  const [now, setNow] = React.useState(() => Date.now())
  const [channel, setChannel] = React.useState("")
  const [draft, setDraft] = React.useState<Draft | null>(null)
  const [preview, setPreview] = React.useState(false)

  const eventsub = useRegieEventSub({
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
        if (alive) toast.error("Impossible de charger la programmation.")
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
      setNow(Date.now())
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
          toast.error(data.error || "Action de programmation impossible.")
          return false
        }
        await refresh(coopstreamKey)
        return true
      } catch {
        toast.error("Action de programmation impossible.")
        return false
      } finally {
        setBusy(false)
      }
    },
    [coopstreamKey, refresh],
  )

  const elapsed =
    snapshot?.session != null ? Math.max(0, now - snapshot.session.startedAt) : 0
  const twitchLive = snapshot?.session?.source === "twitch" && snapshot.twitchLive
  const program = snapshot?.program ?? snapshot?.templates.filter((item) => item.source === "twitch") ?? []

  const openCreate = () => {
    setPreview(false)
    setDraft({ ...EMPTY_DRAFT })
  }

  const openEdit = (template: RegieTemplate) => {
    setPreview(false)
    setDraft({
      templateId: template.templateId,
      mode: template.intervalMs ? "recurrent" : "ponctuel",
      kind: template.kind === "promo" ? "promo" : "toast",
      offset: formatOffsetMs(template.offsetMs),
      interval: formatOffsetMs(template.intervalMs ?? 30 * 60_000),
      toastType: template.toastType || "info",
      title: template.title,
      message: template.message,
      durationSec: String(Math.round(template.durationMs / 1000)),
      enabled: template.enabled !== false,
    })
  }

  const saveDraft = async () => {
    if (!draft) return
    if (draft.kind === "toast" && !draft.title.trim()) {
      toast.error("Le titre du toast est requis.")
      return
    }
    if (draft.kind === "promo" && parsePromoMessages(draft.message).length === 0) {
      toast.error("Ajoute au moins un message promo.")
      return
    }
    const ok = await post({
      action: "schedule",
      templateId: draft.templateId,
      offset: draft.offset,
      interval: draft.mode === "recurrent" ? draft.interval : undefined,
      kind: draft.kind,
      toastType: draft.toastType,
      title: draft.title.trim() || (draft.kind === "promo" ? "Promo" : ""),
      message: draft.message,
      durationMs: Math.max(2, Number(draft.durationSec) || 6) * 1000,
      enabled: draft.enabled,
    })
    if (ok) {
      toast.success(draft.templateId ? "Événement mis à jour." : "Événement ajouté.")
      setDraft(null)
    }
  }

  return (
    <main className="cs-page cs-regie-console">
      <header className="cs-page-header">
        <div>
          <p className="cs-kicker">Live</p>
          <h1 className="cs-display" style={{ fontSize: "clamp(28px, 4vw, 38px)", margin: "8px 0" }}>
            Programmation
          </h1>
          <p className="cs-mute">
            Prépare les toasts et promos qui partiront tout seuls pendant le live de Bryan.
          </p>
        </div>
        <div className="cs-row" style={{ gap: 8 }}>
          <Link className="cs-btn cs-btn-secondary cs-btn-sm" href="/admin/regie/outils">
            Journal et outils
          </Link>
          <CsButton size="sm" onClick={openCreate} disabled={busy || !coopstreamKey}>
            Nouvel événement
          </CsButton>
        </div>
      </header>

      {loading ? (
        <CsLoading label="Chargement de la programmation" variant="page" bird />
      ) : (
        <>
      <section className="cs-regie-banner" aria-label="État du direct">
            <span className={twitchLive ? "cs-badge cs-badge-live" : "cs-badge cs-badge-off"}>
              {twitchLive ? "En direct" : "Hors antenne"}
            </span>
            <StatusTile
              label="Twitch"
              value={twitchLive ? "ON" : snapshot?.session?.source === "simulation" ? "SIM" : "OFF"}
              hint={snapshot?.session?.title || "Hors live"}
            />
            <StatusTile
              label="Chrono"
              value={snapshot?.session ? formatElapsedMs(elapsed) : "—"}
              hint="Depuis le début"
            />
            <StatusTile
              label="Overlays"
              value={snapshot?.overlays.connected ? "OK" : "Hors ligne"}
              hint={
                snapshot?.overlays.lastPingAt
                  ? formatPingAge(now - snapshot.overlays.lastPingAt)
                  : "Aucun ping"
              }
            />
            <StatusTile
              label="EventSub"
              value={snapshot?.eventsubStatus || eventsub || "—"}
              hint={
                snapshot?.subscriptionsOk === false
                  ? "Subscriptions incomplètes"
                  : snapshot?.session?.category || "Catégorie"
              }
            />
      </section>
      {snapshot?.degraded ? (
        <p className="cs-error">Migration régie manquante : l’état n’est pas fiable.</p>
      ) : null}

      <section className="cs-program-timeline" aria-label="Programme du live">
        {program.length === 0 ? (
          <p className="cs-mute">Aucun événement préparé. Ajoute un toast ou une promo.</p>
        ) : (
          program
            .slice()
            .sort((a, b) => a.offsetMs - b.offsetMs || a.templateId.localeCompare(b.templateId))
            .map((template) => {
              const bound = (snapshot?.events ?? []).filter((event) =>
                belongsToTemplate(event.templateId, template.templateId),
              )
              const next = nextOccurrence(template, bound, snapshot?.session?.startedAt ?? null)
              return (
                <article key={template.templateId} className="cs-program-row" data-enabled={template.enabled !== false}>
                  <div className="cs-program-when">
                    <strong>{formatOffsetMs(template.offsetMs)}</strong>
                    <span>{template.intervalMs ? `puis toutes les ${formatOffsetMs(template.intervalMs)}` : "ponctuel"}</span>
                  </div>
                  <div className="cs-program-body">
                    <div className="cs-program-title">
                      <span className="cs-badge">{template.kind === "promo" ? "Promo" : "Toast"}</span>
                      <strong>{template.title}</strong>
                    </div>
                    <p className="cs-mute">
                      {Math.round(template.durationMs / 1000)} s
                      {next ? ` · prochaine ${next}` : ""}
                      {` · ${statusLabel(template, bound)}`}
                    </p>
                  </div>
                  <div className="cs-program-actions">
                    <CsButton size="sm" variant="secondary" disabled={busy} onClick={() => openEdit(template)}>
                      Modifier
                    </CsButton>
                    <CsButton
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      onClick={() =>
                        void post({
                          action: template.enabled === false ? "enable" : "disable",
                          templateId: template.templateId,
                        })
                      }
                    >
                      {template.enabled === false ? "Activer" : "Désactiver"}
                    </CsButton>
                    <CsButton
                      size="sm"
                      variant="danger"
                      disabled={busy}
                      onClick={() =>
                        void post({ action: "cancel", templateId: template.templateId }).then((ok) => {
                          if (ok) toast.success("Événement supprimé.")
                        })
                      }
                    >
                      Supprimer
                    </CsButton>
                  </div>
                </article>
              )
            })
        )}
      </section>

      <CsModal
        open={Boolean(draft)}
        title={draft?.templateId ? "Modifier l’événement" : "Nouvel événement"}
        onClose={() => setDraft(null)}
      >
        {draft ? (
          <div className="cs-program-form">
            <div className="cs-row" style={{ gap: 8 }}>
              <CsButton
                size="sm"
                variant={draft.mode === "ponctuel" ? "primary" : "secondary"}
                onClick={() => setDraft({ ...draft, mode: "ponctuel" })}
              >
                Ponctuel
              </CsButton>
              <CsButton
                size="sm"
                variant={draft.mode === "recurrent" ? "primary" : "secondary"}
                onClick={() => setDraft({ ...draft, mode: "recurrent" })}
              >
                Récurrent
              </CsButton>
            </div>
            <div className="cs-row" style={{ gap: 8 }}>
              <CsButton
                size="sm"
                variant={draft.kind === "toast" ? "primary" : "secondary"}
                onClick={() => setDraft({ ...draft, kind: "toast" })}
              >
                Toast
              </CsButton>
              <CsButton
                size="sm"
                variant={draft.kind === "promo" ? "primary" : "secondary"}
                onClick={() => setDraft({ ...draft, kind: "promo" })}
              >
                Promo
              </CsButton>
            </div>
            <CsField
              label={draft.mode === "recurrent" ? "Première occurrence (HH:MM:SS)" : "Déclenchement (HH:MM:SS)"}
              hint="Temps écoulé depuis le début du live, par exemple 00:35:00."
            >
              <CsInput value={draft.offset} onChange={(e) => setDraft({ ...draft, offset: e.target.value })} />
            </CsField>
            {draft.mode === "recurrent" ? (
              <CsField label="Fréquence (HH:MM:SS)" hint="Exemple : 00:30:00 pour toutes les 30 minutes.">
                <CsInput value={draft.interval} onChange={(e) => setDraft({ ...draft, interval: e.target.value })} />
              </CsField>
            ) : null}
            {draft.kind === "toast" ? (
              <>
                <CsField label="Titre">
                  <CsInput value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
                </CsField>
                <CsField label="Style">
                  <CsSelect
                    value={draft.toastType}
                    onChange={(e) => setDraft({ ...draft, toastType: e.target.value })}
                  >
                    {REGIE_TOAST_TYPES.filter((type) => type !== "hype").map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </CsSelect>
                </CsField>
              </>
            ) : (
              <CsField label="Titre interne">
                <CsInput
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  placeholder="Promo"
                />
              </CsField>
            )}
            <CsField
              label={draft.kind === "promo" ? "Messages (un par ligne, alternance)" : "Message"}
              hint={
                draft.kind === "promo"
                  ? "Plusieurs lignes = rotation définie, sans relancer une seconde logique."
                  : undefined
              }
            >
              <CsTextarea
                value={draft.message}
                onChange={(e) => setDraft({ ...draft, message: e.target.value })}
              />
            </CsField>
            <CsField label="Durée (s)">
              <CsInput
                value={draft.durationSec}
                onChange={(e) => setDraft({ ...draft, durationSec: e.target.value })}
              />
            </CsField>
            <div className="cs-row" style={{ gap: 8, flexWrap: "wrap" }}>
              <CsButton size="sm" variant="secondary" onClick={() => setPreview((value) => !value)}>
                {preview ? "Masquer l’aperçu" : "Aperçu isolé"}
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

function IsolatedPreview({ draft }: { draft: Draft }) {
  const messages = parsePromoMessages(draft.message)
  if (draft.kind === "promo") {
    return (
      <div className="cs-program-preview" aria-label="Aperçu isolé de la promo">
        <p className="cs-kicker">Aperçu isolé · hors antenne</p>
        <div className="cs-program-preview-promo">
          <strong>{messages[0] || "Message promo"}</strong>
          {messages.length > 1 ? (
            <span>Puis : {messages.slice(1).join(" · ")}</span>
          ) : null}
        </div>
      </div>
    )
  }
  return (
    <div className="cs-program-preview" aria-label="Aperçu isolé du toast">
      <p className="cs-kicker">Aperçu isolé · hors antenne</p>
      <div className="cs-program-preview-toast">
        <div className="cs-kicker">{draft.toastType}</div>
        <strong>{draft.title || "Titre"}</strong>
        {draft.message ? <p>{draft.message}</p> : null}
      </div>
    </div>
  )
}

function nextOccurrence(
  template: RegieTemplate,
  events: RegieEvent[],
  startedAt: number | null,
): string | null {
  if (startedAt != null) {
    const upcoming = events
      .filter((event) => event.status === "scheduled" || event.status === "queued")
      .sort((a, b) => a.dueAt - b.dueAt)[0]
    if (upcoming) return formatElapsedMs(Math.max(0, upcoming.dueAt - startedAt))
    if (events.some((event) => event.status === "playing")) return "en cours"
  }
  if (template.intervalMs) return formatOffsetMs(template.offsetMs)
  return formatOffsetMs(template.offsetMs)
}

function statusLabel(template: RegieTemplate, events: RegieEvent[]): string {
  if (template.enabled === false) return "désactivé"
  if (events.some((event) => event.status === "playing")) return "à l’antenne"
  if (events.some((event) => event.status === "queued")) return "en file"
  if (events.some((event) => event.status === "acked")) return "joué"
  if (events.some((event) => event.status === "stale")) return "manqué"
  if (events.some((event) => event.status === "scheduled")) return "programmé"
  return "préparé"
}

function StatusTile({
  label,
  value,
  hint,
}: {
  label: string
  value: string
  hint: string
}) {
  return (
    <div className="cs-status-tile">
      <span>{label}</span>
      <strong>{value}</strong>
      <em>{hint}</em>
    </div>
  )
}
