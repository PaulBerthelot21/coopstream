"use client"

/* eslint-disable @next/next/no-img-element */

import * as React from "react"
import Image from "next/image"
import { AnimatePresence, motion } from "framer-motion"
import { getOverlayPresetTheme } from "@/lib/overlay/presets"

type ChatMessagePart =
  | { type: "text"; text: string }
  | { type: "emote"; id: string; start: number; end: number }

type CommentMessage = {
  id: string
  displayName: string
  color?: string
  parts: ChatMessagePart[]
  expiresAt: number
}

function normalizeChannel(input: string) {
  let ch = input.trim()
  ch = ch.replace(/^@/, "")
  ch = ch.replace(/^https?:\/\/(www\.)?twitch\.tv\//i, "")
  ch = ch.split("/")[0] ?? ""
  return ch.toLowerCase()
}

function parseTwitchEmotes(emotesTag: unknown, message: string) {
  const ranges: Array<{ id: string; start: number; end: number }> = []
  const pushRange = (idRaw: unknown, startRaw: unknown, endRaw: unknown) => {
    const id = typeof idRaw === "string" ? idRaw.trim() : ""
    const start = typeof startRaw === "number" ? startRaw : Number(startRaw)
    const end = typeof endRaw === "number" ? endRaw : Number(endRaw)
    if (!id) return
    if (!Number.isFinite(start) || !Number.isFinite(end)) return
    ranges.push({ id, start, end })
  }

  if (typeof emotesTag === "string" && emotesTag) {
    for (const group of emotesTag.split("/")) {
      const [idRaw, rangesRaw] = group.split(":")
      const id = idRaw?.trim()
      if (!id || !rangesRaw) continue
      for (const piece of rangesRaw.split(",")) {
        const [startStr, endStr] = piece.split("-")
        pushRange(id, startStr, endStr)
      }
    }
  } else if (typeof emotesTag === "object" && emotesTag !== null && !Array.isArray(emotesTag)) {
    for (const [id, occ] of Object.entries(emotesTag as Record<string, unknown>)) {
      if (!id) continue
      if (typeof occ === "string") {
        for (const piece of occ.split(",")) {
          const [startStr, endStr] = piece.split("-")
          pushRange(id, startStr, endStr)
        }
      } else if (Array.isArray(occ)) {
        for (const v of occ) {
          if (typeof v === "string") {
            for (const piece of v.split(",")) {
              const [startStr, endStr] = piece.split("-")
              pushRange(id, startStr, endStr)
            }
          } else if (typeof v === "object" && v !== null) {
            const maybe = v as Record<string, unknown>
            if ("start" in maybe && "end" in maybe) pushRange(id, maybe.start, maybe.end)
          }
        }
      }
    }
  }

  if (ranges.length === 0) return [{ type: "text" as const, text: message }]
  ranges.sort((a, b) => a.start - b.start)

  const parts: ChatMessagePart[] = []
  let idx = 0
  for (const range of ranges) {
    if (range.start > idx) parts.push({ type: "text", text: message.slice(idx, range.start) })
    parts.push({ type: "emote", id: range.id, start: range.start, end: range.end })
    idx = range.end + 1
  }
  if (idx < message.length) parts.push({ type: "text", text: message.slice(idx) })
  return parts
}

function getTwitchEmoteSrc(emoteId: string) {
  return `https://static-cdn.jtvnw.net/emoticons/v1/${encodeURIComponent(emoteId)}/2.0`
}

const DEFAULT_MAX = 3
const DEFAULT_TTL_MS = 9000

const DEMO_LINES = [
  { displayName: "Azogear", color: "#9146FF", text: "le live est trop clean aujourd’hui" },
  { displayName: "Luna", color: "#FF7A59", text: "PETITE PAUSE ? on revient bientôt 🔥" },
  { displayName: "Nox", color: "#45B7FF", text: "gg pour le setup" },
  { displayName: "Mira", color: "#FFC4A8", text: "j’adore l’overlay sans cadre" },
  { displayName: "Kai", color: "#7CFFB2", text: "salut tout le monde !" },
]

export function OverlayComments({
  channel,
  maxMessages = DEFAULT_MAX,
  ttlMs = DEFAULT_TTL_MS,
  demo = false,
}: {
  channel?: string
  maxMessages?: number
  ttlMs?: number
  demo?: boolean
}) {
  const [messages, setMessages] = React.useState<CommentMessage[]>([])
  const [channelNormalized, setChannelNormalized] = React.useState("")
  const max = Math.min(3, Math.max(1, maxMessages))
  const ttl = Math.max(2500, ttlMs)
  const visual = getOverlayPresetTheme("lecalme-rebrand")
  const accent = visual.accentColor ?? "#ffc4a8"
  const marbleBg = visual.assets?.backgroundUrl

  React.useEffect(() => {
    const STORAGE_KEY = "coopstream-twitch-channel"
    const fallback = "anthemtv_"
    const apply = () => {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY)
        setChannelNormalized(normalizeChannel(channel?.trim() || raw || fallback))
      } catch {
        setChannelNormalized(normalizeChannel(channel?.trim() || fallback))
      }
    }
    if (channel?.trim()) {
      setChannelNormalized(normalizeChannel(channel))
      return
    }
    apply()
    const id = window.setInterval(apply, 2000)
    return () => window.clearInterval(id)
  }, [channel])

  React.useEffect(() => {
    setMessages([])
  }, [channelNormalized])

  React.useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now()
      setMessages((prev) => {
        const next = prev.filter((m) => m.expiresAt > now)
        return next.length === prev.length ? prev : next
      })
    }, 400)
    return () => window.clearInterval(id)
  }, [])

  React.useEffect(() => {
    if (!demo) return
    let i = 0
    const pushDemo = () => {
      const line = DEMO_LINES[i % DEMO_LINES.length]!
      i += 1
      setMessages((prev) => {
        const next = [
          ...prev,
          {
            id: `demo-${Date.now()}-${i}`,
            displayName: line.displayName,
            color: line.color,
            parts: [{ type: "text" as const, text: line.text }],
            expiresAt: Date.now() + ttl,
          },
        ]
        return next.length > max ? next.slice(next.length - max) : next
      })
    }
    pushDemo()
    const id = window.setInterval(pushDemo, 2200)
    return () => window.clearInterval(id)
  }, [demo, max, ttl])

  React.useEffect(() => {
    if (demo) return

    type TmiMessageHandler = (
      target: string,
      tags: Record<string, string> | undefined,
      message: string,
      self: boolean,
    ) => void
    type TmiClient = {
      connect: () => Promise<void>
      disconnect: () => Promise<void> | void
      on: (event: "message", handler: TmiMessageHandler) => void
      removeAllListeners?: (event: "message") => void
    }
    type TmiClientCtor = new (options: unknown) => TmiClient

    let client: TmiClient | null = null
    let disconnected = false

    async function start() {
      if (!channelNormalized) return
      const mod = await import("tmi.js")
      const modShape = mod as unknown as {
        Client?: TmiClientCtor
        default?: { Client?: TmiClientCtor }
      }
      const ClientCtor = modShape.Client ?? modShape.default?.Client
      if (!ClientCtor) return

      client = new ClientCtor({
        options: { debug: false },
        connection: { secure: true, reconnect: true },
        channels: [channelNormalized],
      })

      client.on("message", (_target, tags, message, self) => {
        if (disconnected || self) return
        const text = message?.trim()
        if (!text) return

        const displayName = tags?.["display-name"] ?? tags?.username ?? _target
        const color = tags?.color
        const id = tags?.id ?? `${Date.now()}-${Math.random()}`
        const parts = parseTwitchEmotes(tags?.["emotes"] ?? tags?.["emotes-raw"], message)

        setMessages((prev) => {
          const next = [
            ...prev,
            { id, displayName, color, parts, expiresAt: Date.now() + ttl },
          ]
          return next.length > max ? next.slice(next.length - max) : next
        })
      })

      await client.connect()
    }

    start().catch(() => {})

    return () => {
      disconnected = true
      try {
        client?.removeAllListeners?.("message")
      } catch {
        // ignore
      }
      try {
        client?.disconnect?.()
      } catch {
        // ignore
      }
    }
  }, [channelNormalized, demo, max, ttl])

  return (
    <div className="pointer-events-none flex h-full w-full select-none flex-col justify-start gap-2.5 overflow-visible">
      <AnimatePresence initial={false}>
        {messages.map((m) => (
          <motion.div
            key={m.id}
            layout
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            /* Anneau blanc + bordure violet en padding interne : jamais clipé */
            className="rounded-[22px] p-[1.5px] shadow-[0_10px_24px_rgba(0,0,0,0.5)]"
            style={{ background: "rgba(236,240,255,0.95)" }}
          >
            <div className="relative overflow-hidden rounded-[20.5px] border-[3px] border-[#2a1f5c] bg-[#1a1035]">
              <div className="pointer-events-none absolute inset-[3px] overflow-hidden rounded-[16.5px]">
                {marbleBg ? (
                  <Image
                    src={marbleBg}
                    alt=""
                    fill
                    className="object-cover"
                    sizes="420px"
                    unoptimized
                  />
                ) : null}
                <div className="absolute inset-0 bg-[#0c061c]/45" />
                <div className="absolute inset-0 bg-gradient-to-r from-[#0c061c]/40 via-transparent to-[#0c061c]/25" />
              </div>
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 z-[2] rounded-[20.5px]"
                style={{ boxShadow: "inset 0 0 0 1px rgba(236,240,255,0.4)" }}
              />
              <div className="relative z-10 flex items-start gap-2.5 px-3.5 py-2.5">
                <span
                  className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                  style={{
                    background: m.color ?? accent,
                    boxShadow: `0 0 10px ${m.color ?? accent}88`,
                  }}
                />
                <div className="min-w-0 flex-1">
                  <div
                    className="text-[13px] font-black tracking-tight"
                    style={{
                      color: m.color || accent,
                      textShadow: "0 2px 8px rgba(0,0,0,.85)",
                    }}
                  >
                    {m.displayName}
                  </div>
                  <div
                    className="mt-0.5 text-[14px] leading-snug break-words text-white/92"
                    style={{
                      textShadow: "0 2px 8px rgba(0,0,0,.8)",
                      whiteSpace: "pre-wrap",
                    }}
                  >
                    {m.parts.map((p, idx) =>
                      p.type === "text" ? (
                        <span key={`t-${idx}`}>{p.text}</span>
                      ) : (
                        <img
                          key={`e-${p.id}-${p.start}`}
                          src={getTwitchEmoteSrc(p.id)}
                          alt=""
                          className="inline-block h-5 w-auto align-text-bottom"
                          draggable={false}
                        />
                      ),
                    )}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
