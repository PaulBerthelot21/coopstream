"use client"

import * as React from "react"
import Link from "next/link"

import { LiveHubArt } from "@/components/admin/live-hub-art"
import { CsPage } from "@/components/ds/page"
import {
  buildLiveHomeSummary,
  isTwitchLive,
  liveElapsedMs,
  obsHealthLabel,
  type LiveHomeOverlays,
  type LiveHomeSession,
} from "@/lib/live-home"
import { formatElapsedMs } from "@/lib/regie/time"
import type { RegieEvent, RegieTemplate } from "@/lib/regie/types"
import { useDeskIdentity } from "@/lib/use-desk-identity"

const TILES = [
  {
    href: "/admin/regie",
    title: "Programmation",
    description: "Événements ponctuels et récurrents.",
    space: "programmation",
  },
  {
    href: "/admin/animations",
    title: "Animations",
    description: "Objectifs, roue et réseaux sociaux.",
    space: "animations",
  },
] as const

const POLL_MS = 3000

type LiveSnapshot = {
  twitchLive: boolean
  session: LiveHomeSession
  program?: RegieTemplate[]
  templates?: RegieTemplate[]
  events?: RegieEvent[]
  overlays?: LiveHomeOverlays
  degraded?: boolean
}

export function LiveHome() {
  const { ready, channel, roomKey } = useDeskIdentity()
  const [snapshot, setSnapshot] = React.useState<LiveSnapshot | null>(null)
  const [gage, setGage] = React.useState<string | null>(null)
  const [loaded, setLoaded] = React.useState(false)
  const [now, setNow] = React.useState(() => Date.now())

  const refresh = React.useCallback(async (key: string) => {
    const [liveRes, gageRes] = await Promise.all([
      fetch(`/api/coopstream/rooms/${encodeURIComponent(key)}/live`, { cache: "no-store" }),
      fetch(`/api/coopstream/rooms/${encodeURIComponent(key)}/wheel-items/gage`, { cache: "no-store" }),
    ])

    if (liveRes.ok) {
      const data = (await liveRes.json()) as LiveSnapshot
      setSnapshot(data)
    }

    if (gageRes.ok) {
      const data = (await gageRes.json()) as { pending?: { text?: string } | null }
      setGage(data.pending?.text?.trim() || null)
    }
  }, [])

  React.useEffect(() => {
    if (!ready) return
    if (!roomKey) {
      setLoaded(true)
      return
    }

    let alive = true
    const boot = async () => {
      try {
        await refresh(roomKey)
      } finally {
        if (alive) setLoaded(true)
      }
    }
    void boot()
    const id = window.setInterval(() => {
      setNow(Date.now())
      void refresh(roomKey)
    }, POLL_MS)
    const tick = window.setInterval(() => setNow(Date.now()), 1000)
    return () => {
      alive = false
      window.clearInterval(id)
      window.clearInterval(tick)
    }
  }, [ready, roomKey, refresh])

  const session = snapshot?.session ?? null
  const live = isTwitchLive(Boolean(snapshot?.twitchLive), session)
  const elapsed = liveElapsedMs(session, now)
  const overlays = snapshot?.overlays ?? null
  const obs = loaded ? obsHealthLabel(overlays) : null
  const program = snapshot?.program ?? snapshot?.templates?.filter((item) => item.source === "twitch") ?? []
  const summary = loaded
    ? buildLiveHomeSummary({
        program,
        events: snapshot?.events ?? [],
        session,
        live,
        gage,
      })
    : null

  return (
    <CsPage className="cs-live-home">
      <header className="cs-live-home-head">
        <h1 className="cs-display">Live</h1>
        <p className="cs-live-status" aria-live="polite">
          {ready && channel ? (
            <span className="cs-live-status-item">@{channel}</span>
          ) : null}
          {loaded && snapshot && !snapshot.degraded ? (
            <span className={live ? "cs-badge cs-badge-live" : "cs-badge cs-badge-off"}>
              {live ? "En direct" : "Hors antenne"}
            </span>
          ) : null}
          {live ? (
            <span className="cs-live-status-item cs-live-chrono">{formatElapsedMs(elapsed)}</span>
          ) : null}
          {obs ? <span className="cs-live-status-item">{obs}</span> : null}
        </p>
      </header>

      <section aria-label="Outils Live" className="cs-live-tiles">
        {TILES.map((tile) => (
          <Link
            key={tile.href}
            href={tile.href}
            className="cs-home-tile cs-live-tile"
            data-space={tile.space}
            aria-label={`Ouvrir ${tile.title}`}
          >
            <LiveHubArt space={tile.space} />
            <span className="cs-home-tile-copy">
              <strong>{tile.title}</strong>
              <span>{tile.description}</span>
            </span>
          </Link>
        ))}
      </section>

      {summary ? (
        <p className="cs-live-summary">
          {summary.nextEvent ? (
            <span>
              Prochain : {summary.nextEvent.title}
              {summary.nextEvent.when === "en cours"
                ? " · en cours"
                : ` · ${summary.nextEvent.when}`}
            </span>
          ) : null}
          {summary.activeCount > 0 ? (
            <span>
              {summary.activeCount} événement{summary.activeCount > 1 ? "s" : ""} actif
              {summary.activeCount > 1 ? "s" : ""}
            </span>
          ) : null}
          {summary.gage ? <span>Gage en cours : {summary.gage}</span> : null}
        </p>
      ) : null}
    </CsPage>
  )
}
