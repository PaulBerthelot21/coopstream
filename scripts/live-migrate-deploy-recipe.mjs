#!/usr/bin/env node
/**
 * Recette : vrai `prisma migrate deploy` sur une base jetable.
 * Représente le schéma d’avant le lot live, avec une table `_prisma_migrations`
 * légitime. N’utilise jamais la production. Ne DROP aucune table Live*.
 *
 *   export DATABASE_URL="postgresql://coopstream:coopstream@127.0.0.1:5432/coopstream_recipe"
 *   npm run test:live-migrate-deploy
 */
import { spawnSync } from "node:child_process"
import { readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "@prisma/client"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const liveMigration = "20261223120000_add_live_state_tables"
const v2Migration = "20261223180000_add_regie_live_v2"
const hardenMigration = "20261223200000_regie_live_harden"
const defaultUrl =
  "postgresql://coopstream:coopstream@127.0.0.1:5432/coopstream_recipe"
const databaseUrl = process.env.DATABASE_URL || defaultUrl
const recipeDb = "coopstream_migrate_deploy_recipe"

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

function prismaEnv(url) {
  return {
    ...process.env,
    DATABASE_URL: url,
    DIRECT_URL: url,
    DATABASE_URL_UNPOOLED: url,
    POSTGRES_URL_NON_POOLING: url,
  }
}

function runPrisma(args, url) {
  const command =
    args[0] === "migrate" && args[1] === "deploy"
      ? ["node", "scripts/prisma-migrate-deploy.mjs"]
      : ["npx", "prisma", ...args, "--schema", "prisma/schema.prisma"]
  const result =
    process.platform === "win32"
      ? spawnSync("cmd.exe", ["/c", ...command], {
          cwd: root,
          encoding: "utf8",
          env: prismaEnv(url),
        })
      : spawnSync(command[0], command.slice(1), {
          cwd: root,
          encoding: "utf8",
          env: prismaEnv(url),
        })
  const output = `${result.stdout ?? ""}${result.stderr ?? ""}`
  process.stdout.write(output)
  if (result.status !== 0) fail(`prisma ${args.join(" ")} a échoué`)
  return output
}

function client(url) {
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString: url }),
  })
}

function migrationDirs() {
  return readdirSync(path.join(root, "prisma", "migrations"), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
}

function sqlStatements(sql) {
  return sql
    .split(";")
    .map((part) =>
      part
        .split("\n")
        .filter((line) => !line.trim().startsWith("--"))
        .join("\n")
        .trim(),
    )
    .filter(Boolean)
}

async function execSqlFile(url, filePath) {
  const prisma = client(url)
  for (const statement of sqlStatements(readFileSync(filePath, "utf8"))) {
    await prisma.$executeRawUnsafe(statement)
  }
  await prisma.$disconnect()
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
  await prisma.$disconnect()
}

async function migrationRows(url) {
  const prisma = client(url)
  const rows = await prisma.$queryRaw`
    SELECT migration_name, checksum, finished_at, rolled_back_at
    FROM "_prisma_migrations"
    ORDER BY started_at, migration_name
  `
  await prisma.$disconnect()
  return rows
}

async function liveTableNames(url) {
  const prisma = client(url)
  const rows = await prisma.$queryRaw`
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public' AND tablename LIKE 'Live%'
    ORDER BY tablename
  `
  await prisma.$disconnect()
  return rows.map((row) => row.tablename)
}

async function seedExistingData(url) {
  const prisma = client(url)
  await prisma.$executeRaw`
    INSERT INTO "user" ("id", "name", "email", "emailVerified", "createdAt", "updatedAt")
    VALUES ('user-keep', 'Keep', 'keep@example.com', true, NOW(), NOW())
  `
  await prisma.$executeRaw`
    INSERT INTO "CoopStreamRoom" ("id", "key", "userId", "promoEnabled", "promoMessage", "createdAt", "updatedAt")
    VALUES ('room-keep', 'keep-room', 'user-keep', true, 'hello-keep', NOW(), NOW())
  `
  await prisma.$executeRaw`
    INSERT INTO "CoopStreamChallenge" ("id", "roomId", "externalId", "title", "clientUpdatedAt", "createdAt", "updatedAt")
    VALUES ('chal-keep', 'room-keep', 'ext-1', 'Keep challenge', NOW(), NOW(), NOW())
  `
  await prisma.$executeRaw`
    INSERT INTO "WheelTextChallenge" ("id", "roomId", "text", "status", "createdAt", "updatedAt")
    VALUES ('wheel-keep', 'room-keep', 'Gage keep', 'IDLE', NOW(), NOW())
  `
  await prisma.$disconnect()
}

async function readExistingData(url) {
  const prisma = client(url)
  const users = await prisma.$queryRaw`SELECT id, email FROM "user" WHERE id = 'user-keep'`
  const rooms = await prisma.$queryRaw`
    SELECT key, "userId", "promoMessage" FROM "CoopStreamRoom" WHERE id = 'room-keep'
  `
  const challenges = await prisma.$queryRaw`
    SELECT title FROM "CoopStreamChallenge" WHERE id = 'chal-keep'
  `
  const wheels = await prisma.$queryRaw`
    SELECT text, status FROM "WheelTextChallenge" WHERE id = 'wheel-keep'
  `
  await prisma.$disconnect()
  return { users, rooms, challenges, wheels }
}

function assertKept(snapshot, label) {
  if (snapshot.users[0]?.email !== "keep@example.com") {
    fail(`${label}: utilisateur existant perdu`)
  }
  if (
    snapshot.rooms[0]?.key !== "keep-room" ||
    snapshot.rooms[0]?.userId !== "user-keep" ||
    snapshot.rooms[0]?.promoMessage !== "hello-keep"
  ) {
    fail(`${label}: room existante perdue ou altérée`)
  }
  if (snapshot.challenges[0]?.title !== "Keep challenge") {
    fail(`${label}: challenge existant perdu`)
  }
  if (snapshot.wheels[0]?.text !== "Gage keep") {
    fail(`${label}: gage existant perdu`)
  }
}

async function main() {
  runPrisma(["generate"], prismaUrl("postgres"))

  const adminUrl = prismaUrl("postgres")
  const url = prismaUrl(recipeDb)
  await resetDatabase(adminUrl, recipeDb)

  const dirs = migrationDirs()
  const liveIndex = dirs.indexOf(liveMigration)
  const v2Index = dirs.indexOf(v2Migration)
  const hardenIndex = dirs.indexOf(hardenMigration)
  if (liveIndex <= 0) fail(`frontière live introuvable: ${liveMigration}`)
  if (v2Index < 0) fail(`migration V2 absente du dépôt: ${v2Migration}`)
  if (hardenIndex < 0) fail(`migration harden absente du dépôt: ${hardenMigration}`)
  const preLive = dirs.slice(0, liveIndex)
  const pending = dirs.slice(liveIndex)
  if (preLive.length === 0) fail("aucune migration pré-live trouvée")
  if (pending.length === 0) fail("aucune migration à appliquer après le schéma pré-live")

  console.log("Prepare: tables Better Auth + SQL pré-live inchangé")
  await bootstrapAuthTables(url)
  for (const name of preLive) {
    await execSqlFile(url, path.join(root, "prisma", "migrations", name, "migration.sql"))
  }

  console.log("Prepare: baseline _prisma_migrations via prisma migrate resolve --applied")
  for (const name of preLive) {
    runPrisma(["migrate", "resolve", "--applied", name], url)
  }

  const before = await migrationRows(url)
  if (before.length !== preLive.length) {
    fail(`historique pré-live inattendu: ${before.length} lignes`)
  }
  if (before.some((row) => pending.includes(row.migration_name))) {
    fail("une migration live/régie/V2 ne doit pas encore figurer dans _prisma_migrations")
  }
  if (before.some((row) => !row.finished_at || row.rolled_back_at)) {
    fail("historique pré-live incomplet")
  }
  if ((await liveTableNames(url)).length > 0) {
    fail("des tables Live* existent avant migrate deploy")
  }

  await seedExistingData(url)
  const seeded = await readExistingData(url)
  assertKept(seeded, "après seed")

  console.log("\n== premier prisma migrate deploy ==")
  const first = runPrisma(["migrate", "deploy"], url)
  if (!first.includes("successfully applied")) {
    fail("le premier migrate deploy n'a pas appliqué les migrations en attente")
  }
  for (const name of pending) {
    if (!first.includes(name)) {
      fail(`le premier migrate deploy n'a pas appliqué ${name}`)
    }
  }

  const afterFirst = await migrationRows(url)
  const liveRow = afterFirst.find((row) => row.migration_name === liveMigration)
  const v2Row = afterFirst.find((row) => row.migration_name === v2Migration)
  const hardenRow = afterFirst.find((row) => row.migration_name === hardenMigration)
  if (!liveRow?.finished_at || liveRow.rolled_back_at) {
    fail("la migration live n'est pas enregistrée comme appliquée")
  }
  if (!v2Row?.finished_at || v2Row.rolled_back_at) {
    fail("la migration V2 n'est pas enregistrée comme appliquée")
  }
  if (!hardenRow?.finished_at || hardenRow.rolled_back_at) {
    fail("la migration harden n'est pas enregistrée comme appliquée")
  }
  const liveTables = await liveTableNames(url)
  const expectedLive = [
    "LiveClip",
    "LiveGsiSnapshot",
    "LiveHypeState",
    "LiveJournalEvent",
    "LiveOverlayHeartbeat",
    "LiveRegieEvent",
    "LiveRegieRuntime",
    "LiveRegiePreview",
    "LiveRegieTemplate",
    "LiveStreamSession",
    "LiveTestEvent",
    "LiveTwitchMessage",
    "LiveWheelHeartbeat",
    "LiveWheelSpin",
  ]
  for (const table of expectedLive) {
    if (!liveTables.includes(table)) fail(`table manquante après deploy: ${table}`)
  }
  assertKept(await readExistingData(url), "après premier deploy")

  const checksumsAfterFirst = Object.fromEntries(
    afterFirst.map((row) => [row.migration_name, row.checksum]),
  )

  console.log("\n== second prisma migrate deploy ==")
  const second = runPrisma(["migrate", "deploy"], url)
  if (!second.includes("No pending migrations to apply")) {
    fail("le second migrate deploy n'est pas idempotent")
  }

  const afterSecond = await migrationRows(url)
  if (afterSecond.length !== afterFirst.length) {
    fail("le second deploy a modifié le nombre de migrations")
  }
  for (const row of afterSecond) {
    if (checksumsAfterFirst[row.migration_name] !== row.checksum) {
      fail(`checksum modifié au second deploy: ${row.migration_name}`)
    }
  }
  if ((await liveTableNames(url)).join(",") !== liveTables.join(",")) {
    fail("les tables Live* ont changé au second deploy")
  }
  assertKept(await readExistingData(url), "après second deploy")

  console.log("\n== conversion des anciens événements fired ==")
  const firedDb = "coopstream_migrate_fired_recipe"
  await resetDatabase(adminUrl, firedDb)
  const firedUrl = prismaUrl(firedDb)
  await bootstrapAuthTables(firedUrl)
  const throughV2 = dirs.slice(0, hardenIndex)
  const pendingAfterV2 = dirs.slice(hardenIndex)
  if (throughV2.length === 0) fail("aucune migration avant harden")
  for (const name of throughV2) {
    await execSqlFile(firedUrl, path.join(root, "prisma", "migrations", name, "migration.sql"))
  }
  for (const name of throughV2) {
    runPrisma(["migrate", "resolve", "--applied", name], firedUrl)
  }
  const firedPrisma = client(firedUrl)
  await firedPrisma.$executeRaw`
    INSERT INTO "user" ("id", "name", "email", "emailVerified", "createdAt", "updatedAt")
    VALUES ('user-fired', 'Fired', 'fired@example.com', true, NOW(), NOW())
  `
  await firedPrisma.$executeRaw`
    INSERT INTO "CoopStreamRoom" ("id", "key", "userId", "createdAt", "updatedAt")
    VALUES ('room-fired', 'fired-room', 'user-fired', NOW(), NOW())
  `
  await firedPrisma.$executeRaw`
    INSERT INTO "LiveStreamSession" (
      "id", "roomKey", "source", "startedAt", "status", "createdAt", "updatedAt"
    ) VALUES (
      'sess-live', 'fired-room', 'twitch', NOW() - INTERVAL '10 minutes', 'live', NOW(), NOW()
    )
  `
  await firedPrisma.$executeRaw`
    INSERT INTO "LiveStreamSession" (
      "id", "roomKey", "source", "startedAt", "endedAt", "status", "createdAt", "updatedAt"
    ) VALUES (
      'sess-old', 'fired-room', 'twitch', NOW() - INTERVAL '2 hours', NOW() - INTERVAL '1 hour',
      'offline', NOW(), NOW()
    )
  `
  await firedPrisma.$executeRaw`
    INSERT INTO "LiveRegieEvent" (
      "id", "roomKey", "sessionId", "templateId", "offsetMs", "toastType", "title", "message",
      "durationMs", "status", "dueAt", "firedAt", "createdAt", "updatedAt"
    ) VALUES
      ('evt-play', 'fired-room', 'sess-live', 'play', 0, 'info', 'Play', '', 8000, 'fired', NOW(), NOW(), NOW(), NOW()),
      ('evt-queue', 'fired-room', 'sess-live', 'queue', 0, 'info', 'Queue', '', 8000, 'fired', NOW(), NOW() + INTERVAL '1 second', NOW(), NOW()),
      ('evt-stale-live', 'fired-room', 'sess-live', 'old', 0, 'info', 'Old', '', 2000, 'fired', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '1 hour', NOW(), NOW()),
      ('evt-ended', 'fired-room', 'sess-old', 'ended', 0, 'info', 'Ended', '', 4000, 'fired', NOW() - INTERVAL '90 minutes', NOW() - INTERVAL '90 minutes', NOW(), NOW())
  `
  await firedPrisma.$disconnect()

  const firedDeploy = runPrisma(["migrate", "deploy"], firedUrl)
  if (!firedDeploy.includes("successfully applied")) {
    fail("la conversion fired n'a pas appliqué les migrations en attente")
  }
  for (const name of pendingAfterV2) {
    if (!firedDeploy.includes(name)) {
      fail(`la conversion fired n'a pas appliqué ${name}`)
    }
  }
  const check = client(firedUrl)
  const converted = await check.$queryRaw`
    SELECT id, status, "queuedAt", "playingAt", "displayedAt", title
    FROM "LiveRegieEvent"
    WHERE "roomKey" = 'fired-room'
    ORDER BY id
  `
  const users = await check.$queryRaw`SELECT email FROM "user" WHERE id = 'user-fired'`
  await check.$disconnect()
  const byId = Object.fromEntries(converted.map((row) => [row.id, row]))
  if (byId["evt-play"]?.status !== "playing") fail("fired récent non converti en playing")
  if (byId["evt-queue"]?.status !== "queued") fail("fired suivant non converti en queued")
  if (byId["evt-stale-live"]?.status !== "stale") fail("fired trop vieux non passé en stale")
  if (byId["evt-ended"]?.status !== "stale") fail("fired d'une session close non passé en stale")
  if (byId["evt-play"]?.displayedAt) fail("la migration ne doit pas marquer un toast affiché")
  if (users[0]?.email !== "fired@example.com") fail("données existantes perdues pendant la conversion")
  if (converted.length !== 4) fail("des événements fired ont été perdus")

  const firedSecond = runPrisma(["migrate", "deploy"], firedUrl)
  if (!firedSecond.includes("No pending migrations to apply")) {
    fail("le second deploy après conversion fired n'est pas idempotent")
  }

  console.log("\nRecette migrate deploy : OK")
  console.log("Les tables Live* et les données existantes sont laissées en place (aucun DROP automatique).")
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
