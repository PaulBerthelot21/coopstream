#!/usr/bin/env node
/**
 * Recette PostgreSQL jetable pour l'état live.
 * N'utilise jamais une DATABASE_URL de production.
 *
 *   export DATABASE_URL="postgresql://coopstream:coopstream@127.0.0.1:5432/coopstream_recipe"
 *   npm run test:live-pg-recipe
 */
import { spawn, spawnSync } from "node:child_process"
import { readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "@prisma/client"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const liveMigration = "20261223120000_add_live_state_tables"
const defaultUrl =
  "postgresql://coopstream:coopstream@127.0.0.1:5432/coopstream_recipe"
const databaseUrl = process.env.DATABASE_URL || defaultUrl
const iterations = Number(process.env.LIVE_RECIPE_ITERS || 20)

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
  const host = parsed.hostname
  if (!["127.0.0.1", "localhost", "::1"].includes(host)) {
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

/**
 * Les migrations Prisma du dépôt référencent les tables Better Auth
 * (`user`, …) sans les créer. Une base jetable neuve doit les avoir
 * avant `migrate deploy`.
 */
async function bootstrapAuthTables(url) {
  const prisma = client(url)
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "user" (
      "id" TEXT NOT NULL,
      "name" TEXT NOT NULL,
      "email" TEXT NOT NULL,
      "emailVerified" BOOLEAN NOT NULL DEFAULT false,
      "image" TEXT,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      CONSTRAINT "user_pkey" PRIMARY KEY ("id")
    )
  `)
  await prisma.$executeRawUnsafe(
    `CREATE UNIQUE INDEX IF NOT EXISTS "user_email_key" ON "user"("email")`,
  )
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "session" (
      "id" TEXT NOT NULL,
      "expiresAt" TIMESTAMP(3) NOT NULL,
      "token" TEXT NOT NULL,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      "ipAddress" TEXT,
      "userAgent" TEXT,
      "userId" TEXT NOT NULL,
      CONSTRAINT "session_pkey" PRIMARY KEY ("id")
    )
  `)
  await prisma.$executeRawUnsafe(
    `CREATE UNIQUE INDEX IF NOT EXISTS "session_token_key" ON "session"("token")`,
  )
  await prisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS "session_userId_idx" ON "session"("userId")`,
  )
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "account" (
      "id" TEXT NOT NULL,
      "accountId" TEXT NOT NULL,
      "providerId" TEXT NOT NULL,
      "userId" TEXT NOT NULL,
      "accessToken" TEXT,
      "refreshToken" TEXT,
      "idToken" TEXT,
      "accessTokenExpiresAt" TIMESTAMP(3),
      "refreshTokenExpiresAt" TIMESTAMP(3),
      "scope" TEXT,
      "password" TEXT,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      CONSTRAINT "account_pkey" PRIMARY KEY ("id")
    )
  `)
  await prisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS "account_userId_idx" ON "account"("userId")`,
  )
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "verification" (
      "id" TEXT NOT NULL,
      "identifier" TEXT NOT NULL,
      "value" TEXT NOT NULL,
      "expiresAt" TIMESTAMP(3) NOT NULL,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      CONSTRAINT "verification_pkey" PRIMARY KEY ("id")
    )
  `)
  await prisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS "verification_identifier_idx" ON "verification"("identifier")`,
  )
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

/**
 * Base neuve : init, tables Better Auth (hors historique Prisma), puis le reste.
 * `migrate deploy` seul échoue ici : la 2e migration référence `user`, absente
 * des migrations, et une base déjà peuplée sans `_prisma_migrations` est refusée.
 */
async function migrateFresh(url) {
  const dirs = migrationDirs()
  await applyMigrationSql(url, dirs[0])
  await bootstrapAuthTables(url)
  for (const name of dirs.slice(1)) {
    await applyMigrationSql(url, name)
  }
}

async function migrateExistingThenLive(url) {
  const dirs = migrationDirs().filter((name) => name !== liveMigration)
  await applyMigrationSql(url, dirs[0])
  await bootstrapAuthTables(url)
  for (const name of dirs.slice(1)) {
    await applyMigrationSql(url, name)
  }

  const prisma = client(url)
  const missing = await prisma.$queryRaw`
    SELECT to_regclass('public."LiveHypeState"')::text AS live
  `
  await prisma.$disconnect()
  if (missing[0]?.live) {
    fail("existing: la migration live ne devait pas encore être appliquée")
  }

  await applyMigrationSql(url, liveMigration)
}

async function assertLiveTables(url, label) {
  const prisma = client(url)
  const rows = await prisma.$queryRaw`
    SELECT to_regclass('public."LiveHypeState"')::text AS hype,
           to_regclass('public."LiveWheelSpin"')::text AS wheel,
           to_regclass('public."LiveTestEvent"')::text AS test
  `
  await prisma.$disconnect()
  if (!rows[0]?.hype || !rows[0]?.wheel || !rows[0]?.test) {
    fail(`${label}: tables live absentes après migration`)
  }
}

function startWorker(url) {
  const child = spawn(process.execPath, [path.join(root, "scripts", "live-pg-worker.mjs")], {
    cwd: root,
    env: { ...process.env, DATABASE_URL: url, NODE_ENV: "production" },
    stdio: ["pipe", "pipe", "inherit"],
  })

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

async function readHype(url, key) {
  const prisma = client(url)
  const row = await prisma.liveHypeState.findUnique({ where: { roomKey: key } })
  await prisma.$disconnect()
  return row
}

async function readWheel(url, key) {
  const prisma = client(url)
  const row = await prisma.liveWheelSpin.findUnique({ where: { roomKey: key } })
  await prisma.$disconnect()
  return row
}

async function readTest(url, key) {
  const prisma = client(url)
  const row = await prisma.liveTestEvent.findUnique({ where: { roomKey: key } })
  await prisma.$disconnect()
  return row
}

async function runSuite(label, url) {
  console.log(`\n== ${label} ==`)
  await seedRoom(url, "room-a")
  await seedRoom(url, "room-b")

  await withWorkers(url, 3, async (workers) => {
    for (let i = 0; i < iterations; i += 1) {
      const newer = Date.now()
      const older = newer - 5_000
      await Promise.all([
        workers[0].send({
          op: "setHype",
          key: "room-a",
          enabled: true,
          at: newer,
        }),
        workers[1].send({
          op: "setHype",
          key: "room-a",
          enabled: false,
          at: older,
        }),
      ])
      const hype = await readHype(url, "room-a")
      if (!hype?.enabled || hype.at.getTime() !== newer) {
        fail(`${label}: hype hors ordre a écrasé l'état le plus récent (iter ${i})`)
      }
    }

    const dupAt = Date.now()
    await Promise.all([
      workers[0].send({
        op: "setHype",
        key: "room-a",
        enabled: true,
        at: dupAt,
      }),
      workers[1].send({
        op: "setHype",
        key: "room-a",
        enabled: true,
        at: dupAt,
      }),
    ])

    await workers[2].send({
      op: "setHype",
      key: "room-b",
      enabled: false,
      at: Date.now(),
    })
    const hypeB = await readHype(url, "room-b")
    if (hypeB?.enabled) fail(`${label}: fuite de room hype`)

    for (let i = 0; i < iterations; i += 1) {
      const spinAt = Date.now()
      await Promise.all([
        workers[0].send({
          op: "setWheel",
          key: "room-a",
          id: `spin-new-${i}`,
          at: spinAt,
        }),
        workers[1].send({
          op: "setWheel",
          key: "room-a",
          id: `spin-old-${i}`,
          at: spinAt - 4_000,
        }),
        workers[2].send({
          op: "setWheel",
          key: "room-a",
          id: `spin-new-${i}`,
          at: spinAt,
        }),
      ])
      const wheel = await readWheel(url, "room-a")
      if (wheel?.eventId !== `spin-new-${i}`) {
        fail(`${label}: dédup/ordre roue incorrect (${wheel?.eventId}, iter ${i})`)
      }
    }

    for (let i = 0; i < iterations; i += 1) {
      const expiredAt = Date.now() - 61_000
      const prisma = client(url)
      await prisma.liveWheelSpin.upsert({
        where: { roomKey: "room-a" },
        create: {
          roomKey: "room-a",
          eventId: `spin-expired-${i}`,
          at: new Date(expiredAt),
        },
        update: {
          eventId: `spin-expired-${i}`,
          at: new Date(expiredAt),
        },
      })
      await prisma.$disconnect()

      const freshAt = Date.now()
      const results = await Promise.all([
        workers[0].send({ op: "getWheel", key: "room-a" }),
        workers[1].send({
          op: "setWheel",
          key: "room-a",
          id: `spin-after-expiry-${i}`,
          at: freshAt,
        }),
        workers[2].send({ op: "getWheel", key: "room-a" }),
      ])
      const after = await readWheel(url, "room-a")
      if (after?.eventId !== `spin-after-expiry-${i}`) {
        fail(
          `${label}: GET expiry a perdu le nouvel event (${after?.eventId}, iter ${i})`,
        )
      }
      const visible = results.some(
        (result) => result.event?.id === `spin-after-expiry-${i}`,
      )
      if (!visible) {
        const polled = await workers[0].send({ op: "getWheel", key: "room-a" })
        if (polled.event?.id !== `spin-after-expiry-${i}`) {
          fail(`${label}: poll OBS roue ne voit pas le nouvel event (iter ${i})`)
        }
      }
    }

    for (let i = 0; i < iterations; i += 1) {
      const expiredAt = Date.now() - 31_000
      const prisma = client(url)
      await prisma.liveTestEvent.upsert({
        where: { roomKey: "room-a" },
        create: {
          roomKey: "room-a",
          eventId: `test-expired-${i}`,
          kind: "follow",
          displayName: "Coop",
          at: new Date(expiredAt),
        },
        update: {
          eventId: `test-expired-${i}`,
          kind: "follow",
          displayName: "Coop",
          at: new Date(expiredAt),
        },
      })
      await prisma.$disconnect()

      await Promise.all([
        workers[0].send({ op: "getTest", key: "room-a" }),
        workers[1].send({
          op: "setTest",
          key: "room-a",
          id: `test-after-expiry-${i}`,
          kind: "sub",
          at: Date.now(),
        }),
        workers[2].send({ op: "getTest", key: "room-a" }),
      ])
      const after = await readTest(url, "room-a")
      if (after?.eventId !== `test-after-expiry-${i}`) {
        fail(
          `${label}: GET expiry test a perdu le nouvel event (${after?.eventId}, iter ${i})`,
        )
      }
    }
  })

  console.log(`${label}: OK (${iterations} itérations concurrentes)`)
}

async function main() {
  run("npx", ["prisma", "generate", "--schema", "prisma/schema.prisma"])

  const adminUrl = prismaUrl("postgres")
  const freshName = "coopstream_recipe_fresh"
  const existingName = "coopstream_recipe_existing"

  await resetDatabase(adminUrl, freshName)
  await resetDatabase(adminUrl, existingName)

  await migrateFresh(prismaUrl(freshName))
  await assertLiveTables(prismaUrl(freshName), "fresh")
  await migrateExistingThenLive(prismaUrl(existingName))
  await assertLiveTables(prismaUrl(existingName), "existing+live")

  await runSuite("fresh", prismaUrl(freshName))
  await runSuite("existing+live", prismaUrl(existingName))
  console.log("\nRecette PostgreSQL live : OK")
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
