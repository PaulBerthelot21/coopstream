type Row = Record<string, unknown>

type Where = Record<string, unknown> | undefined

function globalDb() {
  const g = globalThis as unknown as {
    __coopstreamTestLiveDb?: FakeLiveDb
  }
  if (!g.__coopstreamTestLiveDb) {
    g.__coopstreamTestLiveDb = createEmptyDb()
  }
  return g.__coopstreamTestLiveDb
}

type FakeLiveDb = {
  hype: Map<string, Row>
  clips: Row[]
  wheel: Map<string, Row>
  gsi: Map<string, Row>
  overlays: Row[]
  wheelHb: Map<string, Row>
  test: Map<string, Row>
  clipSeq: number
  overlaySeq: number
}

function createEmptyDb(): FakeLiveDb {
  return {
    hype: new Map(),
    clips: [],
    wheel: new Map(),
    gsi: new Map(),
    overlays: [],
    wheelHb: new Map(),
    test: new Map(),
    clipSeq: 0,
    overlaySeq: 0,
  }
}

function asDate(value: unknown): number | null {
  if (value instanceof Date) return value.getTime()
  if (typeof value === "number") return value
  return null
}

function matches(row: Row, where: Where): boolean {
  if (!where) return true
  for (const [key, expected] of Object.entries(where)) {
    if (expected && typeof expected === "object" && !(expected instanceof Date)) {
      const cond = expected as Record<string, unknown>
      if ("in" in cond) {
        if (!(cond.in as unknown[]).includes(row[key])) return false
        continue
      }
      if ("lt" in cond || "gte" in cond) {
        const actual = asDate(row[key])
        if (actual == null) return false
        if ("lt" in cond) {
          const bound = asDate(cond.lt)
          if (bound == null || !(actual < bound)) return false
        }
        if ("gte" in cond) {
          const bound = asDate(cond.gte)
          if (bound == null || !(actual >= bound)) return false
        }
        continue
      }
      for (const [nestedKey, nestedVal] of Object.entries(cond)) {
        if (row[nestedKey] !== nestedVal) return false
      }
      continue
    }
    const actual = row[key]
    if (actual instanceof Date && expected instanceof Date) {
      if (actual.getTime() !== expected.getTime()) return false
      continue
    }
    if (actual !== expected) return false
  }
  return true
}

function sortRows(rows: Row[], orderBy?: Record<string, "asc" | "desc">) {
  if (!orderBy) return rows
  const [field, dir] = Object.entries(orderBy)[0] ?? []
  if (!field) return rows
  return [...rows].sort((a, b) => {
    const av = asDate(a[field]) ?? 0
    const bv = asDate(b[field]) ?? 0
    return dir === "desc" ? bv - av : av - bv
  })
}

function uniqueError() {
  return Object.assign(new Error("Unique constraint"), { code: "P2002" })
}

export function resetFakeLiveDb() {
  const g = globalThis as unknown as { __coopstreamTestLiveDb?: FakeLiveDb }
  g.__coopstreamTestLiveDb = createEmptyDb()
}

export function createFakeLivePrisma() {
  const db = () => globalDb()

  return {
    liveHypeState: {
      findUnique: async ({ where }: { where: { roomKey: string } }) =>
        db().hype.get(where.roomKey) ?? null,
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { roomKey: string }
        create: Row
        update: Row
      }) => {
        const existing = db().hype.get(where.roomKey)
        const next = existing ? { ...existing, ...update } : { ...create }
        db().hype.set(where.roomKey, next)
        return next
      },
    },
    liveClip: {
      create: async ({ data }: { data: Row }) => {
        const roomKey = String(data.roomKey)
        const clipId = String(data.clipId)
        if (db().clips.some((row) => row.roomKey === roomKey && row.clipId === clipId)) {
          throw uniqueError()
        }
        db().clipSeq += 1
        const row = { id: `clip-row-${db().clipSeq}`, ...data }
        db().clips.push(row)
        return row
      },
      findMany: async ({
        where,
        orderBy,
        take,
      }: {
        where?: Where
        orderBy?: Record<string, "asc" | "desc">
        take?: number
      }) => {
        let rows = db().clips.filter((row) => matches(row, where))
        rows = sortRows(rows, orderBy)
        if (typeof take === "number") rows = rows.slice(0, take)
        return rows
      },
      deleteMany: async ({ where }: { where?: Where } = {}) => {
        const before = db().clips.length
        db().clips = db().clips.filter((row) => !matches(row, where))
        return { count: before - db().clips.length }
      },
    },
    liveWheelSpin: {
      findUnique: async ({ where }: { where: { roomKey: string } }) =>
        db().wheel.get(where.roomKey) ?? null,
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { roomKey: string }
        create: Row
        update: Row
      }) => {
        const existing = db().wheel.get(where.roomKey)
        const next = existing ? { ...existing, ...update } : { ...create }
        db().wheel.set(where.roomKey, next)
        return next
      },
      deleteMany: async ({ where }: { where?: Where } = {}) => {
        if (!where || Object.keys(where).length === 0) {
          const count = db().wheel.size
          db().wheel.clear()
          return { count }
        }
        const key = String((where as { roomKey?: string }).roomKey ?? "")
        const had = db().wheel.delete(key)
        return { count: had ? 1 : 0 }
      },
    },
    liveGsiSnapshot: {
      findUnique: async ({ where }: { where: { roomKey: string } }) =>
        db().gsi.get(where.roomKey) ?? null,
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { roomKey: string }
        create: Row
        update: Row
      }) => {
        const existing = db().gsi.get(where.roomKey)
        const next = existing ? { ...existing, ...update } : { ...create }
        db().gsi.set(where.roomKey, next)
        return next
      },
    },
    liveOverlayHeartbeat: {
      findUnique: async ({
        where,
      }: {
        where: { roomKey_overlay: { roomKey: string; overlay: string } }
      }) => {
        const { roomKey, overlay } = where.roomKey_overlay
        return (
          db().overlays.find(
            (row) => row.roomKey === roomKey && row.overlay === overlay,
          ) ?? null
        )
      },
      findMany: async ({ where }: { where?: Where }) =>
        db().overlays.filter((row) => matches(row, where)),
      count: async ({ where }: { where?: Where }) =>
        db().overlays.filter((row) => matches(row, where)).length,
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { roomKey_overlay: { roomKey: string; overlay: string } }
        create: Row
        update: Row
      }) => {
        const { roomKey, overlay } = where.roomKey_overlay
        const idx = db().overlays.findIndex(
          (row) => row.roomKey === roomKey && row.overlay === overlay,
        )
        if (idx >= 0) {
          db().overlays[idx] = { ...db().overlays[idx], ...update }
          return db().overlays[idx]
        }
        db().overlaySeq += 1
        const row = { id: `hb-${db().overlaySeq}`, ...create }
        db().overlays.push(row)
        return row
      },
      deleteMany: async ({ where }: { where?: Where } = {}) => {
        const before = db().overlays.length
        db().overlays = db().overlays.filter((row) => !matches(row, where))
        return { count: before - db().overlays.length }
      },
    },
    liveWheelHeartbeat: {
      findUnique: async ({ where }: { where: { roomKey: string } }) =>
        db().wheelHb.get(where.roomKey) ?? null,
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { roomKey: string }
        create: Row
        update: Row
      }) => {
        const existing = db().wheelHb.get(where.roomKey)
        const next = existing ? { ...existing, ...update } : { ...create }
        db().wheelHb.set(where.roomKey, next)
        return next
      },
      deleteMany: async ({ where }: { where?: Where } = {}) => {
        if (!where || Object.keys(where).length === 0) {
          const count = db().wheelHb.size
          db().wheelHb.clear()
          return { count }
        }
        const key = String((where as { roomKey?: string }).roomKey ?? "")
        const had = db().wheelHb.delete(key)
        return { count: had ? 1 : 0 }
      },
    },
    liveTestEvent: {
      findUnique: async ({ where }: { where: { roomKey: string } }) =>
        db().test.get(where.roomKey) ?? null,
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { roomKey: string }
        create: Row
        update: Row
      }) => {
        const existing = db().test.get(where.roomKey)
        const next = existing ? { ...existing, ...update } : { ...create }
        db().test.set(where.roomKey, next)
        return next
      },
      deleteMany: async ({ where }: { where?: Where } = {}) => {
        if (!where || Object.keys(where).length === 0) {
          const count = db().test.size
          db().test.clear()
          return { count }
        }
        const key = String((where as { roomKey?: string }).roomKey ?? "")
        const had = db().test.delete(key)
        return { count: had ? 1 : 0 }
      },
    },
  }
}
