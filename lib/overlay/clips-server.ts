import type { ClipItem } from "@/lib/overlay/clips"
import { isUniqueConstraint } from "@/lib/live/errors"
import { fromMs, toMs, withLiveStore } from "@/lib/live/with-store"
import { prisma } from "@/lib/prisma"

type Store = { byKey: Map<string, ClipItem[]> }

const globalForStore = globalThis as unknown as {
  __coopstreamClipsStore?: Store
}

function getMemoryStore(): Store {
  if (!globalForStore.__coopstreamClipsStore) {
    globalForStore.__coopstreamClipsStore = { byKey: new Map() }
  }
  return globalForStore.__coopstreamClipsStore
}

export const CLIPS_MAX_ITEMS = 12
export const CLIPS_TTL_MS = 10 * 60_000

function pruneMemory(items: ClipItem[], now: number): ClipItem[] {
  return items.filter((c) => now - c.at < CLIPS_TTL_MS).slice(0, CLIPS_MAX_ITEMS)
}

function memoryPush(scopeKey: string, item: ClipItem): ClipItem[] {
  const current = getMemoryStore().byKey.get(scopeKey) ?? []
  if (current.some((c) => c.id === item.id)) {
    const next = pruneMemory(current, Date.now())
    getMemoryStore().byKey.set(scopeKey, next)
    return next
  }
  const next = pruneMemory([item, ...current], Date.now())
  getMemoryStore().byKey.set(scopeKey, next)
  return next
}

function memoryList(scopeKey: string): ClipItem[] {
  const current = getMemoryStore().byKey.get(scopeKey) ?? []
  const next = pruneMemory(current, Date.now())
  getMemoryStore().byKey.set(scopeKey, next)
  return next
}

function toClipItem(row: {
  clipId: string
  url: string
  caption: string
  from: string
  at: Date
}): ClipItem {
  return {
    id: row.clipId,
    url: row.url,
    caption: row.caption,
    from: row.from,
    at: toMs(row.at),
  }
}

async function prunePrisma(scopeKey: string, now: number) {
  const cutoff = fromMs(now - CLIPS_TTL_MS)
  await prisma.liveClip.deleteMany({
    where: { roomKey: scopeKey, at: { lt: cutoff } },
  })
  const rows = await prisma.liveClip.findMany({
    where: { roomKey: scopeKey },
    orderBy: { at: "desc" },
  })
  if (rows.length > CLIPS_MAX_ITEMS) {
    const extraIds = rows.slice(CLIPS_MAX_ITEMS).map((row) => row.id)
    await prisma.liveClip.deleteMany({
      where: { id: { in: extraIds } },
    })
  }
}

async function listPrisma(scopeKey: string): Promise<ClipItem[]> {
  const cutoff = fromMs(Date.now() - CLIPS_TTL_MS)
  const rows = await prisma.liveClip.findMany({
    where: { roomKey: scopeKey, at: { gte: cutoff } },
    orderBy: { at: "desc" },
    take: CLIPS_MAX_ITEMS,
  })
  return rows.map(toClipItem)
}

export async function pushClipItem(
  scopeKey: string,
  item: ClipItem,
): Promise<ClipItem[]> {
  return withLiveStore(
    async () => {
      try {
        await prisma.liveClip.create({
          data: {
            roomKey: scopeKey,
            clipId: item.id,
            url: item.url,
            caption: item.caption,
            from: item.from,
            at: fromMs(item.at),
          },
        })
      } catch (error) {
        if (!isUniqueConstraint(error)) throw error
      }
      await prunePrisma(scopeKey, Date.now())
      return listPrisma(scopeKey)
    },
    () => memoryPush(scopeKey, item),
  )
}

export async function listClipItems(scopeKey: string): Promise<ClipItem[]> {
  return withLiveStore(
    () => listPrisma(scopeKey),
    () => memoryList(scopeKey),
  )
}
