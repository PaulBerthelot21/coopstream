import type { WheelEventSubStatus } from "@/lib/overlay/heartbeat"

let current: WheelEventSubStatus | null = null

/** État EventSub de la roue dans cet onglet (lu par le heartbeat). */
export function setWheelEventSubStatus(status: WheelEventSubStatus | null) {
  current = status
}

export function getWheelEventSubStatus(): WheelEventSubStatus | null {
  return current
}
