"use client"

import { useEffect, useRef, useState } from "react"
import { Volume2 } from "lucide-react"
import { MusicCard } from "@/components/music/music-card"
import { AnimatePresence, motion } from "framer-motion"
import type { MusicLibrary } from "@/lib/music/types"

export function OverlayMusic({ musicKey }: { musicKey: string }) {
  const audio = useRef<HTMLAudioElement>(null)
  const [library, setLibrary] = useState<MusicLibrary | null>(null)
  const [lease, setLease] = useState(false)
  const [audible, setAudible] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const [timeline, setTimeline] = useState({ trackId: "", position: 0, duration: 0 })
  const report = useRef({ status: "paused", trackId: "", ended: false })
  const attempted = useRef("")
  useEffect(() => {
    if (window.self !== window.top) return
    const playerId = crypto.randomUUID()
    let active = true
    let timer: ReturnType<typeof setTimeout>
    const tick = async () => {
      const snapshot = { ...report.current }
      try {
        const response = await fetch(`/api/music/player?key=${encodeURIComponent(musicKey)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ playerId, ...snapshot, position: audio.current?.currentTime ?? 0, duration: Number.isFinite(audio.current?.duration) ? audio.current?.duration : 0 }), signal: AbortSignal.timeout(4000) })
        if (!response.ok) throw new Error("Connexion indisponible")
        const data = await response.json() as { library: MusicLibrary; lease: boolean }
        if (!active) return
        if (snapshot.ended && report.current.trackId === snapshot.trackId) report.current.ended = false
        setLibrary(data.library)
        setLease(data.lease)
      } catch { if (active) { setLease(false); audio.current?.pause() } }
      if (active) timer = setTimeout(tick, 1000)
    }
    void tick()
    return () => { active = false; clearTimeout(timer) }
  }, [musicKey])
  useEffect(() => {
    const element = audio.current
    if (!element || !library) return
    if (!lease || !library.playing || !library.currentId) { element.pause(); attempted.current = ""; return }
    if (report.current.trackId !== library.currentId) {
      report.current = { status: "paused", trackId: library.currentId, ended: false }
      element.src = `/api/music/audio/${library.currentId}?key=${encodeURIComponent(musicKey)}`
      attempted.current = ""
    }
    element.volume = library.volume
    if (!attempted.current && !report.current.ended) {
      attempted.current = library.currentId
      void element.play().catch(error => { report.current.status = "error"; setAudible(false); setBlocked(error instanceof DOMException && error.name === "NotAllowedError") })
    }
  }, [library, lease, musicKey])
  const track = library?.tracks.find(t => t.id === library.currentId)
  const readTimeline = () => {
    const element = audio.current
    if (element) setTimeline({ trackId: report.current.trackId, position: element.currentTime, duration: Number.isFinite(element.duration) ? element.duration : 0 })
  }
  return <>
    {blocked && lease && library?.playing && <button type="button" className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-violet-300/40 bg-[#170d2b] px-5 py-4 text-sm font-semibold text-white" onClick={() => { void audio.current?.play().then(() => setBlocked(false)).catch(() => {}) }}><Volume2 className="h-5 w-5" />Activer le son</button>}
    <audio ref={audio} preload="auto" onTimeUpdate={readTimeline} onLoadedMetadata={readTimeline} onDurationChange={readTimeline} onPlaying={() => { report.current.status = "playing"; setAudible(true); readTimeline() }} onPause={() => { report.current.status = "paused"; setAudible(false) }} onError={() => { report.current.status = "error"; setAudible(false) }} onEnded={() => { report.current.ended = true; report.current.status = "paused"; attempted.current = ""; setAudible(false); if (audio.current) audio.current.currentTime = 0 }} />
    <AnimatePresence>{lease && audible && track && library?.playing && <motion.div key={track.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} className="w-full max-w-[440px]">
      <MusicCard title={track.title} artist={track.artist} position={timeline.trackId === track.id ? timeline.position : 0} duration={timeline.trackId === track.id ? timeline.duration : 0} />
    </motion.div>}</AnimatePresence>
  </>
}
