"use client"

import { AnimatePresence, motion } from "framer-motion"

export function OverlayPromoCard({
  visible,
  cardKey,
  message,
  cta,
  link,
}: {
  visible: boolean
  cardKey: string
  message: string
  cta?: string | null
  link?: string | null
}) {
  const showCta = Boolean(cta || link)

  return (
    <div className="pointer-events-none flex h-full w-full items-end justify-center pb-10">
      <AnimatePresence>
        {visible && message ? (
          <motion.div
            key={cardKey}
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="flex max-w-[min(720px,92vw)] flex-col items-center gap-3 rounded-2xl bg-black/55 px-8 py-5 text-center text-white shadow-[0_12px_40px_rgba(0,0,0,0.35)] ring-1 ring-white/15 backdrop-blur-md"
          >
            <p className="text-balance text-2xl font-semibold tracking-tight sm:text-3xl">
              {message}
            </p>
            {showCta ? (
              <div className="flex flex-col items-center gap-1">
                {cta ? (
                  <span className="rounded-full bg-white/15 px-4 py-1.5 text-sm font-medium tracking-wide text-white">
                    {cta}
                  </span>
                ) : null}
                {link ? (
                  <span className="max-w-full truncate text-xs text-white/70">
                    {link.replace(/^https?:\/\//i, "")}
                  </span>
                ) : null}
              </div>
            ) : null}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}

const IS_DEV = process.env.NODE_ENV !== "production"

export function OverlayDevTestButton({
  label,
  onClick,
}: {
  label: string
  onClick: () => void
}) {
  if (!IS_DEV) return null
  return (
    <button
      type="button"
      onClick={onClick}
      className="pointer-events-auto fixed left-4 top-4 z-[9999] rounded-lg bg-black/60 px-3 py-2 text-xs font-medium text-white ring-1 ring-white/20 backdrop-blur hover:bg-black/75"
    >
      {label}
    </button>
  )
}
