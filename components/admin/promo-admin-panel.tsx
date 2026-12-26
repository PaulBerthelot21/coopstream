"use client"

import * as React from "react"
import { toast } from "sonner"
import { Link2, Megaphone, Save, Timer } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import {
  PROMO_DEFAULT_DURATION_MS,
  PROMO_DEFAULT_INTERVAL_MS,
  parsePromoMessages,
} from "@/lib/overlay/promo"

type RoomResponse = {
  promoEnabled?: boolean | null
  promoMessage?: string | null
  promoLink?: string | null
  promoCta?: string | null
  promoIntervalMs?: number | null
  promoDurationMs?: number | null
}

function msToSecondsInput(ms: number | null | undefined, fallbackMs: number): string {
  const value =
    typeof ms === "number" && Number.isFinite(ms) && ms > 0 ? ms : fallbackMs
  return String(Math.round(value / 1000))
}

export function PromoAdminPanel() {
  const [coopstreamKey, setCoopstreamKey] = React.useState("")
  const [enabled, setEnabled] = React.useState(false)
  const [messages, setMessages] = React.useState("")
  const [link, setLink] = React.useState("")
  const [cta, setCta] = React.useState("")
  const [intervalSec, setIntervalSec] = React.useState(
    msToSecondsInput(null, PROMO_DEFAULT_INTERVAL_MS),
  )
  const [durationSec, setDurationSec] = React.useState(
    msToSecondsInput(null, PROMO_DEFAULT_DURATION_MS),
  )
  const [loading, setLoading] = React.useState(true)
  const [saving, setSaving] = React.useState(false)

  React.useEffect(() => {
    let alive = true
    const load = async () => {
      setLoading(true)
      try {
        const res = await fetch("/api/coopstream/rooms/me", { cache: "no-store" })
        if (!res.ok) return
        const data = (await res.json()) as { coopstreamKey?: string }
        const key = data.coopstreamKey?.trim() ?? ""
        if (!alive) return
        setCoopstreamKey(key)
        if (!key) return

        const roomRes = await fetch(
          `/api/coopstream/rooms/${encodeURIComponent(key)}`,
          { cache: "no-store" },
        )
        if (!roomRes.ok) return
        const room = (await roomRes.json()) as RoomResponse
        if (!alive) return
        setEnabled(Boolean(room.promoEnabled))
        setMessages(room.promoMessage ?? "")
        setLink(room.promoLink ?? "")
        setCta(room.promoCta ?? "")
        setIntervalSec(msToSecondsInput(room.promoIntervalMs, PROMO_DEFAULT_INTERVAL_MS))
        setDurationSec(msToSecondsInput(room.promoDurationMs, PROMO_DEFAULT_DURATION_MS))
      } catch {
        if (alive) toast.error("Impossible de charger la promo.")
      } finally {
        if (alive) setLoading(false)
      }
    }
    void load()
    return () => {
      alive = false
    }
  }, [])

  async function onSave() {
    if (!coopstreamKey) return

    const parsedMessages = parsePromoMessages(messages)
    if (enabled && parsedMessages.length === 0) {
      toast.error("Ajoute au moins un message quand la promo est activée.")
      return
    }

    const intervalMs = Math.round(Number(intervalSec) * 1000)
    const durationMs = Math.round(Number(durationSec) * 1000)
    if (!Number.isFinite(intervalMs) || intervalMs <= 0) {
      toast.error("Intervalle invalide.")
      return
    }
    if (!Number.isFinite(durationMs) || durationMs <= 0) {
      toast.error("Durée d’affichage invalide.")
      return
    }

    setSaving(true)
    try {
      const res = await fetch(
        `/api/coopstream/rooms/${encodeURIComponent(coopstreamKey)}/events`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "UPSERT_PROMO",
            payload: {
              enabled,
              messages: parsedMessages,
              link: link.trim() || undefined,
              cta: cta.trim() || undefined,
              intervalMs,
              durationMs,
            },
          }),
        },
      )
      if (!res.ok) {
        let detail = "Impossible de sauvegarder la promo."
        try {
          const errBody = (await res.json()) as { error?: string }
          if (typeof errBody.error === "string" && errBody.error.trim()) {
            detail = errBody.error.trim()
          }
        } catch {
          // ignore parse errors
        }
        toast.error(detail)
        return
      }
      toast.success("Promo sauvegardée.")
    } catch {
      toast.error("Impossible de sauvegarder la promo.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-6 py-8">
      <div className="space-y-1">
        <p className="text-xs text-muted-foreground">Live</p>
        <h1 className="text-[32px] font-medium tracking-tight">Promo live</h1>
        <p className="text-sm text-muted-foreground">Message, lien et rythme d’apparition sur OBS</p>
      </div>
      <Card className="border-border">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold">
            <Megaphone className="h-4 w-4 text-primary" />
            Promo live
          </CardTitle>
          <CardDescription className="text-xs">
            CTA intermittent pour OBS (`/overlay-promo`) : message, lien optionnel, rythme
            d’apparition. Scoped à ta room (`coopstreamKey`).
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {loading ? (
            <PromoFormSkeleton />
          ) : (
          <>
          <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-muted/30 px-3 py-2">
            <div className="min-w-0">
              <p className="text-sm font-medium">Activer la promo</p>
              <p className="text-xs text-muted-foreground">
                Si désactivée, l’overlay reste transparent.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant={enabled ? "default" : "outline"}
              onClick={() => setEnabled((v) => !v)}
              disabled={loading || !coopstreamKey}
            >
              {enabled ? "Activée" : "Coupée"}
            </Button>
          </div>

          <div className="grid gap-2">
            <label className="text-xs text-muted-foreground">
              Message(s) — un par ligne (rotation)
            </label>
            <textarea
              className="min-h-[110px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              placeholder={"abonne-toi\nrediffs sur YouTube"}
              value={messages}
              onChange={(e) => setMessages(e.target.value)}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-2">
              <label className="flex items-center gap-1 text-xs text-muted-foreground">
                <Link2 className="h-3.5 w-3.5" />
                Lien (optionnel)
              </label>
              <Input
                placeholder="https://youtube.com/@…"
                value={link}
                onChange={(e) => setLink(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <label className="text-xs text-muted-foreground">Label CTA (optionnel)</label>
              <Input
                placeholder="Voir les rediffs"
                value={cta}
                onChange={(e) => setCta(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-2">
              <label className="flex items-center gap-1 text-xs text-muted-foreground">
                <Timer className="h-3.5 w-3.5" />
                Intervalle entre apparitions (s)
              </label>
              <Input
                inputMode="numeric"
                placeholder="300"
                value={intervalSec}
                onChange={(e) => setIntervalSec(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <label className="text-xs text-muted-foreground">Durée d’affichage (s)</label>
              <Input
                inputMode="numeric"
                placeholder="8"
                value={durationSec}
                onChange={(e) => setDurationSec(e.target.value)}
              />
            </div>
          </div>
          </>
          )}
        </CardContent>
        <CardFooter className="justify-end border-t border-border bg-muted/40">
          <Button
            size="sm"
            className="gap-1.5"
            onClick={() => void onSave()}
            disabled={loading || saving || !coopstreamKey.trim()}
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? "Sauvegarde..." : "Sauvegarder"}</span>
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}

function PromoFormSkeleton() {
  return (
    <div className="flex flex-col gap-4" role="status" aria-label="Chargement de la promo">
      <Skeleton className="h-14 w-full rounded-md" />
      <div className="grid gap-2">
        <Skeleton className="h-3 w-56" />
        <Skeleton className="h-[110px] w-full" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-2">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-9 w-full" />
        </div>
        <div className="grid gap-2">
          <Skeleton className="h-3 w-32" />
          <Skeleton className="h-9 w-full" />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-2">
          <Skeleton className="h-3 w-48" />
          <Skeleton className="h-9 w-full" />
        </div>
        <div className="grid gap-2">
          <Skeleton className="h-3 w-36" />
          <Skeleton className="h-9 w-full" />
        </div>
      </div>
    </div>
  )
}
