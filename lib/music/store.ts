import "server-only"
import { createHash, randomUUID } from "node:crypto"
import { mkdir, readFile, rename, writeFile } from "node:fs/promises"
import path from "node:path"
import type { MusicLibrary } from "./types"

export const MUSIC_ROOT = path.resolve(process.env.COOPSTREAM_MUSIC_DIR || path.join(process.cwd(), ".local", "music"))
const ID = /^[a-f0-9-]{36}$/
export function musicDirectory(key: string) {
  if (!ID.test(key)) throw new Error("Lien musique invalide")
  return path.join(MUSIC_ROOT, key)
}
export function trackPath(key: string, id: string) {
  if (!ID.test(id)) throw new Error("Piste invalide")
  return path.join(musicDirectory(key), id)
}
export async function readLibrary(key: string): Promise<MusicLibrary> {
  return JSON.parse(await readFile(path.join(musicDirectory(key), "library.json"), "utf8"))
}
async function saveLibrary(library: MusicLibrary) {
  const directory = musicDirectory(library.key)
  await mkdir(directory, { recursive: true })
  const temp = path.join(directory, `${randomUUID()}.tmp`)
  await writeFile(temp, JSON.stringify(library), { mode: 0o600 })
  await rename(temp, path.join(directory, "library.json"))
}
const locks = new Map<string, Promise<unknown>>()
async function serialized<T>(id: string, action: () => Promise<T>): Promise<T> {
  const next = (locks.get(id) ?? Promise.resolve()).catch(() => {}).then(action)
  locks.set(id, next)
  try { return await next } finally { if (locks.get(id) === next) locks.delete(id) }
}
export async function ownerLibrary(userId: string) {
  const hash = createHash("sha256").update(userId).digest("hex")
  return serialized(`owner:${hash}`, async () => {
    const directory = path.join(MUSIC_ROOT, "owners")
    const file = path.join(directory, `${hash}.json`)
    try { return await readLibrary((JSON.parse(await readFile(file, "utf8")) as { key: string }).key) } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error
    }
    const library: MusicLibrary = { key: randomUUID(), tracks: [], currentId: null, playing: false, volume: .5, repeat: false, shuffle: false }
    await saveLibrary(library)
    await mkdir(directory, { recursive: true })
    await writeFile(file, JSON.stringify({ key: library.key }), { mode: 0o600 })
    return library
  })
}
export function updateLibrary(key: string, update: (library: MusicLibrary) => MusicLibrary | Promise<MusicLibrary>) {
  return serialized(key, async () => {
    const next = await update(await readLibrary(key))
    await saveLibrary(next)
    return next
  })
}
