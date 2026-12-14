import { NextRequest, NextResponse } from "next/server"

import { pickGage } from "@/lib/overlay/gage"
import { prisma } from "@/lib/prisma"

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ key: string }> },
) {
  const params = await context.params
  const coopstreamKey = (params.key ?? "").trim()
  if (!coopstreamKey) {
    return NextResponse.json({ text: null }, { status: 400 })
  }

  const room = await prisma.coopStreamRoom.findUnique({
    where: { key: coopstreamKey },
    select: { id: true },
  })

  if (!room) {
    return NextResponse.json({ text: null })
  }

  const items = await prisma.wheelTextChallenge.findMany({
    where: { roomId: room.id },
    orderBy: { createdAt: "desc" },
    select: { id: true, text: true, status: true },
  })

  if (items.length <= 0) {
    return NextResponse.json({ text: null, candidates: [] as string[] })
  }

  const candidates = items.map((i) => i.text)
  let picked = pickGage(items)

  if (picked && !picked.reused) {
    // Garde anti-doublon : si deux tirages arrivent en même temps, un seul passe en PENDING.
    const claimed = await prisma.wheelTextChallenge.updateMany({
      where: { id: picked.gage.id, roomId: room.id, status: { not: "PENDING" } },
      data: { status: "PENDING", drawnAt: new Date(), doneAt: null },
    })
    if (claimed.count === 0) {
      const pending = await prisma.wheelTextChallenge.findFirst({
        where: { roomId: room.id, status: "PENDING" },
        select: { id: true, text: true, status: true },
      })
      picked = pending ? { gage: pending, reused: true } : null
    }
  }

  if (!picked) {
    return NextResponse.json({ text: null, candidates })
  }

  // Rotation "casino" (preset default / lecalme).
  const spins = 6 + Math.floor(Math.random() * 4) // 6 à 9 tours
  const randomAngle = Math.floor(Math.random() * 360) // 0 à 359°
  const spinDegrees = spins * 360 + randomAngle

  return NextResponse.json({
    id: picked.gage.id,
    text: picked.gage.text,
    status: "PENDING",
    reused: picked.reused,
    candidates,
    spinDegrees,
  })
}
