export type Cs2GsiSnapshot = {
  at: number
  map?: string
  phase?: string
  round?: number
  scoreCt?: number
  scoreT?: number
  kills?: number
  deaths?: number
  assists?: number
  health?: number
  armor?: number
  name?: string
  team?: string
}

export function emptyCs2Snapshot(): Cs2GsiSnapshot {
  return { at: 0 }
}
