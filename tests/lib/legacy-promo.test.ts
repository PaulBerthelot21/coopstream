import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/prisma", () => ({
  prisma: {
    coopStreamRoom: { findUnique: vi.fn(), update: vi.fn() },
  },
}))

vi.mock("@/lib/regie/helix", () => ({
  fetchHelixLiveForRoom: vi.fn(async () => ({ ok: false, reason: "test" })),
  fetchHelixEventSubSubscriptions: vi.fn(async () => ({
    ok: false,
    reason: "test",
  })),
}))

import { prisma } from "@/lib/prisma"
import { LEGACY_PROMO_TEMPLATE_ID, migrateLegacyRoomPromo } from "@/lib/regie/legacy-promo"
import { listTemplates, resetMemoryRegieStore } from "@/lib/regie/store"
import { scheduleEvent } from "@/lib/regie/engine"

const findRoom = vi.mocked(prisma.coopStreamRoom.findUnique)
const updateRoom = vi.mocked(prisma.coopStreamRoom.update)

describe("migrateLegacyRoomPromo", () => {
  beforeEach(() => {
    resetMemoryRegieStore()
    vi.clearAllMocks()
    updateRoom.mockResolvedValue({} as never)
  })

  it("reprend une promo room dans la liste sans la dupliquer", async () => {
    findRoom.mockResolvedValue({
      id: "room-1",
      promoEnabled: true,
      promoMessage: "abonne-toi\nrediffs",
      promoIntervalMs: 120_000,
      promoDurationMs: 8_000,
      promoMigrated: false,
    } as never)

    await migrateLegacyRoomPromo("room-a")
    await migrateLegacyRoomPromo("room-a")

    const templates = await listTemplates("room-a", "twitch")
    expect(templates).toHaveLength(1)
    expect(templates[0]).toMatchObject({
      templateId: LEGACY_PROMO_TEMPLATE_ID,
      kind: "promo",
      message: "abonne-toi\nrediffs",
      intervalMs: 120_000,
      durationMs: 8_000,
      enabled: true,
      offsetMs: 0,
    })
    expect(updateRoom).toHaveBeenCalledWith({
      where: { id: "room-1" },
      data: { promoMigrated: true, promoEnabled: false },
    })
  })

  it("ne recrée pas une promo déjà présente dans les messages", async () => {
    await scheduleEvent("room-a", {
      offsetMs: 60_000,
      kind: "promo",
      title: "Promo",
      message: "abonne-toi\nrediffs",
      durationMs: 8_000,
      intervalMs: 120_000,
      source: "twitch",
    })
    findRoom.mockResolvedValue({
      id: "room-1",
      promoEnabled: true,
      promoMessage: "abonne-toi\nrediffs",
      promoIntervalMs: 120_000,
      promoDurationMs: 8_000,
      promoMigrated: false,
    } as never)

    await migrateLegacyRoomPromo("room-a")

    const templates = await listTemplates("room-a", "twitch")
    expect(templates).toHaveLength(1)
    expect(templates[0]?.templateId).not.toBe(LEGACY_PROMO_TEMPLATE_ID)
  })

  it("ne ressuscite pas une promo déjà reprise puis supprimée", async () => {
    findRoom.mockResolvedValue({
      id: "room-1",
      promoEnabled: false,
      promoMessage: "abonne-toi\nrediffs",
      promoIntervalMs: 120_000,
      promoDurationMs: 8_000,
      promoMigrated: true,
    } as never)

    await migrateLegacyRoomPromo("room-a")

    expect(await listTemplates("room-a", "twitch")).toHaveLength(0)
    expect(updateRoom).not.toHaveBeenCalled()
  })
})
