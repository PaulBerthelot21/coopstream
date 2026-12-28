"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"

import { CsButton } from "@/components/ds/button"
import { CsField, CsInput } from "@/components/ds/forms"
import { CsLoading } from "@/components/ds/loading"
import { formatOffsetMs } from "@/lib/regie/time"
import type { JournalEvent } from "@/lib/regie/types"

type Snapshot = {
  twitchLive: boolean
  session: { source: "twitch" | "simulation"; title: string | null } | null
  journal?: JournalEvent[]
}

export function ProgrammationOutilsPanel() {
  const [coopstreamKey, setCoopstreamKey] = React.useState("")
  const [snapshot, setSnapshot] = React.useState<Snapshot | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [loading, setLoading] = React.useState(true)
  const [simCategory, setSimCategory] = React.useState("Simulation")
  const [markerText, setMarkerText] = React.useState("")

  const refresh = React.useCallback(async (key: string) => {
    const res = await fetch(`/api/coopstream/rooms/${encodeURIComponent(key)}/live`, {
      cache: "no-store",
    })
    if (!res.ok) return
    setSnapshot((await res.json()) as Snapshot)
  }, [])

  React.useEffect(() => {
    let alive = true
    const boot = async () => {
      try {
        const res = await fetch("/api/coopstream/rooms/me", { cache: "no-store" })
        if (!res.ok || !alive) return
        const data = (await res.json()) as { coopstreamKey?: string }
        const key = data.coopstreamKey?.trim() ?? ""
        setCoopstreamKey(key)
        if (key) await refresh(key)
      } finally {
        if (alive) setLoading(false)
      }
    }
    void boot()
    return () => {
      alive = false
    }
  }, [refresh])

  const post = async (body: Record<string, unknown>) => {
    if (!coopstreamKey) return false
    setBusy(true)
    try {
      const res = await fetch(`/api/coopstream/rooms/${encodeURIComponent(coopstreamKey)}/live`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        toast.error(data.error || "Action impossible.")
        return false
      }
      await refresh(coopstreamKey)
      return true
    } catch {
      toast.error("Action impossible.")
      return false
    } finally {
      setBusy(false)
    }
  }

  const simulating = snapshot?.session?.source === "simulation"

  return (
    <main className="cs-page">
      <header className="cs-page-header">
        <div>
          <p className="cs-kicker">Live</p>
          <h1 className="cs-display" style={{ fontSize: "clamp(28px, 4vw, 38px)", margin: "8px 0" }}>
            Historique
          </h1>
          <p className="cs-mute">
            Journal du live, export, simulation et réconciliation. La simulation n’envoie rien sur les overlays de production.
          </p>
        </div>
        <Link className="cs-btn cs-btn-secondary cs-btn-sm" href="/admin/regie">
          Retour aux messages
        </Link>
      </header>

      {loading ? (
        <CsLoading label="Chargement du journal" variant="block" />
      ) : (
        <>
      <section className="cs-program-tools">
        <CsField label="Catégorie de simulation">
          <CsInput value={simCategory} onChange={(e) => setSimCategory(e.target.value)} />
        </CsField>
        <div className="cs-row" style={{ gap: 8, flexWrap: "wrap" }}>
          <CsButton
            size="sm"
            disabled={busy || snapshot?.session?.source === "twitch"}
            onClick={() => void post({ action: "simulate-start", category: simCategory })}
          >
            Démarrer la simulation
          </CsButton>
          <CsButton
            size="sm"
            variant="secondary"
            disabled={busy || !simulating}
            onClick={() => void post({ action: "simulate-stop" })}
          >
            Arrêter la simulation
          </CsButton>
          <CsButton size="sm" variant="secondary" disabled={busy} onClick={() => void post({ action: "reconcile" })}>
            Réconcilier Helix
          </CsButton>
          <CsButton
            size="sm"
            variant="secondary"
            disabled={busy || !coopstreamKey}
            onClick={() => {
              void fetch(`/api/coopstream/rooms/${encodeURIComponent(coopstreamKey)}/live?export=journal`)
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
          </CsButton>
        </div>
        <div className="cs-row" style={{ gap: 8, flexWrap: "wrap" }}>
          <CsInput
            value={markerText}
            onChange={(e) => setMarkerText(e.target.value)}
            placeholder="Marqueur manuel"
          />
          <CsButton
            size="sm"
            variant="secondary"
            disabled={busy || !snapshot?.twitchLive}
            onClick={() =>
              void post({ action: "marker", text: markerText || "Marqueur" }).then((ok) => {
                if (ok) setMarkerText("")
              })
            }
          >
            Ajouter un marqueur
          </CsButton>
        </div>
      </section>

      <section className="cs-program-journal" aria-label="Journal du live">
        {(snapshot?.journal?.length ?? 0) === 0 ? (
          <p className="cs-mute">Aucun moment enregistré.</p>
        ) : (
          snapshot?.journal?.map((event) => (
            <article key={event.id} className="cs-program-row">
              <div className="cs-program-when">
                <strong>{formatOffsetMs(event.offsetMs)}</strong>
                <span>{event.type}</span>
              </div>
              <p className="cs-mute">
                {typeof event.payload?.text === "string"
                  ? event.payload.text
                  : typeof event.payload?.title === "string"
                    ? event.payload.title
                    : event.test
                      ? "test / simulation"
                      : "—"}
              </p>
            </article>
          ))
        )}
      </section>
        </>
      )}
    </main>
  )
}
