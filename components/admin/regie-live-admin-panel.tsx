"use client"

import * as React from "react"
import { toast } from "sonner"
import { BookMarked, Clapperboard, Timer } from "lucide-react"

import { BroadcastDesk } from "@/components/broadcast-desk"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { useRegieEventSub } from "@/lib/overlay/use-regie-eventsub"
import { formatElapsedMs, formatOffsetMs } from "@/lib/regie/time"
import {
  REGIE_DEFAULT_DURATION_MS,
  REGIE_TOAST_TYPES,
  type JournalEvent,
  type RegieEvent,
  type RegieTemplate,
} from "@/lib/regie/types"
import { formatPingAge } from "@/lib/overlay/heartbeat"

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
  events: RegieEvent[]
  journal?: JournalEvent[]
  subscriptionsOk?: boolean | null
  overlays: {
    connected: boolean
    lastPingAt: number | null
    overlays: { overlay: string; lastPingAt: number }[]
  }
  degraded?: boolean
}

const POLL_MS = 2000

export function RegieLiveAdminPanel() {
  const [coopstreamKey, setCoopstreamKey] = React.useState("")
  const [snapshot, setSnapshot] = React.useState<Snapshot | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [busy, setBusy] = React.useState(false)
  const [offset, setOffset] = React.useState("00:35:00")
  const [toastType, setToastType] = React.useState("info")
  const [title, setTitle] = React.useState("")
  const [message, setMessage] = React.useState("")
  const [durationSec, setDurationSec] = React.useState(
    String(Math.round(REGIE_DEFAULT_DURATION_MS / 1000)),
  )
  const [simCategory, setSimCategory] = React.useState("Simulation")
  const [preview, setPreview] = React.useState(false)
  const [now, setNow] = React.useState(() => Date.now())
  const [channel, setChannel] = React.useState("")
  const [markerText, setMarkerText] = React.useState("")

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
        if (alive) toast.error("Impossible de charger la régie.")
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
            body: JSON.stringify(body),
          },
        )
        const data = (await res.json().catch(() => ({}))) as { error?: string }
        if (!res.ok) {
          toast.error(data.error || "Action régie impossible.")
          return false
        }
        await refresh(coopstreamKey)
        return true
      } catch {
        toast.error("Action régie impossible.")
        return false
      } finally {
        setBusy(false)
      }
    },
    [coopstreamKey, refresh],
  )

  const elapsed =
    snapshot?.session != null
      ? Math.max(0, now - snapshot.session.startedAt)
      : 0

  const durationMs = Math.max(2, Number(durationSec) || 6) * 1000

  return (
    <main className="cs-page">
      <header className="cs-page-header">
        <div>
          <p className="cs-kicker">Live</p>
          <h1 className="cs-display" style={{ fontSize: "clamp(30px, 4vw, 42px)", margin: "8px 0" }}>Régie live</h1>
          <p className="cs-mute">
            État Twitch, chrono depuis le début du stream, santé des overlays et
            événements programmés. Ta room suffit : pas besoin d’un autre compte
            ouvert.
          </p>
        </div>
      </header>
      <BroadcastDesk />
      <section className="cs-panel">
        <div className="cs-row" style={{ justifyContent: "space-between" }}>
          <span className={snapshot?.twitchLive ? "cs-badge cs-badge-live" : "cs-badge cs-badge-off"}>
            {snapshot?.twitchLive ? "PGM" : "STBY"}
          </span>
          <span className="cs-mono">{snapshot?.session ? formatElapsedMs(elapsed) : "—"}</span>
        </div>
        <div className="flex flex-col gap-4" style={{ marginTop: 16 }}>
          {loading ? (
            <div className="space-y-3">
              <Skeleton className="h-8 w-40" />
              <Skeleton className="h-8 w-full" />
            </div>
          ) : (
            <>
              <div className="cs-status-grid">
                <StatusTile
                  label="Twitch"
                  value={
                    snapshot?.session?.source === "twitch" && snapshot.twitchLive
                      ? "ON"
                      : snapshot?.session?.source === "simulation"
                        ? "SIM"
                        : "OFF"
                  }
                  hint={
                    snapshot?.session?.source === "simulation"
                      ? "Simulation"
                      : snapshot?.session?.title || "Hors live"
                  }
                />
                <StatusTile
                  label="Chrono"
                  value={snapshot?.session ? formatElapsedMs(elapsed) : "—"}
                  hint="Depuis started_at"
                />
                <StatusTile
                  label="Catégorie"
                  value={snapshot?.session?.category || "—"}
                  hint={
                    snapshot?.subscriptionsOk === false
                      ? "Subscriptions EventSub incomplètes"
                      : snapshot?.eventsubStatus || eventsub || "EventSub"
                  }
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
              </div>
              {snapshot?.degraded ? (
                <p className="text-xs text-destructive">
                  Migration régie manquante : l’état n’est pas fiable.
                </p>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <Input
                  className="max-w-[200px]"
                  value={simCategory}
                  onChange={(e) => setSimCategory(e.target.value)}
                  placeholder="Catégorie simulation"
                />
                <Button
                  size="sm"
                  disabled={busy || snapshot?.session?.source === "twitch"}
                  onClick={() =>
                    void post({
                      action: "simulate-start",
                      category: simCategory,
                    })
                  }
                >
                  Démarrer simulation
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy || snapshot?.session?.source !== "simulation"}
                  onClick={() => void post({ action: "simulate-stop" })}
                >
                  Arrêter simulation
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => void post({ action: "reconcile" })}
                >
                  Réconcilier Helix
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy || !coopstreamKey}
                  onClick={() => {
                    void fetch(
                      `/api/coopstream/rooms/${encodeURIComponent(coopstreamKey)}/live?export=journal`,
                    )
                      .then(async (res) => {
                        if (!res.ok) throw new Error("export")
                        const blob = await res.blob()
                        const url = URL.createObjectURL(blob)
                        const a = document.createElement("a")
                        a.href = url
                        a.download = `coopstream-live-journal-${coopstreamKey}.json`
                        a.click()
                        URL.revokeObjectURL(url)
                      })
                      .catch(() => toast.error("Export journal impossible."))
                  }}
                >
                  Export journal JSON
                </Button>
              </div>
            </>
          )}
        </div>
      </section>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold">
            <Clapperboard className="h-4 w-4 text-primary" />
            Événement programmé
          </CardTitle>
          <CardDescription className="text-xs">
            Offset relatif au début du stream, par exemple 00:35:00. Source OBS :{" "}
            `/overlay-regie-toast?coopstreamKey=…`
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-xs text-muted-foreground">
              Temps (HH:MM:SS)
              <Input value={offset} onChange={(e) => setOffset(e.target.value)} />
            </label>
            <label className="grid gap-1 text-xs text-muted-foreground">
              Type de toast
              <select
                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                value={toastType}
                onChange={(e) => setToastType(e.target.value)}
              >
                {REGIE_TOAST_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-xs text-muted-foreground">
              Titre
              <Input value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label className="grid gap-1 text-xs text-muted-foreground">
              Durée (s)
              <Input
                value={durationSec}
                onChange={(e) => setDurationSec(e.target.value)}
              />
            </label>
          </div>
          <label className="grid gap-1 text-xs text-muted-foreground">
            Message
            <textarea
              className="min-h-[72px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setPreview((v) => !v)}
            >
              {preview ? "Masquer l’aperçu" : "Aperçu"}
            </Button>
            <Button
              size="sm"
              disabled={busy || !title.trim()}
              onClick={() =>
                void post({
                  action: "schedule",
                  offset,
                  toastType,
                  title,
                  message,
                  durationMs,
                }).then((ok) => {
                  if (ok) toast.success("Événement programmé.")
                })
              }
            >
              Programmer
            </Button>
          </div>
          {preview ? (
            <div className="rounded-2xl bg-black/80 px-4 py-3 text-white ring-1 ring-white/15">
              <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-white/55">
                {toastType}
              </div>
              <div className="mt-1 font-mono text-sm font-semibold">
                {title || "Titre"}
              </div>
              {message ? (
                <div className="mt-1 text-xs text-white/70">{message}</div>
              ) : null}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold">
            <Timer className="h-4 w-4 text-primary" />
            Liste des événements
            {snapshot?.session?.source === "simulation"
              ? " · simulation"
              : snapshot?.session?.source === "twitch"
                ? " · live Twitch"
                : ""}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {(snapshot?.templates.length ?? 0) === 0 ? (
            <p className="text-xs text-muted-foreground">Aucun événement préparé.</p>
          ) : (
            snapshot?.templates.map((template) => {
              const bound = snapshot.events.find(
                (event) => event.templateId === template.templateId,
              )
              return (
                <div
                  key={template.templateId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/60 px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium">
                      {formatOffsetMs(template.offsetMs)} · {template.title}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {template.toastType} · {Math.round(template.durationMs / 1000)}s
                      {bound ? ` · ${bound.status}` : " · préparé"}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy || !snapshot.twitchLive}
                      onClick={() =>
                        void post({
                          action: "trigger",
                          templateId: template.templateId,
                        })
                      }
                    >
                      Déclencher
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      onClick={() =>
                        void post({
                          action: "cancel",
                          templateId: template.templateId,
                        })
                      }
                    >
                      Annuler
                    </Button>
                  </div>
                </div>
              )
            })
          )}
        </CardContent>
      </Card>

      <Card className="cs-card-raised">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold">
            <BookMarked className="h-4 w-4 text-primary" />
            Journal du live
          </CardTitle>
          <CardDescription className="text-xs">
            Début, fin, changement de jeu, toasts et marqueurs, avec timecode
            relatif. Le JSON s’exporte pour un dérush ultérieur, sans lien
            direct avec Guigui Studio.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            <Input
              className="max-w-[280px]"
              value={markerText}
              onChange={(e) => setMarkerText(e.target.value)}
              placeholder="Marqueur manuel"
            />
            <Button
              size="sm"
              disabled={busy || !snapshot?.twitchLive}
              onClick={() =>
                void post({
                  action: "marker",
                  text: markerText || "Marqueur",
                }).then((ok) => {
                  if (ok) {
                    setMarkerText("")
                    toast.success("Marqueur ajouté.")
                  }
                })
              }
            >
              Ajouter un marqueur
            </Button>
          </div>
          {(snapshot?.journal?.length ?? 0) === 0 ? (
            <p className="text-xs text-muted-foreground">Aucun moment enregistré.</p>
          ) : (
            snapshot?.journal?.map((event) => (
              <div
                key={event.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/60 px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium">
                    {formatOffsetMs(event.offsetMs)} · {event.type}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {typeof event.payload?.text === "string"
                      ? event.payload.text
                      : typeof event.payload?.title === "string"
                        ? event.payload.title
                        : typeof event.payload?.to === "string"
                          ? String(event.payload.to)
                          : event.test
                            ? "test / simulation"
                            : "—"}
                  </div>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </main>
  )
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
