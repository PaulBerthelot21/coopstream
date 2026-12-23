import { describe, expect, it } from "vitest"

import {
  emptyRegieToastAckState,
  hasSeenRegieToast,
  isRegieToastEntranceComplete,
  markRegieToastAckConfirmed,
  markRegieToastAckPending,
  markRegieToastSeen,
  parseRegieToastAckState,
} from "@/lib/overlay/regie-toast-storage"

describe("persistance overlay toast par room", () => {
  it("retient le toast vu et l’ACK en attente", () => {
    let state = emptyRegieToastAckState()
    state = markRegieToastSeen(state, "toast-1")
    state = markRegieToastAckPending(state, "toast-1")
    expect(hasSeenRegieToast(state, "toast-1")).toBe(true)
    expect(state.pendingAckId).toBe("toast-1")
    expect(hasSeenRegieToast(state, "toast-2")).toBe(false)
  })

  it("ne réaffiche pas un toast déjà vu après confirmation", () => {
    let state = markRegieToastAckPending(emptyRegieToastAckState(), "toast-1")
    state = markRegieToastAckConfirmed(state, "toast-1")
    expect(state.pendingAckId).toBeNull()
    expect(hasSeenRegieToast(state, "toast-1")).toBe(true)
  })

  it("relit un état persisté, y compris l’ancien format", () => {
    const parsed = parseRegieToastAckState(
      JSON.stringify({ id: "legacy", playingAt: 1, durationMs: 2 }),
    )
    expect(hasSeenRegieToast(parsed, "legacy")).toBe(true)
    const current = parseRegieToastAckState(
      JSON.stringify({
        seenIds: ["a"],
        displayedId: "a",
        pendingAckId: "a",
      }),
    )
    expect(current.pendingAckId).toBe("a")
    expect(hasSeenRegieToast(current, "a")).toBe(true)
  })

  it("ne confirme l’affichage que pour la cible d’entrée", () => {
    expect(
      isRegieToastEntranceComplete({ opacity: 1, y: 0, scale: 1 }),
    ).toBe(true)
    expect(
      isRegieToastEntranceComplete({ opacity: 0, y: -12, scale: 0.98 }),
    ).toBe(false)
    expect(isRegieToastEntranceComplete("animate")).toBe(false)
    expect(isRegieToastEntranceComplete(undefined)).toBe(false)
  })
})
