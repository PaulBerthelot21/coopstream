"use client"

import * as React from "react"
import { toast } from "sonner"
import { Check, Flame, Undo2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { postGageAction, useGageSnapshot } from "@/lib/overlay/use-gage"

/** Gage en cours + boutons « Fait » / « Annuler » (utilisé sur /remote et /admin/challenges). */
export function GageControls({
  coopstreamKey,
  className,
}: {
  coopstreamKey: string
  className?: string
}) {
  const key = coopstreamKey.trim()
  const { snapshot, setSnapshot, refresh, loaded } = useGageSnapshot(key)
  const [busy, setBusy] = React.useState(false)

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
      } else {
        toast.error("Impossible de mettre à jour le gage")
        void refresh()
      }
    },
    [key, snapshot?.pending, setSnapshot, refresh],
  )

  if (!key) return null

  if (!loaded) {
    return (
      <section
        className={
          className ?? "space-y-3 rounded-2xl border border-border/60 bg-card/40 p-4"
        }
        role="status"
        aria-label="Chargement du gage"
      >
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-12 w-full rounded-xl" />
      </section>
    )
  }

  const pending = snapshot?.pending ?? null
  const done = snapshot?.recentlyDone ?? null

  return (
    <section
      className={
        className ?? "space-y-3 rounded-2xl border border-border/60 bg-card/40 p-4"
      }
    >
      <div className="flex items-center justify-between gap-2 text-sm font-semibold">
        <span className="flex items-center gap-2">
          <Flame className="h-4 w-4 text-primary" />
          Gage en cours
        </span>
        {snapshot ? (
          <span className="font-mono text-[11px] font-normal text-muted-foreground">
            {snapshot.doneCount}/{snapshot.totalCount} faits
          </span>
        ) : null}
      </div>

      {pending ? (
        <>
          <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-2">
            <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-300">
              À faire
            </div>
            <div className="mt-0.5 text-sm font-medium">{pending.text}</div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              className="h-11 gap-2"
              disabled={busy}
              onClick={() => void act("done")}
            >
              <Check className="h-4 w-4" />
              Fait
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-11 gap-2"
              disabled={busy}
              onClick={() => void act("cancel")}
            >
              <Undo2 className="h-4 w-4" />
              Annuler
            </Button>
          </div>
        </>
      ) : done ? (
        <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/10 px-3 py-2">
          <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-300">
            Fait
          </div>
          <div className="mt-0.5 text-sm font-medium">{done.text}</div>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          Aucun gage en attente. Lance la roue pour en tirer un.
        </p>
      )}
    </section>
  )
}
