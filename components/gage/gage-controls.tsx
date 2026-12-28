"use client"

import * as React from "react"
import { toast } from "sonner"
import { Check, Flame, Undo2 } from "lucide-react"

import { CsButton } from "@/components/ds/button"
import { CsLoading } from "@/components/ds/loading"
import { postGageAction, useGageSnapshot } from "@/lib/overlay/use-gage"

/** Gage en cours + compteur des gages terminés (tirage de la roue). */
export function GageControls({
  coopstreamKey,
  className,
  hideWhenIdle = false,
  compact = false,
  onUpdated,
  refreshNonce = 0,
}: {
  coopstreamKey: string
  className?: string
  hideWhenIdle?: boolean
  compact?: boolean
  onUpdated?: () => void
  refreshNonce?: number
}) {
  const key = coopstreamKey.trim()
  const { snapshot, setSnapshot, refresh, loaded } = useGageSnapshot(key)
  const [busy, setBusy] = React.useState(false)

  React.useEffect(() => {
    if (!refreshNonce) return
    void refresh()
  }, [refreshNonce, refresh])

  const act = React.useCallback(
    async (action: "done" | "cancel") => {
      const pending = snapshot?.pending
      if (!key || !pending) return
      setBusy(true)
      const { ok, snapshot: next } = await postGageAction(key, action, pending.id)
      setBusy(false)
      if (next) setSnapshot(next)
      if (ok) {
        toast.success(action === "done" ? "Gage marqué comme fait" : "Gage annulé")
        onUpdated?.()
      } else {
        toast.error("Impossible de mettre à jour le gage")
        void refresh()
      }
    },
    [key, snapshot?.pending, setSnapshot, refresh, onUpdated],
  )

  if (!key) return null

  if (!loaded) {
    if (hideWhenIdle) return null
    return (
      <CsLoading
        label="Chargement du gage"
        variant="block"
        className={className ?? "cs-gage-live"}
      />
    )
  }

  const pending = snapshot?.pending ?? null
  const doneCount = snapshot?.doneCount ?? 0
  const totalCount = snapshot?.totalCount ?? 0

  if (hideWhenIdle && !pending) return null

  return (
    <section className={className ?? "cs-card cs-gage-live"} data-compact={compact || undefined}>
      <div className="cs-gage-block">
        <div className="cs-gage-head">
          <span>
            <Flame className="size-4" strokeWidth={1.5} />
            Gage en cours
          </span>
        </div>

        {pending ? (
          <>
            <p className="cs-gage-text">{pending.text}</p>
            <div className="cs-gage-actions">
              <CsButton size="sm" disabled={busy} onClick={() => void act("done")}>
                <Check className="size-4" />
                Fait
              </CsButton>
              <CsButton size="sm" variant="secondary" disabled={busy} onClick={() => void act("cancel")}>
                <Undo2 className="size-4" />
                Annuler
              </CsButton>
            </div>
          </>
        ) : (
          <p className="cs-mute">Aucun gage en attente.</p>
        )}
      </div>

      <div className="cs-gage-done">
        <div className="cs-gage-head">
          <span>Gages terminés</span>
          <span className="cs-mute">
            {doneCount}/{totalCount}
          </span>
        </div>
      </div>
    </section>
  )
}
