#!/usr/bin/env node
/**
 * Recette PostgreSQL jetable — Régie Live V2.
 * Plusieurs process, deux rooms, reconnexion, toasts simultanés, overlays existants.
 * Refuse toute DATABASE_URL non locale.
 *
 *   export DATABASE_URL="postgresql://coopstream:coopstream@127.0.0.1:5432/coopstream_recipe"
 *   npm run test:regie-v2-recipe
 */
import { spawn, spawnSync } from "node:child_process"
import { readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "@prisma/client"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const v2Migration = "20261223180000_add_regie_live_v2"
const hardenMigration = "20261223200000_regie_live_harden"
const defaultUrl =
  "postgresql://coopstream:coopstream@127.0.0.1:5432/coopstream_recipe"
const databaseUrl = process.env.DATABASE_URL || defaultUrl

const OVERLAY_POLLS = [
  { name: "hype", op: "getHype" },
  { name: "clips", op: "listClips" },
  { name: "wheel", op: "getWheel" },
  { name: "heartbeat", op: "getHeartbeat" },
  { name: "gsi", op: "getGsi" },
  { name: "test", op: "getTest" },
  { name: "regie-toast", op: "pending" },
]

function fail(message) {
  console.error(message)
  process.exit(1)
}

function assertLocal(urlString) {
  let parsed
  try {
    parsed = new URL(urlString)
  } catch {
    fail("DATABASE_URL invalide.")
  }
  if (!["127.0.0.1", "localhost", "::1"].includes(parsed.hostname)) {
    fail("Refus : la recette n'accepte qu'un PostgreSQL local jetable.")
  }
  if (/neon|vercel|amazonaws|supabase|prod/i.test(urlString)) {
    fail("Refus : DATABASE_URL ressemble à une base hébergée/prod.")
  }
}

assertLocal(databaseUrl)

function prismaUrl(dbName) {
  const url = new URL(databaseUrl)
  url.pathname = `/${dbName}`
  return url.toString()
}

function run(command, args, env = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, ...env },
  })
  if (result.status !== 0) fail(`${command} ${args.join(" ")} a échoué`)
}

function client(url) {
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString: url }),
  })
}

async function resetDatabase(adminUrl, dbName) {
  const admin = client(adminUrl)
  await admin.$executeRawUnsafe(
    `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${dbName}' AND pid <> pg_backend_pid()`,
  )
  await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${dbName}"`)
  await admin.$executeRawUnsafe(`CREATE DATABASE "${dbName}"`)
  await admin.$disconnect()
}

async function bootstrapAuthTables(url) {
  const prisma = client(url)
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "user" (
      "id" TEXT NOT NULL, "name" TEXT NOT NULL, "email" TEXT NOT NULL,
      "emailVerified" BOOLEAN NOT NULL DEFAULT false, "image" TEXT,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "user_pkey" PRIMARY KEY ("id")
    )`)
  await prisma.$executeRawUnsafe(
    `CREATE UNIQUE INDEX IF NOT EXISTS "user_email_key" ON "user"("email")`,
  )
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "session" (
      "id" TEXT NOT NULL, "expiresAt" TIMESTAMP(3) NOT NULL, "token" TEXT NOT NULL,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL, "ipAddress" TEXT, "userAgent" TEXT,
      "userId" TEXT NOT NULL, CONSTRAINT "session_pkey" PRIMARY KEY ("id")
    )`)
  await prisma.$executeRawUnsafe(
    `CREATE UNIQUE INDEX IF NOT EXISTS "session_token_key" ON "session"("token")`,
  )
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "account" (
      "id" TEXT NOT NULL, "accountId" TEXT NOT NULL, "providerId" TEXT NOT NULL,
      "userId" TEXT NOT NULL, "accessToken" TEXT, "refreshToken" TEXT, "idToken" TEXT,
      "accessTokenExpiresAt" TIMESTAMP(3), "refreshTokenExpiresAt" TIMESTAMP(3),
      "scope" TEXT, "password" TEXT,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "account_pkey" PRIMARY KEY ("id")
    )`)
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "verification" (
      "id" TEXT NOT NULL, "identifier" TEXT NOT NULL, "value" TEXT NOT NULL,
      "expiresAt" TIMESTAMP(3) NOT NULL,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "verification_pkey" PRIMARY KEY ("id")
    )`)
  await prisma.$disconnect()
}

function migrationDirs() {
  return readdirSync(path.join(root, "prisma", "migrations"), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
}

async function applyMigrationSql(url, name) {
  const sql = readFileSync(
    path.join(root, "prisma", "migrations", name, "migration.sql"),
    "utf8",
  )
  const prisma = client(url)
  const statements = sql
    .split(";")
    .map((part) =>
      part
        .split("\n")
        .filter((line) => !line.trim().startsWith("--"))
        .join("\n")
        .trim(),
    )
    .filter(Boolean)
  for (const statement of statements) {
    await prisma.$executeRawUnsafe(statement)
  }
  await prisma.$disconnect()
}

async function migrateFresh(url) {
  const dirs = migrationDirs()
  await applyMigrationSql(url, dirs[0])
  await bootstrapAuthTables(url)
  for (const name of dirs.slice(1)) {
    await applyMigrationSql(url, name)
  }
}

function startWorker(url) {
  const child = spawn(
    process.execPath,
    [path.join(root, "scripts", "regie-v2-pg-worker.mjs")],
    {
      cwd: root,
      env: { ...process.env, DATABASE_URL: url, NODE_ENV: "production" },
      stdio: ["pipe", "pipe", "inherit"],
    },
  )

  let buffer = ""
  const pending = []
  let readyResolve
  let readyReject
  const ready = new Promise((resolve, reject) => {
    readyResolve = resolve
    readyReject = reject
  })
  let isReady = false

  child.stdout.on("data", (chunk) => {
    buffer += chunk
    let newline = buffer.indexOf("\n")
    while (newline !== -1) {
      const line = buffer.slice(0, newline).trim()
      buffer = buffer.slice(newline + 1)
      if (!isReady) {
        if (line === "READY") {
          isReady = true
          readyResolve()
        }
      } else if (line) {
        const waiter = pending.shift()
        if (waiter) waiter.resolve(JSON.parse(line))
      }
      newline = buffer.indexOf("\n")
    }
  })
  child.on("error", (error) => {
    readyReject(error)
    for (const waiter of pending) waiter.reject(error)
  })
  child.on("close", (code) => {
    const error = new Error(`worker exit ${code}`)
    if (!isReady) readyReject(error)
    for (const waiter of pending) waiter.reject(error)
  })

  return {
    ready,
    send(command) {
      return new Promise((resolve, reject) => {
        pending.push({ resolve, reject })
        child.stdin.write(`${JSON.stringify(command)}\n`)
      })
    },
    stop() {
      child.stdin.end()
    },
  }
}

async function withWorkers(url, count, fn) {
  const workers = Array.from({ length: count }, () => startWorker(url))
  try {
    await Promise.all(workers.map((worker) => worker.ready))
    return await fn(workers)
  } finally {
    for (const worker of workers) worker.stop()
  }
}

async function seedRoom(url, key) {
  const prisma = client(url)
  await prisma.coopStreamRoom.upsert({
    where: { key },
    create: { key },
    update: {},
  })
  await prisma.$disconnect()
}

async function assertV2Tables(url) {
  const prisma = client(url)
  const rows = await prisma.$queryRaw`
    SELECT to_regclass('public."LiveJournalEvent"')::text AS journal,
           to_regclass('public."LiveTwitchMessage"')::text AS twitch,
           to_regclass('public."LiveStreamSession"')::text AS session
  `
  await prisma.$disconnect()
  if (!rows[0]?.journal || !rows[0]?.twitch || !rows[0]?.session) {
    fail("tables V2 absentes après migration")
  }
}

async function checkOverlays(worker, key, label) {
  await worker.send({
    op: "setHype",
    key,
    enabled: true,
    at: Date.now(),
  })
  await worker.send({
    op: "pushClip",
    key,
    id: `${key}-clip`,
    at: Date.now(),
  })
  await worker.send({
    op: "setWheel",
    key,
    id: `${key}-spin`,
    at: Date.now(),
  })
  await worker.send({
    op: "heartbeat",
    key,
    overlay: "/overlay-scoreboard",
  })
  await worker.send({
    op: "setGsi",
    key,
    round: 2,
    scoreCt: 1,
    scoreT: 0,
    at: Date.now(),
  })
  await worker.send({
    op: "setTest",
    key,
    id: `${key}-test`,
    at: Date.now(),
  })

  const hype = await worker.send({ op: "getHype", key })
  if (!hype.state?.enabled) fail(`${label}: overlay hype muet`)
  const clips = await worker.send({ op: "listClips", key })
  if (!clips.items?.some((item) => item.id === `${key}-clip`)) {
    fail(`${label}: overlay clips muet`)
  }
  const wheel = await worker.send({ op: "getWheel", key })
  if (wheel.event?.id !== `${key}-spin`) fail(`${label}: overlay roue muet`)
  const hb = await worker.send({ op: "getHeartbeat", key })
  if (!hb.status?.overlays?.length) fail(`${label}: heartbeat overlay muet`)
  const gsi = await worker.send({ op: "getGsi", key })
  if (gsi.snapshot?.round !== 2) fail(`${label}: overlay GSI muet`)
  const test = await worker.send({ op: "getTest", key })
  if (test.event?.id !== `${key}-test`) fail(`${label}: overlay test muet`)
}

async function main() {
  run("npx", ["prisma", "generate", "--schema", "prisma/schema.prisma"])
  const adminUrl = prismaUrl("postgres")
  const dbName = "coopstream_regie_v2_recipe"
  await resetDatabase(adminUrl, dbName)
  const url = prismaUrl(dbName)
  await migrateFresh(url)
  await assertV2Tables(url)
  await seedRoom(url, "room-a")
  await seedRoom(url, "room-b")

  await withWorkers(url, 3, async (workers) => {
    const t0 = Date.now()
    const started = await Promise.all([
      workers[0].send({
        op: "online",
        key: "room-a",
        twitchStreamId: "stream-a",
        startedAt: t0,
        category: "CS2",
        messageId: "online-a-1",
        eventAt: t0,
        now: t0,
      }),
      workers[1].send({
        op: "online",
        key: "room-a",
        twitchStreamId: "stream-a",
        startedAt: t0,
        category: "CS2",
        messageId: "online-a-2",
        eventAt: t0 + 5,
        now: t0 + 5,
      }),
      workers[2].send({
        op: "online",
        key: "room-b",
        twitchStreamId: "stream-b",
        startedAt: t0,
        category: "Just Chatting",
        messageId: "online-b-1",
        eventAt: t0,
        now: t0,
      }),
    ])
    const liveA = await workers[0].send({ op: "liveSessions", key: "room-a" })
    const liveB = await workers[0].send({ op: "liveSessions", key: "room-b" })
    if (liveA.sessions.length !== 1) fail("room-a: plus d'une session live")
    if (liveB.sessions.length !== 1) fail("room-b: plus d'une session live")
    if (started[0].session.id !== started[1].session.id) {
      fail("room-a: deux clients ont créé deux sessions")
    }
    if (liveA.sessions[0].id === liveB.sessions[0].id) {
      fail("fuite de session entre rooms")
    }

    await workers[1].send({
      op: "online",
      key: "room-a",
      twitchStreamId: "stream-a",
      startedAt: t0,
      messageId: "online-a-1",
      eventAt: t0,
      now: t0 + 20,
    })
    await workers[2].send({
      op: "offline",
      key: "room-a",
      messageId: "offline-stale",
      eventAt: t0 - 10_000,
      now: t0 + 30,
    })
    const stillLive = await workers[0].send({ op: "liveSessions", key: "room-a" })
    if (stillLive.sessions.length !== 1) {
      fail("un offline périmé a coupé le live")
    }

    await workers[0].send({
      op: "schedule",
      key: "room-a",
      templateId: "plus35",
      offsetMs: 35 * 60_000,
      title: "Plus35",
      durationMs: 2500,
      now: t0,
    })
    const before35 = await workers[1].send({
      op: "pending",
      key: "room-a",
      now: t0 + 60_000,
    })
    if (before35.toast?.title === "Plus35") {
      fail("l'événement +35 min a été servi trop tôt")
    }

    await workers[0].send({
      op: "schedule",
      key: "room-a",
      templateId: "toast-1",
      offsetMs: 0,
      title: "Un",
      durationMs: 2500,
      now: t0,
    })
    await workers[1].send({
      op: "schedule",
      key: "room-a",
      templateId: "toast-2",
      offsetMs: 0,
      title: "Deux",
      durationMs: 2500,
      now: t0,
    })
    await workers[2].send({
      op: "schedule",
      key: "room-a",
      templateId: "toast-3",
      offsetMs: 0,
      title: "Trois",
      durationMs: 2500,
      now: t0,
    })

    const firstPolls = await Promise.all([
      workers[0].send({ op: "pending", key: "room-a", now: t0 + 50 }),
      workers[1].send({ op: "pending", key: "room-a", now: t0 + 50 }),
      workers[2].send({ op: "pending", key: "room-a", now: t0 + 50 }),
    ])
    const firstIds = new Set(firstPolls.map((row) => row.toast?.id).filter(Boolean))
    if (firstIds.size !== 1) fail("plusieurs toasts simultanés à l'antenne")
    const firstToast = firstPolls.find((row) => row.toast)?.toast
    const firstTitle = firstToast?.title
    if (!firstTitle || !firstToast?.id) fail("aucun toast après programmation simultanée")

    const mid = await workers[0].send({
      op: "pending",
      key: "room-a",
      now: t0 + 800,
    })
    if (mid.toast?.title !== firstTitle) {
      fail("le toast suivant a interrompu le toast en cours")
    }

    const snapQueued = await workers[2].send({
      op: "snapshot",
      key: "room-a",
      now: t0 + 800,
    })
    const queuedToast = snapQueued.snapshot?.events?.find(
      (event) => event.status === "queued",
    )
    if (queuedToast?.id) {
      const badAck = await workers[1].send({
        op: "ack",
        key: "room-a",
        eventId: queuedToast.id,
        now: t0 + 810,
      })
      if (badAck.ok) fail("ACK d'un toast en file aurait dû être refusé")
    }

    await workers[0].send({
      op: "tick",
      key: "room-a",
      now: t0 + 2_600,
      reconcile: false,
    })
    const stillFirst = await workers[1].send({
      op: "pending",
      key: "room-a",
      now: t0 + 2_600,
    })
    if (stillFirst.toast?.title !== firstTitle) {
      fail("le timer a avancé la file sans ACK overlay")
    }

    const overlayAck = await workers[2].send({
      op: "ack",
      key: "room-a",
      eventId: firstToast.id,
      now: t0 + 2_610,
    })
    if (!overlayAck.ok) fail("ACK overlay du toast en lecture refusé")

    await workers[0].send({
      op: "tick",
      key: "room-a",
      now: t0 + 5_200,
      reconcile: false,
    })
    const second = await workers[1].send({
      op: "pending",
      key: "room-a",
      now: t0 + 5_200,
    })
    if (!second.toast || second.toast.title === firstTitle) {
      fail("la file FIFO n'a pas passé au toast suivant")
    }

    await workers[2].send({ op: "reconnect", key: "room-a", now: t0 + 5_300 })
    const afterReconnect = await workers[0].send({
      op: "liveSessions",
      key: "room-a",
    })
    if (afterReconnect.sessions.length !== 1) {
      fail("reconnexion: session live perdue ou dupliquée")
    }

    const simAttempt = await workers[0].send({
      op: "simulate",
      key: "room-b",
      category: "SimB",
      now: t0 + 3_000,
    })
    if (simAttempt.ok !== false) {
      fail("la simulation aurait dû être refusée pendant le live Twitch")
    }
    const liveBAfterSim = await workers[1].send({
      op: "liveSessions",
      key: "room-b",
    })
    if (liveBAfterSim.sessions[0]?.source !== "twitch") {
      fail("la simulation a écrasé le live Twitch de room-b")
    }

    await workers[0].send({ op: "failAfterDedupe" })
    const failedOffline = await workers[0].send({
      op: "offline",
      key: "room-b",
      messageId: "offline-b-retry",
      eventAt: t0 + 6_000,
      now: t0 + 6_000,
    })
    if (failedOffline.ok !== false) {
      fail("l'échec injecté après déduplication aurait dû remonter")
    }
    const liveBAfterFail = await Promise.race([
      workers[1].send({ op: "liveSessions", key: "room-b" }),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("transaction régie suspendue")), 5_000),
      ),
    ])
    if (liveBAfterFail.sessions?.length !== 1) {
      fail("l'échec après dédup a laissé un état partiel ou a coupé le live")
    }
    const retryOffline = await workers[1].send({
      op: "offline",
      key: "room-b",
      messageId: "offline-b-retry",
      eventAt: t0 + 6_000,
      now: t0 + 6_100,
    })
    if (retryOffline.ok === false) {
      fail(`retry offline après échec a échoué: ${retryOffline.error ?? ""}`)
    }
    const liveBAfterRetry = await workers[2].send({
      op: "liveSessions",
      key: "room-b",
    })
    if (liveBAfterRetry.sessions.length !== 0) {
      fail("le retry offline n'a pas clôturé le live")
    }
    await workers[0].send({
      op: "offline",
      key: "room-b",
      messageId: "offline-b-retry",
      eventAt: t0 + 6_000,
      now: t0 + 6_200,
    })
    const liveBAfterDup = await workers[0].send({
      op: "liveSessions",
      key: "room-b",
    })
    if (liveBAfterDup.sessions.length !== 0) {
      fail("le rejeu du même offline a rouvert ou dupliqué une session")
    }

    const simB = await workers[0].send({
      op: "simulate",
      key: "room-b",
      category: "SimB",
      now: t0 + 6_300,
    })
    if (!simB.session?.id) fail("simulation room-b impossible après le live")
    await workers[1].send({
      op: "online",
      key: "room-b",
      twitchStreamId: "stream-b",
      startedAt: t0,
      messageId: "online-b-stale-sim",
      eventAt: t0 + 6_400,
      now: t0 + 6_400,
    })
    const liveBAfterStaleOnline = await workers[2].send({
      op: "liveSessions",
      key: "room-b",
    })
    if (
      liveBAfterStaleOnline.sessions.length !== 1 ||
      liveBAfterStaleOnline.sessions[0]?.source !== "simulation"
    ) {
      fail("un stream.online ancien a clôturé la simulation")
    }
    await workers[0].send({ op: "stopSim", key: "room-b", now: t0 + 6_500 })

    await workers[0].send({
      op: "marker",
      key: "room-a",
      id: "mk-recipe",
      text: "Highlight",
      now: t0 + 4_000,
    })
    const exported = await workers[1].send({ op: "exportJournal", key: "room-a" })
    if (exported.journal?.kind !== "coopstream.live-journal") {
      fail("export journal invalide")
    }
    if (!exported.journal.events.some((event) => event.id === "mk-recipe")) {
      fail("marqueur absent de l'export")
    }
    const exportedB = await workers[2].send({ op: "exportJournal", key: "room-b" })
    if (exportedB.journal.events.some((event) => event.id === "mk-recipe")) {
      fail("fuite de journal entre rooms")
    }

    await checkOverlays(workers[0], "room-a", "room-a")
    await checkOverlays(workers[1], "room-b", "room-b")
    const hypeB = await workers[2].send({ op: "getHype", key: "room-b" })
    const clipsA = await workers[2].send({ op: "listClips", key: "room-a" })
    if (!hypeB.state?.enabled) fail("overlay hype room-b")
    if (clipsA.items?.some((item) => item.id === "room-b-clip")) {
      fail("fuite clips entre rooms")
    }

    for (const poll of OVERLAY_POLLS) {
      const a = await workers[0].send({ op: poll.op, key: "room-a", now: Date.now() })
      const b = await workers[1].send({ op: poll.op, key: "room-b", now: Date.now() })
      if (!a || !b) fail(`poll overlay ${poll.name} vide`)
    }
  })

  const prisma = client(url)
  const rooms = await prisma.coopStreamRoom.findMany({
    where: { key: { in: ["room-a", "room-b"] } },
  })
  await prisma.$disconnect()
  if (rooms.length !== 2) fail("rooms de recette perdues")

  const after = client(url)
  const playingCount = await after.$queryRaw`
    SELECT "roomKey", COUNT(*)::int AS n
    FROM "LiveRegieEvent"
    WHERE status = 'playing'
    GROUP BY "roomKey"
  `
  await after.$disconnect()
  if (playingCount.some((row) => row.n > 1)) {
    fail("plus d'un toast playing par room")
  }

  console.log("Recette PostgreSQL Régie Live V2 : OK")
  console.log(`Migration : ${v2Migration} + ${hardenMigration}`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
