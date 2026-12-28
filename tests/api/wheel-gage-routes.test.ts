import { NextRequest } from "next/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/prisma", () => ({
  prisma: {
    coopStreamRoom: { findUnique: vi.fn() },
    wheelTextChallenge: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      updateMany: vi.fn(),
      count: vi.fn(),
    },
  },
}))

import { GET as drawGet } from "@/app/api/coopstream/rooms/[key]/wheel-items/draw/route"
import {
  GET as gageGet,
  POST as gagePost,
} from "@/app/api/coopstream/rooms/[key]/wheel-items/gage/route"
import { prisma } from "@/lib/prisma"

const room = vi.mocked(prisma.coopStreamRoom.findUnique)
const findMany = vi.mocked(prisma.wheelTextChallenge.findMany)
const findFirst = vi.mocked(prisma.wheelTextChallenge.findFirst)
const updateMany = vi.mocked(prisma.wheelTextChallenge.updateMany)
const count = vi.mocked(prisma.wheelTextChallenge.count)

const ctx = (key: string) => ({ params: Promise.resolve({ key }) })

function post(key: string, body: unknown) {
  return gagePost(
    new NextRequest(`http://localhost/api/coopstream/rooms/${key}/wheel-items/gage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    ctx(key),
  )
}

beforeEach(() => {
  room.mockReset()
  findMany.mockReset()
  findFirst.mockReset()
  updateMany.mockReset()
  count.mockReset()
  count.mockResolvedValue(0 as never)
  findFirst.mockResolvedValue(null as never)
})

describe("GET wheel-items/draw", () => {
  const draw = (key = "k1") =>
    drawGet(new NextRequest("http://localhost/draw"), ctx(key))

  it("passe le gage tiré en PENDING, scopé à la room", async () => {
    room.mockResolvedValue({ id: "room-1" } as never)
    findMany.mockResolvedValue([
      { id: "a", text: "Gage A", status: "IDLE" },
      { id: "b", text: "Gage B", status: "DONE" },
    ] as never)
    updateMany.mockResolvedValue({ count: 1 } as never)

    const data = await (await draw()).json()

    expect(data).toMatchObject({ id: "a", text: "Gage A", status: "PENDING", reused: false })
    expect(findMany.mock.calls[0]![0]).toMatchObject({ where: { roomId: "room-1" } })
    expect(updateMany.mock.calls[0]![0]).toMatchObject({
      where: { id: "a", roomId: "room-1", status: { not: "PENDING" } },
      data: { status: "PENDING" },
    })
  })

  it("ne tire pas de nouveau gage tant qu'un est en attente", async () => {
    room.mockResolvedValue({ id: "room-1" } as never)
    findMany.mockResolvedValue([
      { id: "a", text: "Gage A", status: "IDLE" },
      { id: "b", text: "Gage B", status: "PENDING" },
    ] as never)

    const data = await (await draw()).json()

    expect(data).toMatchObject({ id: "b", text: "Gage B", reused: true })
    expect(updateMany).not.toHaveBeenCalled()
  })

  it("renvoie le gage déjà en attente si un tirage concurrent a gagné", async () => {
    room.mockResolvedValue({ id: "room-1" } as never)
    findMany.mockResolvedValue([{ id: "a", text: "Gage A", status: "IDLE" }] as never)
    updateMany.mockResolvedValue({ count: 0 } as never)
    findFirst.mockResolvedValue({ id: "z", text: "Gage Z", status: "PENDING" } as never)

    const data = await (await draw()).json()

    expect(data).toMatchObject({ id: "z", reused: true })
  })

  it("renvoie text null pour une room inconnue", async () => {
    room.mockResolvedValue(null as never)
    expect((await (await draw("nope")).json()).text).toBeNull()
  })
})

describe("/wheel-items/gage", () => {
  it("GET renvoie un état vide sans room", async () => {
    room.mockResolvedValue(null as never)
    const res = await gageGet(new NextRequest("http://localhost/g"), ctx("nope"))
    expect(await res.json()).toMatchObject({ pending: null, totalCount: 0 })
  })

  it("GET expose le gage en attente et le dernier gage fait récemment", async () => {
    room.mockResolvedValue({ id: "room-1" } as never)
    findFirst.mockImplementation((async (args: { where: { status: string } }) =>
      args.where.status === "PENDING"
        ? { id: "a", text: "Gage A", status: "PENDING", drawnAt: new Date(), doneAt: null }
        : { id: "b", text: "Gage B", status: "DONE", drawnAt: null, doneAt: new Date() }) as never)
    count.mockResolvedValueOnce(1 as never).mockResolvedValueOnce(3 as never)

    const res = await gageGet(new NextRequest("http://localhost/g"), ctx("k1"))
    const data = await res.json()

    expect(data.pending).toMatchObject({ id: "a", status: "PENDING" })
    expect(data.recentlyDone).toMatchObject({ id: "b", status: "DONE" })
    expect(data).toMatchObject({ doneCount: 1, totalCount: 3 })
  })

  it("GET masque un gage fait depuis trop longtemps", async () => {
    room.mockResolvedValue({ id: "room-1" } as never)
    findFirst.mockImplementation((async (args: { where: { status: string } }) =>
      args.where.status === "PENDING"
        ? null
        : {
            id: "b",
            text: "Gage B",
            status: "DONE",
            drawnAt: null,
            doneAt: new Date(Date.now() - 5 * 60_000),
          }) as never)

    const res = await gageGet(new NextRequest("http://localhost/g"), ctx("k1"))
    expect((await res.json()).recentlyDone).toBeNull()
  })

  it("POST refuse une clé inconnue", async () => {
    room.mockResolvedValue(null as never)
    expect((await post("nope", { action: "done" })).status).toBe(401)
    expect(updateMany).not.toHaveBeenCalled()
  })

  it("POST refuse une action invalide", async () => {
    room.mockResolvedValue({ id: "room-1", userId: "u" } as never)
    expect((await post("k1", { action: "explode" })).status).toBe(400)
  })

  it("POST done marque le gage en attente de la room uniquement", async () => {
    room.mockResolvedValue({ id: "room-1", userId: "u" } as never)
    updateMany.mockResolvedValue({ count: 1 } as never)

    const res = await post("k1", { action: "done", id: "a" })

    expect(res.status).toBe(200)
    expect(updateMany.mock.calls[0]![0]).toMatchObject({
      where: { roomId: "room-1", status: "PENDING", id: "a" },
      data: { status: "DONE" },
    })
  })

  it("POST cancel remet le gage dans la roue", async () => {
    room.mockResolvedValue({ id: "room-1", userId: "u" } as never)
    updateMany.mockResolvedValue({ count: 1 } as never)

    await post("k1", { action: "cancel" })

    expect(updateMany.mock.calls[0]![0]).toMatchObject({
      where: { roomId: "room-1", status: "PENDING" },
      data: { status: "IDLE", drawnAt: null },
    })
  })

  it("POST renvoie 409 s'il n'y a pas de gage en attente", async () => {
    room.mockResolvedValue({ id: "room-1", userId: "u" } as never)
    updateMany.mockResolvedValue({ count: 0 } as never)

    const res = await post("k1", { action: "done", id: "stale" })

    expect(res.status).toBe(409)
  })

  it("POST restore remet un gage fait en Disponible", async () => {
    room.mockResolvedValue({ id: "room-1", userId: "u" } as never)
    updateMany.mockResolvedValue({ count: 1 } as never)

    const res = await post("k1", { action: "restore", id: "b" })

    expect(res.status).toBe(200)
    expect(updateMany.mock.calls[0]![0]).toMatchObject({
      where: { roomId: "room-1", id: "b", status: "DONE" },
      data: { status: "IDLE", drawnAt: null, doneAt: null },
    })
  })

  it("POST restore exige un id", async () => {
    room.mockResolvedValue({ id: "room-1", userId: "u" } as never)
    expect((await post("k1", { action: "restore" })).status).toBe(400)
    expect(updateMany).not.toHaveBeenCalled()
  })

  it("POST restore renvoie 409 si le gage n'est pas fait", async () => {
    room.mockResolvedValue({ id: "room-1", userId: "u" } as never)
    updateMany.mockResolvedValue({ count: 0 } as never)

    const res = await post("k1", { action: "restore", id: "idle" })
    expect(res.status).toBe(409)
  })

  it("POST reset remet tous les gages Disponibles sans supprimer les textes", async () => {
    room.mockResolvedValue({ id: "room-1", userId: "u" } as never)
    updateMany.mockResolvedValue({ count: 4 } as never)
    count.mockResolvedValue(0 as never)

    const res = await post("k1", { action: "reset" })
    const data = await res.json()

    expect(res.status).toBe(200)
    expect(updateMany.mock.calls[0]![0]).toMatchObject({
      where: { roomId: "room-1" },
      data: { status: "IDLE", drawnAt: null, doneAt: null },
    })
    expect(data).toMatchObject({ ok: true, pending: null, recentlyDone: null, doneCount: 0 })
  })
})
