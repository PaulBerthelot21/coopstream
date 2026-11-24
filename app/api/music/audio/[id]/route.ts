import { createReadStream } from "node:fs"
import { Readable } from "node:stream"
import { readLibrary, trackPath } from "@/lib/music/store"

export const runtime = "nodejs"
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params
  const key = new URL(request.url).searchParams.get("key") ?? ""
  try {
    const library = await readLibrary(key)
    const track = library.tracks.find(t => t.id === id)
    if (!track) return new Response(null, { status: 404 })
    let start = 0, end = track.size - 1
    const range = request.headers.get("range")
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range)
      if (!match || (!match[1] && !match[2])) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${track.size}` } })
      if (!match[1]) start = Math.max(0, track.size - Number(match[2]))
      else { start = Number(match[1]); if (match[2]) end = Math.min(end, Number(match[2])) }
      if (start > end || start >= track.size || !Number.isSafeInteger(start) || !Number.isSafeInteger(end)) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${track.size}` } })
    }
    const stream = createReadStream(trackPath(key, id), { start, end })
    request.signal.addEventListener("abort", () => stream.destroy(), { once: true })
    return new Response(Readable.toWeb(stream) as ReadableStream<Uint8Array>, { status: range ? 206 : 200, headers: { "Content-Type": track.mime, "Content-Length": String(end - start + 1), "Accept-Ranges": "bytes", "Cache-Control": "private, no-store", ...(range ? { "Content-Range": `bytes ${start}-${end}/${track.size}` } : {}) } })
  } catch { return new Response(null, { status: 404 }) }
}
