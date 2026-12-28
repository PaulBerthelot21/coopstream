"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Copy, Flame, Heart, Images, MessageSquare, Star, Volume2, Zap } from "lucide-react"

import {
  MessageKindChoices,
  messageKindLabel,
  resolveMessageKind,
  type MessageKind,
} from "@/components/admin/message-kind"
import { CsButton } from "@/components/ds/button"
import { CsField, CsInput, CsSelect } from "@/components/ds/forms"
import { CsLoading } from "@/components/ds/loading"
import { CsMenu } from "@/components/ds/overlays"
import { useOverlayPreset } from "@/components/overlay/overlay-preset-provider"
import { CHANNEL_STORAGE_KEY, COOPSTREAM_KEY_STORAGE } from "@/lib/appearance"
import { createClipItem, publishClipItem } from "@/lib/overlay/clips"
import {
  createOverlayTestEvent,
  publishOverlayTestEvent,
  type OverlayTestKind,
} from "@/lib/overlay/test-events"
import { parsePromoMessages } from "@/lib/overlay/promo"
import { useOverlayStatus } from "@/lib/overlay/use-overlay-status"
import type { RegieTemplate } from "@/lib/regie/types"
import { useAuthSession } from "@/lib/useAuthSession"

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

const ALERTS: {
  id: OverlayTestKind
  label: string
  hint: string
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>
}[] = [
  { id: "follow", label: "Follow", hint: "Toast follow de test", icon: Heart },
  { id: "sub", label: "Sub", hint: "Toast abonnement de test", icon: Star },
  { id: "raid", label: "Raid", hint: "Toast raid de test", icon: Zap },
  { id: "gage", label: "Gage", hint: "Toast gage de test", icon: Flame },
  { id: "sound", label: "Son", hint: "Cue audio de test", icon: Volume2 },
]

function readStoredChannel() {
  try {
    return window.localStorage.getItem(CHANNEL_STORAGE_KEY)?.trim() ?? ""
  } catch {
    return ""
  }
}

function messageLabel(template: RegieTemplate) {
  if (template.kind === "promo") {
    const lines = parsePromoMessages(template.message)
    return lines[0] || template.title || "Promotion"
  }
  return template.title.trim() || template.message.trim() || "Notification"
}

export function ControlesPanel() {
  const session = useAuthSession()
  const { preset } = useOverlayPreset()
  const [coopstreamKey, setCoopstreamKey] = React.useState("")
  const [loading, setLoading] = React.useState(true)
  const [displayName, setDisplayName] = React.useState("")
  const [clipUrl, setClipUrl] = React.useState("")
  const [busy, setBusy] = React.useState<string | null>(null)
  const [origin, setOrigin] = React.useState("")
  const [lastFired, setLastFired] = React.useState("")
  const [messages, setMessages] = React.useState<RegieTemplate[]>([])
  const [selectedMessageId, setSelectedMessageId] = React.useState("")
  const [testKind, setTestKind] = React.useState<MessageKind>("toast")
  const nameTouched = React.useRef(false)
  const { status, reachable } = useOverlayStatus(coopstreamKey)

  React.useEffect(() => {
    setOrigin(window.location.origin)
  }, [])

  React.useEffect(() => {
    if (nameTouched.current || displayName) return
    const sessionName = session?.user?.name?.trim() ?? ""
    const channel = readStoredChannel()
    setDisplayName(sessionName || channel || "Test")
  }, [displayName, session])

  React.useEffect(() => {
    let alive = true
    const boot = async () => {
      setLoading(true)
      try {
        const res = await fetch("/api/coopstream/rooms/me", { cache: "no-store" })
        if (!res.ok) {
          if (alive) toast.error("Impossible de charger la room.")
          return
        }
        const data = (await res.json()) as { coopstreamKey?: string }
        const key = data.coopstreamKey?.trim() ?? ""
        if (!alive) return
        setCoopstreamKey(key)
        if (key) {
          try {
            window.localStorage.setItem(COOPSTREAM_KEY_STORAGE, key)
          } catch {
            // ignore
          }
          try {
            const liveRes = await fetch(
              `/api/coopstream/rooms/${encodeURIComponent(key)}/live`,
              { cache: "no-store" },
            )
            if (liveRes.ok && alive) {
              const live = (await liveRes.json()) as {
                program?: RegieTemplate[]
                templates?: RegieTemplate[]
              }
              const program =
                live.program ??
                live.templates?.filter((item) => item.source === "twitch") ??
                []
              setMessages(program)
              const nextSelected = program[0] ?? null
              setSelectedMessageId(nextSelected?.templateId ?? "")
              if (nextSelected) setTestKind(resolveMessageKind(nextSelected.kind))
            }
          } catch {
            if (alive) toast.error("Impossible de charger les messages.")
          }
        }
      } catch {
        if (alive) toast.error("Impossible de charger la room.")
      } finally {
        if (alive) setLoading(false)
      }
    }
    void boot()
    return () => {
      alive = false
    }
  }, [])

  React.useEffect(() => {
    if (!coopstreamKey) return
    const refreshMessages = async () => {
      try {
        const liveRes = await fetch(
          `/api/coopstream/rooms/${encodeURIComponent(coopstreamKey)}/live`,
          { cache: "no-store" },
        )
        if (!liveRes.ok) return
        const live = (await liveRes.json()) as {
          program?: RegieTemplate[]
          templates?: RegieTemplate[]
        }
        const program =
          live.program ??
          live.templates?.filter((item) => item.source === "twitch") ??
          []
        setMessages(program)
        setSelectedMessageId((current) =>
          program.some((item) => item.templateId === current)
            ? current
            : (program[0]?.templateId ?? ""),
        )
      } catch {
        // le test reste possible avec la dernière liste connue
      }
    }
    const id = window.setInterval(() => {
      void refreshMessages()
    }, 4000)
    return () => window.clearInterval(id)
  }, [coopstreamKey])

  const previewHref = React.useCallback(
    (kind: OverlayTestKind) => {
      const url = new URL(PREVIEW_HREFS[kind], origin || "http://localhost")
      if (preset !== "default") url.searchParams.set("preset", preset)
      if (coopstreamKey) url.searchParams.set("coopstreamKey", coopstreamKey)
      return `${url.pathname}?${url.searchParams.toString()}`
    },
    [coopstreamKey, origin, preset],
  )

  const shareRemote = React.useCallback(async () => {
    if (!origin || !coopstreamKey) return
    const url = new URL("/remote", origin)
    url.searchParams.set("coopstreamKey", coopstreamKey)
    try {
      await navigator.clipboard.writeText(url.toString())
      toast.success("Lien de la télécommande copié.")
    } catch {
      toast.error("Impossible de copier le lien.")
    }
  }, [coopstreamKey, origin])

  const fireAlert = React.useCallback(
    async (kind: OverlayTestKind) => {
      if (!coopstreamKey) {
        toast.error("Room introuvable.")
        return
      }
      const event = createOverlayTestEvent(kind, displayName)
      publishOverlayTestEvent(event)
      setBusy(kind)
      try {
        const res = await fetch("/api/overlay/test", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind,
            displayName: event.displayName,
            coopstreamKey,
            id: event.id,
            at: event.at,
          }),
        })
        if (!res.ok) {
          toast.error("Le test n’a pas pu être envoyé.")
          return
        }
        const label = ALERTS.find((item) => item.id === kind)?.label ?? kind
        setLastFired(`${label} · ${event.displayName}`)
        toast.success("Test envoyé aux overlays.")
      } catch {
        toast.error("Impossible d’envoyer le test.")
      } finally {
        setBusy(null)
      }
    },
    [coopstreamKey, displayName],
  )

  const kindMessages = messages.filter(
    (item) => resolveMessageKind(item.kind) === testKind,
  )
  const selectedMessage =
    kindMessages.find((item) => item.templateId === selectedMessageId) ??
    kindMessages[0] ??
    null

  const fireMessage = async () => {
    if (!selectedMessage) {
      toast.error("Choisis un message à tester.")
      return
    }
    if (!coopstreamKey) {
      toast.error("Room introuvable.")
      return
    }
    setBusy("message")
    try {
      const res = await fetch(
        `/api/coopstream/rooms/${encodeURIComponent(coopstreamKey)}/live`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "preview",
            templateId: selectedMessage.templateId,
          }),
        },
      )
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        toast.error(data.error || "Le message n’a pas pu être testé.")
        return
      }
      const kind = messageKindLabel(selectedMessage.kind)
      const source =
        resolveMessageKind(selectedMessage.kind) === "promo"
          ? "/overlay-regie-promo"
          : "/overlay-regie-toast"
      setLastFired(`${kind} · ${messageLabel(selectedMessage)}`)
      toast.success(`Test envoyé à la source ${kind} (${source}).`)
    } catch {
      toast.error("Impossible de tester ce message.")
    } finally {
      setBusy(null)
    }
  }

  const fireClip = React.useCallback(async () => {
    const url = clipUrl.trim()
    if (!url) {
      toast.error("Indique une URL d’image ou de clip.")
      return
    }
    if (!coopstreamKey) {
      toast.error("Room introuvable.")
      return
    }
    setBusy("clip")
    const item = createClipItem({
      url,
      caption: `Envoyé par ${displayName.trim() || "Test"}`,
      from: displayName.trim() || "Test",
    })
    publishClipItem(item)
    try {
      const res = await fetch("/api/overlay/clips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          coopstreamKey,
          url: item.url,
          caption: item.caption,
          from: item.from,
          id: item.id,
          at: item.at,
        }),
      })
      if (!res.ok) {
        toast.error("Le clip n’a pas pu être envoyé.")
        return
      }
      setClipUrl("")
      setLastFired(`Clip · ${item.from}`)
      toast.success("Clip envoyé au wall.")
    } catch {
      toast.error("Impossible d’envoyer le clip.")
    } finally {
      setBusy(null)
    }
  }, [clipUrl, coopstreamKey, displayName])

  const obsHint = (() => {
    if (!coopstreamKey || loading) return ""
    if (!reachable) return "Le statut OBS est indisponible pour le moment."
    if (status && !status.connected) {
      return "Aucun overlay OBS connecté. Les tests n’apparaîtront pas à l’antenne."
    }
    return ""
  })()

  if (loading) {
    return <CsLoading label="Chargement des contrôles" variant="page" bird />
  }

  return (
    <div className="cs-controles-layout">
      <section className="cs-controles-alerts" aria-labelledby="controles-alertes">
        <div className="cs-controles-toolbar">
          <CsField label="Pseudo de test" hint="Affiché sur les toasts de test.">
            <CsInput
              value={displayName}
              onChange={(event) => {
                nameTouched.current = true
                setDisplayName(event.target.value)
              }}
              placeholder="Pseudo"
              autoComplete="off"
            />
          </CsField>
          <CsButton
            size="sm"
            variant="secondary"
            disabled={!coopstreamKey}
            onClick={() => void shareRemote()}
          >
            <Copy className="size-3.5" strokeWidth={1.5} />
            Partager la télécommande
          </CsButton>
        </div>

        <div className="cs-controles-block-head">
          <div>
            <p className="cs-kicker">Test</p>
            <h2 id="controles-alertes">Alertes</h2>
          </div>
          <CsMenu
            compact
            disabled={!coopstreamKey}
            label="Aperçus overlay"
            items={[
              ...ALERTS.map((alert) => ({
                id: alert.id,
                label: `Aperçu ${alert.label}`,
                onSelect: () => {
                  window.open(previewHref(alert.id), "_blank", "noopener,noreferrer")
                },
              })),
              ...GAME_PREVIEW_HREFS.map((item) => ({
                id: item.href,
                label: `Aperçu ${item.title}`,
                onSelect: () => {
                  const url = new URL(item.href, origin || "http://localhost")
                  if (preset !== "default") url.searchParams.set("preset", preset)
                  if (coopstreamKey) url.searchParams.set("coopstreamKey", coopstreamKey)
                  window.open(`${url.pathname}?${url.searchParams.toString()}`, "_blank", "noopener,noreferrer")
                },
              })),
            ]}
          />
        </div>

        <div className="cs-controles-grid">
          {ALERTS.map((alert) => {
            const Icon = alert.icon
            const isBusy = busy === alert.id
            return (
              <button
                key={alert.id}
                type="button"
                className="cs-controles-alert"
                disabled={Boolean(busy) || !coopstreamKey}
                onClick={() => void fireAlert(alert.id)}
              >
                <Icon className="size-4" strokeWidth={1.5} />
                <strong>{isBusy ? "…" : alert.label}</strong>
                <span>{alert.hint}</span>
              </button>
            )
          })}
        </div>
      </section>

      <aside className="cs-controles-side">
        <section className="cs-controles-message" aria-labelledby="controles-messages">
          <h2 id="controles-messages">
            <MessageSquare className="size-4" strokeWidth={1.5} />
            Tester un message
          </h2>
          {messages.length === 0 ? (
            <p className="cs-mute">
              Aucun message. Crée-en dans{" "}
              <Link href="/admin/regie">Live → Messages</Link>.
            </p>
          ) : (
            <>
              <MessageKindChoices
                value={testKind}
                disabled={Boolean(busy) || !coopstreamKey}
                onChange={(kind) => {
                  setTestKind(kind)
                  const next = messages.find(
                    (item) => resolveMessageKind(item.kind) === kind,
                  )
                  setSelectedMessageId(next?.templateId ?? "")
                }}
              />
              {kindMessages.length === 0 ? (
                <p className="cs-mute">
                  {testKind === "promo"
                    ? "Aucune promotion à tester."
                    : "Aucune notification à tester."}
                </p>
              ) : (
                <CsField
                  label="Message"
                  hint={
                    testKind === "promo"
                      ? "Source OBS : Promotion · /overlay-regie-promo"
                      : "Source OBS : Notification · /overlay-regie-toast"
                  }
                >
                  <CsSelect
                    value={selectedMessage?.templateId ?? ""}
                    onChange={(event) => setSelectedMessageId(event.target.value)}
                    disabled={Boolean(busy) || !coopstreamKey}
                  >
                    {kindMessages
                      .slice()
                      .sort(
                        (a, b) =>
                          a.offsetMs - b.offsetMs ||
                          a.templateId.localeCompare(b.templateId),
                      )
                      .map((template) => (
                        <option key={template.templateId} value={template.templateId}>
                          {messageLabel(template)}
                          {template.enabled === false ? " · Désactivé" : ""}
                        </option>
                      ))}
                  </CsSelect>
                </CsField>
              )}
              <CsButton
                size="sm"
                disabled={Boolean(busy) || !coopstreamKey || !selectedMessage}
                onClick={() => void fireMessage()}
              >
                {busy === "message" ? "Envoi…" : "Tester"}
              </CsButton>
            </>
          )}
        </section>

        <section className="cs-controles-clip" aria-labelledby="controles-clips">
          <h2 id="controles-clips">
            <Images className="size-4" strokeWidth={1.5} />
            Wall de clips
          </h2>
          <CsField label="URL">
            <CsInput
              value={clipUrl}
              onChange={(event) => setClipUrl(event.target.value)}
              placeholder="https://… image ou gif"
              autoComplete="off"
            />
          </CsField>
          <CsButton
            size="sm"
            disabled={Boolean(busy) || !coopstreamKey}
            onClick={() => void fireClip()}
          >
            {busy === "clip" ? "Envoi…" : "Envoyer"}
          </CsButton>
        </section>

        <p className="cs-mute cs-controles-wheel">
          Gage, compteur et tirage se gèrent dans{" "}
          <Link href="/admin/wheel">Live → Roue</Link>.
        </p>

        {obsHint ? <p className="cs-controles-obs">{obsHint}</p> : null}
        {lastFired ? (
          <p className="cs-mute">Dernier envoi : {lastFired}</p>
        ) : null}
      </aside>
    </div>
  )
}
