import { advanceTrack } from "@/lib/music/types"
import { updateLibrary } from "@/lib/music/store"

export const runtime = "nodejs"
export async function POST(request: Request) {
  const key = new URL(request.url).searchParams.get("key") ?? ""
  let body: { playerId?: string; trackId?: string; status?: string; position?: number; duration?: number; ended?: boolean }
  try { body = await request.json() } catch { return new Response(null, { status: 400 }) }
  if (!body.playerId || !/^[a-f0-9-]{36}$/.test(body.playerId)) return new Response(null, { status: 400 })
  let lease = false
  try {
    const library = await updateLibrary(key, current => {
      const now = Date.now()
      if (current.player && current.player.id !== body.playerId && now - current.player.seen < 6000) return current
      lease = true
      const matches = body.trackId === current.currentId
      const next = body.ended && matches && current.playing ? advanceTrack(current) : current
      return { ...next, player: { id: body.playerId!, seen: now, status: matches && body.status === "playing" ? "playing" : body.status === "error" ? "error" : "paused", position: matches && Number.isFinite(body.position) ? Math.max(0, body.position!) : 0, duration: matches && Number.isFinite(body.duration) ? Math.max(0, body.duration!) : 0 } }
    })
    return Response.json({ library, lease }, { headers: { "Cache-Control": "no-store" } })
  } catch { return Response.json({ error: "Lien musique introuvable" }, { status: 404 }) }
}
