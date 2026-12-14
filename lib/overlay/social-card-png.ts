import type { SocialPlatform } from "@/lib/overlay/live-elements"

export type SocialTone = "yt" | "ig" | "tt" | "tw" | "web"

export type SocialCardSpec = {
  platform: SocialPlatform
  label: string
  handle: string
  tone: SocialTone
}

const LABELS: Record<SocialPlatform, string> = {
  youtube: "YouTube",
  instagram: "Instagram",
  tiktok: "TikTok",
  twitch: "Twitch",
  website: "Site web",
}

const TONES: Record<SocialPlatform, SocialTone> = {
  youtube: "yt",
  instagram: "ig",
  tiktok: "tt",
  twitch: "tw",
  website: "web",
}

const ORDER: SocialPlatform[] = ["youtube", "instagram", "tiktok", "twitch", "website"]

export function formatWebsiteLabel(raw: string) {
  const value = raw.trim().replace(/^https?:\/\//i, "").replace(/^www\./i, "").split(/[/?#]/)[0]?.trim() ?? ""
  return value
}

function twitchHandle(channel?: string | null) {
  const login = channel?.trim().replace(/^@/, "") ?? ""
  if (!/^[a-z0-9_]{2,25}$/i.test(login)) return ""
  return `@${login.toLowerCase()}`
}

export function collectSocialCards(input: {
  typedPlatform: SocialPlatform
  typedHandle: string
  youtube?: string | null
  instagram?: string | null
  tiktok?: string | null
  website?: string | null
  twitchChannel?: string | null
}): SocialCardSpec[] {
  const saved: Record<SocialPlatform, string> = {
    youtube: input.youtube?.trim() ?? "",
    instagram: input.instagram?.trim() ?? "",
    tiktok: input.tiktok?.trim() ?? "",
    twitch: twitchHandle(input.twitchChannel),
    website: formatWebsiteLabel(input.website ?? ""),
  }
  const typed = input.typedHandle.trim()
  return ORDER.flatMap((platform) => {
    const raw = platform === input.typedPlatform && typed ? typed : saved[platform]
    const handle = platform === "website" ? formatWebsiteLabel(raw) : raw
    if (!handle) return []
    return [{ platform, label: LABELS[platform], handle, tone: TONES[platform] }]
  })
}

export function socialCardForExport(input: {
  typedPlatform: SocialPlatform
  typedHandle: string
  youtube?: string | null
  instagram?: string | null
  tiktok?: string | null
  website?: string | null
  twitchChannel?: string | null
}): SocialCardSpec {
  const match = collectSocialCards(input).find((card) => card.platform === input.typedPlatform)
  if (match) return match
  return {
    platform: input.typedPlatform,
    label: LABELS[input.typedPlatform],
    handle: input.typedPlatform === "website" ? "tonsite.fr" : "@toncompte",
    tone: TONES[input.typedPlatform],
  }
}

export function downloadPng(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}
