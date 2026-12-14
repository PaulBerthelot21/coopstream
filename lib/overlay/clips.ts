export type ClipItem = {
  id: string
  url: string
  caption: string
  from: string
  at: number
}

export const CLIPS_CHANNEL = "coopstream-clips"
export const CLIPS_STORAGE_KEY = "coopstream-clips-event"

export function createClipItem(input: {
  url: string
  caption?: string
  from?: string
}): ClipItem {
  return {
    id: `clip-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    url: input.url.trim(),
    caption: input.caption?.trim() || "Nouveau clip",
    from: input.from?.trim() || "pote",
    at: Date.now(),
  }
}

export function publishClipItem(item: ClipItem) {
  try {
    const bc = new BroadcastChannel(CLIPS_CHANNEL)
    bc.postMessage(item)
    bc.close()
  } catch {
    // ignore
  }
  try {
    window.localStorage.setItem(CLIPS_STORAGE_KEY, JSON.stringify(item))
  } catch {
    // ignore
  }
}
