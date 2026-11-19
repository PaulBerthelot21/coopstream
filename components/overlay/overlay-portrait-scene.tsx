"use client"

import { OverlayIntroCountdown } from "./overlay-intro-countdown"
import { OverlayIntroParticles } from "./overlay-intro-particles"

export function OverlayPortraitScene({ variant, title, subtitle, startSeconds = 300, fx }: { variant: "intro" | "pause" | "outro"; title?: string; subtitle: string; startSeconds?: number; fx: "off" | "low" | "medium" | "high" }) {
  const heading = title?.trim() || (variant === "intro" ? "Le live commence bientôt" : variant === "pause" ? "Petite pause" : "Merci d’avoir suivi")
  return <div className="pointer-events-none relative flex h-full w-full flex-col items-center justify-center gap-12 overflow-hidden bg-slate-950 px-12 py-20 text-center text-white">
    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_10%_25%,#7c3aed40,transparent_60%),radial-gradient(ellipse_at_90%_80%,#0ea5e930,transparent_60%)]" />
    <OverlayIntroParticles fx={fx} />
    <div className="relative w-full"><p className="mb-6 text-sm uppercase tracking-[.24em] text-white/55">{variant === "intro" ? "Bientôt en direct" : variant === "pause" ? "On se retrouve dans un instant" : "Stream terminé"}</p><h1 className="break-words text-[64px] font-black leading-[1.05] tracking-tight">{heading}</h1>{subtitle.trim() && <p className="mt-8 break-words text-2xl leading-relaxed text-white/70">{subtitle}</p>}</div>
    {variant === "intro" && <div className="relative w-full"><OverlayIntroCountdown startSeconds={startSeconds} /></div>}
  </div>
}
