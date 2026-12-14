"use client"

import * as React from "react"

import type { Cs2GsiSnapshot } from "@/lib/gsi/types"
import { HypeFx } from "@/components/overlay/hype-fx"

const POLL_MS = 800

export function OverlayScoreboard({
  coopstreamKey,
}: {
  coopstreamKey?: string
}) {
  const [snapshot, setSnapshot] = React.useState<Cs2GsiSnapshot | null>(null)

  React.useEffect(() => {
    let alive = true
    const key = coopstreamKey?.trim()
    const load = async () => {
      if (!key) return
      try {
        const res = await fetch(
          `/api/gsi/state?coopstreamKey=${encodeURIComponent(key)}`,
          { cache: "no-store" },
        )
        if (!res.ok) return
        const data = (await res.json()) as { snapshot?: Cs2GsiSnapshot | null }
        if (alive) setSnapshot(data.snapshot ?? null)
      } catch {
        // ignore
      }
    }
    void load()
    const id = window.setInterval(() => {
      void load()
    }, POLL_MS)
    return () => {
      alive = false
      window.clearInterval(id)
    }
  }, [coopstreamKey])

  const ready = Boolean(snapshot && snapshot.at > 0)

  return (
    <HypeFx coopstreamKey={coopstreamKey}>
      <div className="pointer-events-none flex h-full w-full items-start justify-center p-4 select-none">
        <div className="w-full max-w-[520px] overflow-hidden rounded-2xl border border-white/15 bg-black/75 px-4 py-3 ring-1 ring-white/10 backdrop-blur-xl">
          <div className="flex items-center justify-between gap-3">
            <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/55">
              CS2 Live HUD
            </div>
            <div className="text-[10px] font-mono text-white/40">
              {snapshot?.map ?? "en attente GSI"}
            </div>
          </div>

          {ready ? (
            <div className="mt-3 space-y-2">
              <div className="flex items-end justify-between gap-3">
                <div className="text-center">
                  <div className="text-[10px] uppercase tracking-wide text-sky-300/80">CT</div>
                  <div className="font-mono text-3xl font-bold text-sky-200">
                    {snapshot?.scoreCt ?? 0}
                  </div>
                </div>
                <div className="pb-1 text-center text-xs text-white/45">
                  Round {snapshot?.round ?? "—"}
                  <div className="mt-0.5 uppercase tracking-[0.16em] text-white/35">
                    {snapshot?.phase ?? "—"}
                  </div>
                </div>
                <div className="text-center">
                  <div className="text-[10px] uppercase tracking-wide text-orange-300/80">T</div>
                  <div className="font-mono text-3xl font-bold text-orange-200">
                    {snapshot?.scoreT ?? 0}
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-white/5 px-3 py-2 text-xs text-white/75 ring-1 ring-white/10">
                <span className="font-semibold text-white">
                  {snapshot?.name ?? "Joueur"}
                </span>
                <span className="mx-2 text-white/30">·</span>
                <span className="font-mono">
                  {snapshot?.kills ?? 0}/{snapshot?.deaths ?? 0}/{snapshot?.assists ?? 0}
                </span>
                <span className="mx-2 text-white/30">·</span>
                <span className="font-mono">
                  HP {snapshot?.health ?? "—"} / ARM {snapshot?.armor ?? "—"}
                </span>
              </div>
            </div>
          ) : (
            <div className="mt-3 text-sm text-white/45">
              Lance `npm run dev:gsi` et place le cfg GSI CS2.
            </div>
          )}
        </div>
      </div>
    </HypeFx>
  )
}
