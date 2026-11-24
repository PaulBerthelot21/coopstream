"use client"

import Image from "next/image"
import { Music2 } from "lucide-react"
import { getOverlayPresetTheme } from "@/lib/overlay/presets"
import styles from "./music-card.module.css"

export function formatMusicTime(value: number) {
  const seconds = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`
}

export function MusicCard({ title, artist, position = 0, duration = 0, playing = true }: { title: string; artist?: string; position?: number; duration?: number; playing?: boolean }) {
  const visual = getOverlayPresetTheme("lecalme-rebrand")
  const total = Number.isFinite(duration) && duration > 0 ? duration : 0
  const elapsed = Math.max(0, Math.min(total || Infinity, Number.isFinite(position) ? position : 0))
  const progress = total ? elapsed / total * 100 : 0
  return <section aria-label={`En écoute : ${title}${artist ? ` · ${artist}` : ""}`} className={`${styles.card} ${playing ? styles.playing : ""}`}>
    <Image src={visual.assets!.backgroundUrl} alt="" fill unoptimized sizes="440px" className="pointer-events-none object-cover" />
    <div className={styles.shade} />
    <div className={styles.innerFrame} />
    <div className={styles.content}>
      <div className={styles.header}><span className={styles.rule} /><span>En écoute</span><span className={styles.rule} /></div>
      <div className={styles.track}>
        <div className={styles.disc} aria-hidden="true"><div className={styles.discGrooves} /><span className={styles.discLabel}><Music2 className="h-5 w-5" /></span></div>
        <div className={styles.metadata}><p className={styles.title}>{title}</p><p className={styles.artist}>{artist || "La bande-son du live"}</p></div>
        <div className={styles.equalizer} aria-hidden="true">{[0, 1, 2, 3, 4].map(index => <span key={index} style={{ animationDelay: `${index * -.23}s`, animationDuration: `${.65 + index * .13}s` }} />)}</div>
      </div>
      <div role="progressbar" aria-label="Progression du morceau" aria-valuemin={0} aria-valuemax={total || 100} aria-valuenow={total ? elapsed : 0} aria-valuetext={`${formatMusicTime(elapsed)} écoulées${total ? ` sur ${formatMusicTime(total)}` : ""}`} className={styles.progress}><div className={styles.progressFill} style={{ width: `${progress}%` }} /></div>
      <div className={styles.times}><span aria-label="Temps écoulé">{formatMusicTime(elapsed)}</span><span className={styles.duration} aria-label="Durée totale">{total ? formatMusicTime(total) : "--:--"}</span></div>
    </div>
  </section>
}
