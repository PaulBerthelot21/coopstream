import { randomUUID } from "node:crypto"
import { writeFile, unlink } from "node:fs/promises"
import { auth } from "@/lib/auth"
import { ownerLibrary, trackPath, updateLibrary } from "@/lib/music/store"
import { advanceTrack } from "@/lib/music/types"

export const runtime = "nodejs"
async function owner(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers })
  return session?.user?.id ? ownerLibrary(session.user.id) : null
}
function sameOrigin(request: Request) {
  const origin = request.headers.get("origin")
  return origin === new URL(request.url).origin
}
export async function GET(request: Request) {
  const library = await owner(request)
  return library ? Response.json(library, { headers: { "Cache-Control": "no-store" } }) : Response.json({ error: "Connecte-toi pour gérer la musique" }, { status: 401 })
}
export async function POST(request: Request) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 })
  const library = await owner(request)
  if (!library) return new Response(null, { status: 401 })
  if (Number(request.headers.get("content-length")) > 100 * 1024 * 1024) return Response.json({ error: "100 Mo maximum par fichier" }, { status: 413 })
  const mime = request.headers.get("content-type")?.split(";")[0] ?? ""
  if (!["audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav", "audio/wave", "audio/ogg", "audio/mp4", "audio/x-m4a", "audio/aac", "audio/flac", "audio/x-flac", "audio/webm"].includes(mime)) return Response.json({ error: "Format audio non pris en charge" }, { status: 415 })
  if (!request.body) return new Response(null, { status: 400 })
  // Bound memory even when Content-Length is absent or inaccurate.
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  while (true) {
    const part = await reader.read()
    if (part.done) break
    size += part.value.length
    if (size > 100 * 1024 * 1024) { await reader.cancel(); return Response.json({ error: "100 Mo maximum par fichier" }, { status: 413 }) }
    chunks.push(part.value)
  }
  if (!size) return Response.json({ error: "Le fichier est vide" }, { status: 400 })
  let name: string
  try { name = decodeURIComponent(request.headers.get("x-file-name") ?? "Musique") } catch { return new Response(null, { status: 400 }) }
  const id = randomUUID()
  await writeFile(trackPath(library.key, id), Buffer.concat(chunks), { mode: 0o600 })
  try {
    const result = await updateLibrary(library.key, current => {
      if (current.tracks.length >= 100) throw new Error("100 morceaux maximum")
      return { ...current, currentId: current.currentId ?? id, tracks: [...current.tracks, { id, title: name.replace(/\.[^.]+$/, "").slice(0, 180), artist: "", mime, size }] }
    })
    return Response.json(result)
  } catch { await unlink(trackPath(library.key, id)); return Response.json({ error: "Impossible d’ajouter le morceau (100 pistes maximum)" }, { status: 400 }) }
}
export async function PATCH(request: Request) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 })
  const library = await owner(request)
  if (!library) return new Response(null, { status: 401 })
  let body: { action?: string; id?: string; value?: unknown; title?: string; artist?: string }
  try { body = await request.json() } catch { return new Response(null, { status: 400 }) }
  const result = await updateLibrary(library.key, current => {
    switch (body.action) {
      case "play": return current.currentId ? { ...current, playing: true } : current
      case "pause": return { ...current, playing: false }
      case "next": return advanceTrack(current)
      case "previous": return advanceTrack(current, -1)
      case "volume": return typeof body.value === "number" && Number.isFinite(body.value) ? { ...current, volume: Math.max(0, Math.min(1, body.value)) } : current
      case "repeat": return { ...current, repeat: body.value === true }
      case "shuffle": return { ...current, shuffle: body.value === true }
      case "select": return current.tracks.some(t => t.id === body.id) ? { ...current, currentId: body.id!, playing: true } : current
      case "rename": return { ...current, tracks: current.tracks.map(t => t.id === body.id ? { ...t, title: typeof body.title === "string" ? body.title.trim().slice(0, 180) || t.title : t.title, artist: typeof body.artist === "string" ? body.artist.trim().slice(0, 180) : t.artist } : t) }
      case "remove": {
        const tracks = current.tracks.filter(t => t.id !== body.id)
        return { ...current, tracks, currentId: current.currentId === body.id ? tracks[0]?.id ?? null : current.currentId, playing: current.currentId === body.id ? false : current.playing }
      }
      default: return current
    }
  })
  // Delete the exact removed track only; IDs and library membership are checked.
  if (body.action === "remove" && library.tracks.some(t => t.id === body.id)) await unlink(trackPath(library.key, body.id!)).catch(() => {})
  return Response.json(result)
}
