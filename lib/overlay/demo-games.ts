import type { Challenge } from "@/lib/types/challenge"
import type { GageSnapshot } from "@/lib/overlay/gage"

export const DEMO_CHALLENGES: Challenge[] = [
  {
    id: "demo-defi-1",
    title: "Gagner 3 rounds d’affilée",
    reward: "Shotgun only au round suivant",
    current: 1,
    target: 3,
    unit: "rounds",
    updatedAt: 2,
  },
  {
    id: "demo-defi-2",
    title: "Finir la map sans mourir",
    current: 0,
    target: 1,
    unit: "run",
    updatedAt: 1,
  },
]

export const DEMO_GAGE_SNAPSHOT: GageSnapshot = {
  pending: {
    id: "demo-gage",
    text: "Parler uniquement en chuchotant pendant 2 minutes",
    status: "PENDING",
    drawnAt: 0,
    doneAt: null,
  },
  recentlyDone: null,
  doneCount: 2,
  totalCount: 8,
}
