"use client"

import * as React from "react"
import { toast } from "sonner"

import { GageControls } from "@/components/gage/gage-controls"
import { useOverlayPreset } from "@/components/overlay/overlay-preset-provider"
import { CsButton } from "@/components/ds/button"
import { CsField, CsInput } from "@/components/ds/forms"
import { CsModal } from "@/components/ds/overlays"
import { CsLoading } from "@/components/ds/loading"
import { createWheelSpinEvent, publishWheelSpinEvent } from "@/lib/overlay/wheel-spin"
import { postGageAction } from "@/lib/overlay/use-gage"

type WheelItem = {
  id: string
  text: string
  createdAt: number
  status?: "IDLE" | "PENDING" | "DONE"
}

type WheelItemsEvent =
  | { type: "ADD"; payload: { text: string } }
  | { type: "DELETE"; payload: { id: string } }
  | { type: "UPDATE"; payload: { id: string; text: string } }

const SLICE_COLORS = ["#3f2a22", "#c2410c", "#7c2d12", "#a16207", "#44403c", "#9a3412"]

export function WheelAdminPanel() {
  const { preset, ready } = useOverlayPreset()
  const [coopstreamKey, setCoopstreamKey] = React.useState("")
  const [items, setItems] = React.useState<WheelItem[]>([])
  const [loading, setLoading] = React.useState(true)
  const [adding, setAdding] = React.useState(false)
  const [draftText, setDraftText] = React.useState("")
  const [editing, setEditing] = React.useState<WheelItem | null>(null)
  const [launching, setLaunching] = React.useState(false)
  const [resetting, setResetting] = React.useState(false)
  const [resetOpen, setResetOpen] = React.useState(false)
  const [gageRefreshNonce, setGageRefreshNonce] = React.useState(0)
  const hasLoadedRef = React.useRef(false)

  React.useEffect(() => {
    let alive = true
    const loadKey = async () => {
      try {
        const res = await fetch("/api/coopstream/rooms/me", { cache: "no-store" })
        if (!res.ok) {
          if (alive) setLoading(false)
          return
        }
        const data = (await res.json()) as { coopstreamKey?: string }
        const key = data?.coopstreamKey?.trim() ?? ""
        if (!alive) return
        setCoopstreamKey(key)
        if (!key) setLoading(false)
      } catch {
        if (alive) setLoading(false)
      }
    }
    void loadKey()
    return () => {
      alive = false
    }
  }, [])

  const refresh = React.useCallback(async () => {
    if (!coopstreamKey) return
    const initial = !hasLoadedRef.current
    if (initial) setLoading(true)
    try {
      const res = await fetch(
        `/api/coopstream/rooms/${encodeURIComponent(coopstreamKey)}/wheel-items`,
        { cache: "no-store" },
      )
      if (!res.ok) {
        toast.error(`Impossible de charger la roue (HTTP ${res.status}).`)
        return
      }
      const data = (await res.json()) as { items?: WheelItem[] }
      setItems(data.items ?? [])
    } catch {
      toast.error("Impossible de charger la roue.")
    } finally {
      hasLoadedRef.current = true
      if (initial) setLoading(false)
    }
  }, [coopstreamKey])

  React.useEffect(() => {
    void refresh()
  }, [refresh])

  const postEvent = React.useCallback(
    async (event: WheelItemsEvent) => {
      if (!coopstreamKey) return
      const res = await fetch(
        `/api/coopstream/rooms/${encodeURIComponent(coopstreamKey)}/wheel-items`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(event),
        },
      )
      if (!res.ok) {
        toast.error("Impossible de synchroniser la roue.")
        throw new Error("wheel")
      }
    },
    [coopstreamKey],
  )

  const saveText = async () => {
    const value = draftText.trim()
    if (!value) {
      toast.error("Texte requis")
      return
    }
    try {
      if (editing) {
        await postEvent({ type: "UPDATE", payload: { id: editing.id, text: value } })
        toast.success("Texte mis à jour")
      } else {
        await postEvent({ type: "ADD", payload: { text: value } })
        toast.success("Texte ajouté à la roue")
      }
      setAdding(false)
      setEditing(null)
      setDraftText("")
      await refresh()
    } catch {
      // toast déjà affiché
    }
  }

  const onDelete = async (id: string) => {
    if (!window.confirm("Supprimer ce texte de la roue ?")) return
    try {
      await postEvent({ type: "DELETE", payload: { id } })
      await refresh()
      toast.success("Texte supprimé")
    } catch {
      // toast déjà affiché
    }
  }

  const bumpGage = () => setGageRefreshNonce((n) => n + 1)

  const onRestore = async (id: string) => {
    if (!coopstreamKey) return
    const { ok } = await postGageAction(coopstreamKey, "restore", id)
    if (!ok) {
      toast.error("Impossible de remettre ce gage disponible.")
      return
    }
    await refresh()
    bumpGage()
    toast.success("Gage remis disponible")
  }

  const onReset = async () => {
    if (!coopstreamKey) return
    setResetting(true)
    try {
      const { ok } = await postGageAction(coopstreamKey, "reset")
      if (!ok) {
        toast.error("Impossible de réinitialiser la roue.")
        return
      }
      setResetOpen(false)
      await refresh()
      bumpGage()
      toast.success("Roue réinitialisée. Tous les gages sont disponibles.")
    } catch {
      toast.error("Impossible de réinitialiser la roue.")
    } finally {
      setResetting(false)
    }
  }

  const launchLive = async () => {
    if (!coopstreamKey) return
    if (!window.confirm("Lancer la roue sur l’overlay OBS maintenant ?")) return
    setLaunching(true)
    const event = createWheelSpinEvent({ reason: "admin" })
    publishWheelSpinEvent(event)
    try {
      const res = await fetch("/api/overlay/wheel-spin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          coopstreamKey,
          reason: "admin",
          event,
        }),
      })
      if (!res.ok) {
        toast.error("Impossible de lancer la roue.")
        return
      }
      toast.success("Tirage envoyé à l’overlay.")
      window.setTimeout(() => {
        void refresh()
      }, 1200)
    } catch {
      toast.error("Impossible de lancer la roue.")
    } finally {
      setLaunching(false)
    }
  }

  const pending = items.find((item) => item.status === "PENDING")
  const slices = items.length
    ? items
        .map((_, index) => {
          const start = (index / items.length) * 360
          const end = ((index + 1) / items.length) * 360
          return `${SLICE_COLORS[index % SLICE_COLORS.length]} ${start}deg ${end}deg`
        })
        .join(", ")
    : "#3f2a22 0deg 360deg"

  return (
    <section className="cs-wheel-board" aria-label="Roue des gages">
      <div className="cs-wheel-visual" aria-label="Aperçu isolé de la roue">
        {!ready ? (
          <CsLoading label="Chargement de la roue" variant="block" />
        ) : preset === "lecalme-rebrand" ? (
          <div className="cs-wheel-reel" aria-hidden="true">
            {(items.length ? items : [{ id: "empty", text: "—" }]).slice(0, 3).map((item) => (
              <div key={item.id} className="cs-wheel-reel-row" data-pending={item.id === pending?.id}>
                {item.text}
              </div>
            ))}
          </div>
        ) : (
          <div className="cs-wheel-disc" style={{ backgroundImage: `conic-gradient(${slices})` }}>
            <span>{items.length || "—"}</span>
          </div>
        )}

        {coopstreamKey ? (
          <GageControls
            coopstreamKey={coopstreamKey}
            className="cs-gage-live"
            compact
            refreshNonce={gageRefreshNonce}
            onUpdated={() => void refresh()}
          />
        ) : null}

        <CsButton
          size="sm"
          variant="secondary"
          disabled={!coopstreamKey || items.length === 0 || launching}
          onClick={() => void launchLive()}
        >
          Lancer sur OBS
        </CsButton>
      </div>

      <div className="cs-wheel-manage">
        <div className="cs-anim-toolbar">
          <CsButton
            size="sm"
            onClick={() => {
              setEditing(null)
              setDraftText("")
              setAdding(true)
            }}
            disabled={!coopstreamKey}
          >
            Ajouter un gage
          </CsButton>
          <CsButton
            size="sm"
            variant="secondary"
            disabled={!coopstreamKey || items.length === 0 || resetting}
            onClick={() => setResetOpen(true)}
          >
            Réinitialiser la roue
          </CsButton>
        </div>

        {loading ? (
          <CsLoading label="Chargement des gages" variant="block" />
        ) : items.length === 0 ? (
          <p className="cs-mute">Aucun texte pour l’instant.</p>
        ) : (
          <div className="cs-wheel-list">
            {items.map((item) => (
              <article key={item.id} className="cs-wheel-row" data-status={item.status ?? "IDLE"}>
                <div className="min-w-0">
                  <strong>{item.text}</strong>
                  <span className="cs-mute">
                    {item.status === "PENDING" ? "À faire" : item.status === "DONE" ? "Fait" : "Disponible"}
                  </span>
                </div>
                <div className="cs-row" style={{ gap: 6 }}>
                  {item.status === "DONE" ? (
                    <CsButton
                      size="sm"
                      variant="secondary"
                      onClick={() => void onRestore(item.id)}
                    >
                      Remettre disponible
                    </CsButton>
                  ) : null}
                  <CsButton
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setAdding(false)
                      setEditing(item)
                      setDraftText(item.text)
                    }}
                  >
                    Modifier
                  </CsButton>
                  <CsButton size="sm" variant="danger" onClick={() => void onDelete(item.id)}>
                    Supprimer
                  </CsButton>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <CsModal
        open={adding || Boolean(editing)}
        title={editing ? "Modifier le gage" : "Ajouter un gage"}
        onClose={() => {
          setAdding(false)
          setEditing(null)
        }}
      >
        <div className="cs-program-form">
          <CsField label="Texte">
            <CsInput value={draftText} onChange={(e) => setDraftText(e.target.value)} />
          </CsField>
          <CsButton size="sm" onClick={() => void saveText()}>
            Enregistrer
          </CsButton>
        </div>
      </CsModal>

      <CsModal
        open={resetOpen}
        title="Réinitialiser la roue"
        onClose={() => {
          if (!resetting) setResetOpen(false)
        }}
      >
        <div className="cs-program-form">
          <p className="cs-mute">
            Le gage en attente sera annulé et tous les gages redeviendront Disponibles.
            Les textes et l’historique sont conservés. Aucun tirage ne sera lancé.
          </p>
          <div className="cs-row" style={{ gap: 8 }}>
            <CsButton
              size="sm"
              variant="secondary"
              disabled={resetting}
              onClick={() => setResetOpen(false)}
            >
              Annuler
            </CsButton>
            <CsButton size="sm" variant="danger" loading={resetting} onClick={() => void onReset()}>
              Confirmer la réinitialisation
            </CsButton>
          </div>
        </div>
      </CsModal>
    </section>
  )
}
