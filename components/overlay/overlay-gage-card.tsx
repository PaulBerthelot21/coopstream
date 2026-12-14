"use client"

import { AnimatePresence, motion } from "framer-motion"

import type { GageSnapshot } from "@/lib/overlay/gage"

/** Gage de la roue dans l'overlay défis : « À faire » puis « Fait » quelques secondes. */
export function OverlayGageCard({ snapshot }: { snapshot: GageSnapshot | null }) {
  const gage = snapshot?.pending ?? snapshot?.recentlyDone ?? null
  const isDone = !snapshot?.pending && gage != null

  return (
    <AnimatePresence mode="popLayout" initial={false}>
      {gage ? (
        <motion.div
          key={`${gage.id}-${isDone ? "done" : "pending"}`}
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.25 }}
          className={[
            "mb-3 flex w-full max-w-xl items-center gap-3 rounded-2xl bg-black/80 px-5 py-3 ring-1 backdrop-blur-xl",
            isDone ? "ring-emerald-400/50" : "ring-amber-400/50",
          ].join(" ")}
        >
          <span
            className={[
              "shrink-0 rounded-md px-2 py-1 text-[10px] font-bold uppercase tracking-[0.18em]",
              isDone
                ? "bg-emerald-500/20 text-emerald-300"
                : "bg-amber-500/20 text-amber-300",
            ].join(" ")}
          >
            {isDone ? "Fait" : "À faire"}
          </span>
          <span
            className={[
              "line-clamp-2 min-w-0 text-sm font-medium text-white",
              isDone ? "line-through decoration-emerald-300/60" : "",
            ].join(" ")}
          >
            {gage.text}
          </span>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
