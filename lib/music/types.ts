export type MusicTrack = { id: string; title: string; artist: string; mime: string; size: number }
export type MusicLibrary = {
  key: string
  tracks: MusicTrack[]
  currentId: string | null
  playing: boolean
  volume: number
  repeat: boolean
  shuffle: boolean
  player?: { id: string; seen: number; status: "playing" | "paused" | "error"; position: number; duration: number; error?: string }
}

export function advanceTrack(library: MusicLibrary, direction = 1): MusicLibrary {
  const index = library.tracks.findIndex(track => track.id === library.currentId)
  if (!library.tracks.length) return { ...library, playing: false, currentId: null }
  let next = index + direction
  if (library.shuffle && library.tracks.length > 1) {
    const alternatives = library.tracks.filter(track => track.id !== library.currentId)
    next = library.tracks.indexOf(alternatives[Math.floor(Math.random() * alternatives.length)])
  }
  if (next >= library.tracks.length || next < 0) {
    if (!library.repeat) return { ...library, playing: false }
    next = (next + library.tracks.length) % library.tracks.length
  }
  return { ...library, currentId: library.tracks[next].id }
}
