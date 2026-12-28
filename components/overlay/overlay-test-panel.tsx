"use client"

import * as React from "react"
import Link from "next/link"
import { useOverlayPreset } from "./overlay-preset-provider"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  createOverlayTestEvent,
  OVERLAY_TEST_KINDS,
  publishOverlayTestEvent,
  type OverlayTestKind,
} from "@/lib/overlay/test-events"

const COOPSTREAM_KEY_STORAGE = "coopstream-last-coopstreamKey"

const PREVIEW_HREFS: Record<OverlayTestKind, string> = {
  follow: "/overlay-new-follower",
  sub: "/overlay-new-sub",
  raid: "/overlay-new-raid",
  gage: "/overlay-new-gage",
  sound: "/overlay-sound-cue",
}

const GAME_PREVIEW_HREFS = [
  { href: "/overlay-wheel-texte", title: "Roue" },
  { href: "/overlay-defi-carrousel", title: "Carrousel de défis" },
  { href: "/overlay-wheel-result", title: "Résultat de la roue" },
] as const

export function OverlayTestPanel({ embedded = false }: { embedded?: boolean }) {
  const [displayName, setDisplayName] = React.useState("BryanTest")
  const [coopstreamKey, setCoopstreamKey] = React.useState("")
  const { preset } = useOverlayPreset()
  const [busy, setBusy] = React.useState<OverlayTestKind | null>(null)
  const [origin, setOrigin] = React.useState("")

  React.useEffect(() => {
    try {
      setOrigin(window.location.origin)
      setCoopstreamKey(window.localStorage.getItem(COOPSTREAM_KEY_STORAGE) ?? "")

    } catch {
      // ignore
    }
  }, [])

  const fire = React.useCallback(
    async (kind: OverlayTestKind) => {
      const event = createOverlayTestEvent(kind, displayName)
      publishOverlayTestEvent(event)

      setBusy(kind)
      try {
        const roomKey = coopstreamKey.trim()
        if (!roomKey) {
          toast.error("coopstreamKey requise")
          return
        }
        const res = await fetch("/api/overlay/test", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind,
            displayName: event.displayName,
            coopstreamKey: roomKey,
            id: event.id,
            at: event.at,
          }),
        })
        if (!res.ok) {
          toast.error("Échec API test")
          return
        }
        toast.success(`${OVERLAY_TEST_KINDS.find((k) => k.id === kind)?.label} déclenché`)
      } catch {
        toast.error("Impossible de déclencher le test")
      } finally {
        setBusy(null)
      }
    },
    [coopstreamKey, displayName],
  )

  const content = (
    <>
      <div>
        <p className="cs-kicker">{embedded ? "Live" : "Overlays"}</p>
        {embedded ? (
          <h2 className="cs-display" style={{ fontSize: "clamp(22px, 3vw, 28px)", margin: "8px 0" }}>Test des alertes</h2>
        ) : (
          <h1 className="cs-display" style={{ fontSize: "clamp(30px, 4vw, 42px)", margin: "8px 0" }}>Test des alertes</h1>
        )}
        <p className="cs-mute" style={{ maxWidth: 520 }}>
          Déclenche un toast follow, sub ou raid sur les sources OBS de la même origine
        </p>
      </div>

      <div className="cs-card">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm text-muted-foreground">
              Pseudo affiché
            </span>
            <Input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="BryanTest"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm text-muted-foreground">
              Clé de la room (optionnel)
            </span>
            <Input
              value={coopstreamKey}
              onChange={(e) => setCoopstreamKey(e.target.value)}
              placeholder="ta clé room"
            />
          </label>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {OVERLAY_TEST_KINDS.map((kind) => {
            const href = (() => {
              const url = new URL(PREVIEW_HREFS[kind.id], origin || "http://localhost")
              if (preset !== "default") url.searchParams.set("preset", preset)
              if (coopstreamKey.trim()) {
                url.searchParams.set("coopstreamKey", coopstreamKey.trim())
              }
              return `${url.pathname}?${url.searchParams.toString()}`
            })()

            return (
              <div
                key={kind.id}
                className="cs-well flex flex-col gap-2"
              >
                <div className="text-sm font-semibold">{kind.label}</div>
                <div className="text-[11px] text-muted-foreground">{kind.description}</div>
                <Button
                  type="button"
                  size="sm"
                  disabled={busy === kind.id}
                  onClick={() => void fire(kind.id)}
                >
                  {busy === kind.id ? "…" : "Tester"}
                </Button>
                <Button asChild size="sm" variant="secondary">
                  <Link href={href} target="_blank">
                    Ouvrir overlay
                  </Link>
                </Button>
              </div>
            )
          })}
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {GAME_PREVIEW_HREFS.map((item) => {
            const href = (() => {
              const url = new URL(item.href, origin || "http://localhost")
              if (preset !== "default") url.searchParams.set("preset", preset)
              if (coopstreamKey.trim()) {
                url.searchParams.set("coopstreamKey", coopstreamKey.trim())
              }
              return `${url.pathname}?${url.searchParams.toString()}`
            })()

            return (
              <div key={item.href} className="cs-well flex flex-col gap-2">
                <div className="text-sm font-semibold">{item.title}</div>
                <div className="text-[11px] text-muted-foreground">{item.href}</div>
                <Button asChild size="sm" variant="secondary">
                  <Link href={href} target="_blank">
                    Ouvrir overlay
                  </Link>
                </Button>
              </div>
            )
          })}
        </div>

        <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
          Astuce OBS : garde tes sources follow / sub / raid ouvertes, puis clique{" "}
          <span className="text-foreground">Tester</span> ici. Le rendu apparaît dans
          le navigateur OBS (poll ~1s). Même origine obligatoire (
          {origin || "ton domaine"}).
        </p>
      </div>
    </>
  )

  if (embedded) return <section className="cs-controles-section">{content}</section>
  return <main className="cs-page">{content}</main>
}
