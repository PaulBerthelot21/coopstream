"use client"

import * as React from "react"
import { toast } from "sonner"
import {
  Copy,
  Disc3,
  Flame,
  Heart,
  Images,
  Megaphone,
  Sparkles,
  Volume2,
  Zap,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { GageControls } from "@/components/gage/gage-controls"
import { Input } from "@/components/ui/input"
import { OverlayStatusBadge } from "@/components/remote/overlay-status-badge"
import {
  createOverlayTestEvent,
  publishOverlayTestEvent,
  type OverlayTestKind,
} from "@/lib/overlay/test-events"
import {
  createWheelSpinEvent,
  publishWheelSpinEvent,
} from "@/lib/overlay/wheel-spin"
import {
  createClipItem,
  publishClipItem,
} from "@/lib/overlay/clips"

const COOPSTREAM_KEY_STORAGE = "coopstream-last-coopstreamKey"

const ACTIONS: {
  id: OverlayTestKind
  label: string
  hint: string
  icon: React.ComponentType<{ className?: string }>
  className: string
}[] = [
  {
    id: "follow",
    label: "Follow",
    hint: "Toast follower",
    icon: Heart,
    className: "from-pink-500/30 to-rose-600/20 border-pink-400/40",
  },
  {
    id: "sub",
    label: "Sub",
    hint: "Toast abonnement",
    icon: Sparkles,
    className: "from-violet-500/30 to-indigo-600/20 border-violet-400/40",
  },
  {
    id: "raid",
    label: "Raid",
    hint: "Toast raid",
    icon: Zap,
    className: "from-amber-500/30 to-orange-600/20 border-amber-400/40",
  },
  {
    id: "gage",
    label: "Gage",
    hint: "Toast gage live",
    icon: Flame,
    className: "from-red-500/35 to-orange-700/25 border-red-400/45",
  },
  {
    id: "sound",
    label: "Son",
    hint: "Cue audio OBS",
    icon: Volume2,
    className: "from-cyan-500/30 to-teal-600/20 border-cyan-400/40",
  },
]

export function RemotePanel({
  initialKey = "",
}: {
  initialKey?: string
}) {
  const [displayName, setDisplayName] = React.useState("Pote")
  const [coopstreamKey, setCoopstreamKey] = React.useState(initialKey)
  const [clipUrl, setClipUrl] = React.useState("")
  const [busy, setBusy] = React.useState<string | null>(null)
  const [origin, setOrigin] = React.useState("")
  const [lastFired, setLastFired] = React.useState<string>("")

  React.useEffect(() => {
    try {
      setOrigin(window.location.origin)
      if (!initialKey.trim()) {
        setCoopstreamKey(window.localStorage.getItem(COOPSTREAM_KEY_STORAGE) ?? "")
      }
    } catch {
      // ignore
    }
  }, [initialKey])

  React.useEffect(() => {
    if (!coopstreamKey.trim()) return
    try {
      window.localStorage.setItem(COOPSTREAM_KEY_STORAGE, coopstreamKey.trim())
    } catch {
      // ignore
    }
  }, [coopstreamKey])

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
          toast.error("Échec du déclenchement")
          return
        }
        setLastFired(`${ACTIONS.find((a) => a.id === kind)?.label ?? kind} · ${event.displayName}`)
        toast.success("Envoyé sur le live")
      } catch {
        toast.error("Impossible d’envoyer")
      } finally {
        setBusy(null)
      }
    },
    [coopstreamKey, displayName],
  )

  const shareUrl = React.useMemo(() => {
    if (!origin) return ""
    const url = new URL("/remote", origin)
    if (coopstreamKey.trim()) url.searchParams.set("coopstreamKey", coopstreamKey.trim())
    return url.toString()
  }, [origin, coopstreamKey])

  const copyShare = React.useCallback(async () => {
    if (!shareUrl) return
    try {
      await navigator.clipboard.writeText(shareUrl)
      toast.success("Lien télécommande copié")
    } catch {
      toast.error("Copie impossible")
    }
  }, [shareUrl])

  const fireWheel = React.useCallback(async () => {
    setBusy("wheel")
    const event = createWheelSpinEvent({
      reason: "remote",
      displayName,
    })
    publishWheelSpinEvent(event)
    try {
      const roomKey = coopstreamKey.trim()
      if (!roomKey) {
        toast.error("coopstreamKey requise")
        return
      }
      const res = await fetch("/api/overlay/wheel-spin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          coopstreamKey: roomKey,
          reason: "remote",
          displayName,
          event,
        }),
      })
      if (!res.ok) {
        toast.error("Roue : échec")
        return
      }
      setLastFired(`Roue · ${displayName}`)
      toast.success("Roue lancée")
    } catch {
      toast.error("Roue : impossible")
    } finally {
      setBusy(null)
    }
  }, [coopstreamKey, displayName])

  const fireClip = React.useCallback(async () => {
    const url = clipUrl.trim()
    if (!url) {
      toast.error("URL image/clip requise")
      return
    }
    setBusy("clip")
    const item = createClipItem({
      url,
      caption: `Envoyé par ${displayName}`,
      from: displayName,
    })
    publishClipItem(item)
    try {
      const roomKey = coopstreamKey.trim()
      if (!roomKey) {
        toast.error("coopstreamKey requise")
        return
      }
      const res = await fetch("/api/overlay/clips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          coopstreamKey: roomKey,
          url: item.url,
          caption: item.caption,
          from: item.from,
          id: item.id,
          at: item.at,
        }),
      })
      if (!res.ok) {
        toast.error("Clip : échec")
        return
      }
      setClipUrl("")
      setLastFired(`Clip · ${displayName}`)
      toast.success("Clip envoyé au wall")
    } catch {
      toast.error("Clip : impossible")
    } finally {
      setBusy(null)
    }
  }, [clipUrl, coopstreamKey, displayName])

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col gap-5 px-4 py-6 pb-10">
      <header className="space-y-2">
        <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card/50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          <Megaphone className="h-3.5 w-3.5 text-primary" />
          Télécommande potes
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">Contrôle live</h1>
        <p className="text-sm text-muted-foreground">
          Touche un bouton pour balancer un toast, un gage ou un son sur les overlays OBS.
        </p>
      </header>

      <section className="space-y-3 rounded-2xl border border-border/60 bg-card/40 p-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Pseudo affiché
          </span>
          <Input
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Ton pseudo"
            className="h-12 text-base"
            autoComplete="off"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            coopstreamKey
          </span>
          <Input
            value={coopstreamKey}
            onChange={(e) => setCoopstreamKey(e.target.value)}
            placeholder="clé de la room"
            className="h-12 font-mono text-sm"
            autoComplete="off"
          />
        </label>
        <OverlayStatusBadge coopstreamKey={coopstreamKey} />
        <Button
          type="button"
          variant="outline"
          className="h-11 w-full gap-2"
          onClick={() => void copyShare()}
          disabled={!shareUrl}
        >
          <Copy className="h-4 w-4" />
          Copier le lien à partager
        </Button>
      </section>

      <section className="grid grid-cols-2 gap-3">
        {ACTIONS.map((action) => {
          const Icon = action.icon
          const isBusy = busy === action.id
          return (
            <button
              key={action.id}
              type="button"
              disabled={Boolean(busy)}
              onClick={() => void fire(action.id)}
              className={[
                "relative flex min-h-[118px] flex-col items-start justify-between rounded-2xl border bg-gradient-to-br p-4 text-left transition",
                "active:scale-[0.98] disabled:opacity-60",
                action.className,
              ].join(" ")}
            >
              <Icon className="h-6 w-6 text-foreground/90" />
              <div>
                <div className="text-lg font-semibold tracking-tight">
                  {isBusy ? "…" : action.label}
                </div>
                <div className="text-[11px] text-muted-foreground">{action.hint}</div>
              </div>
            </button>
          )
        })}
        <button
          type="button"
          disabled={Boolean(busy)}
          onClick={() => void fireWheel()}
          className="relative flex min-h-[118px] flex-col items-start justify-between rounded-2xl border border-fuchsia-400/40 bg-gradient-to-br from-fuchsia-500/30 to-purple-700/20 p-4 text-left transition active:scale-[0.98] disabled:opacity-60"
        >
          <Disc3 className="h-6 w-6 text-foreground/90" />
          <div>
            <div className="text-lg font-semibold tracking-tight">
              {busy === "wheel" ? "…" : "Roue"}
            </div>
            <div className="text-[11px] text-muted-foreground">Lance un tirage</div>
          </div>
        </button>
      </section>

      <GageControls coopstreamKey={coopstreamKey} />

      <section className="space-y-3 rounded-2xl border border-border/60 bg-card/40 p-4">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Images className="h-4 w-4 text-primary" />
          Wall de clips
        </div>
        <Input
          value={clipUrl}
          onChange={(e) => setClipUrl(e.target.value)}
          placeholder="https://… image ou gif"
          className="h-12 text-sm"
          autoComplete="off"
        />
        <Button
          type="button"
          className="h-11 w-full"
          disabled={Boolean(busy)}
          onClick={() => void fireClip()}
        >
          {busy === "clip" ? "Envoi…" : "Envoyer au wall OBS"}
        </Button>
      </section>

      {lastFired ? (
        <p className="rounded-xl border border-border/50 bg-background/50 px-3 py-2 text-center text-xs text-muted-foreground">
          Dernier envoi : <span className="text-foreground">{lastFired}</span>
        </p>
      ) : null}

      <p className="text-[11px] leading-relaxed text-muted-foreground">
        OBS doit avoir les sources toast (`/overlay-new-*`) et `/overlay-sound-cue`
        ouvertes avec la même `coopstreamKey`.
      </p>
    </div>
  )
}
