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

function runPrisma(args, url) {
  const result = spawnSync("npx", ["prisma", ...args, "--schema", "prisma/schema.prisma"], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, DATABASE_URL: url },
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

  const pending = [liveMigration, "20261223140000_add_regie_live_tables", v2Migration]
  const preLive = migrationDirs().filter((name) => !pending.includes(name))
  if (preLive.length === 0) fail("aucune migration pré-live trouvée")
  if (!migrationDirs().includes(liveMigration)) {
    fail(`migration live absente du dépôt: ${liveMigration}`)
  }
  if (!migrationDirs().includes(v2Migration)) {
    fail(`migration V2 absente du dépôt: ${v2Migration}`)
  }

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
  if (!first.includes(v2Migration) || !first.includes("successfully applied")) {
    fail("le premier migrate deploy n'a pas appliqué les migrations live/régie/V2")
  }

  const afterFirst = await migrationRows(url)
  const liveRow = afterFirst.find((row) => row.migration_name === liveMigration)
  const v2Row = afterFirst.find((row) => row.migration_name === v2Migration)
  if (!liveRow?.finished_at || liveRow.rolled_back_at) {
    fail("la migration live n'est pas enregistrée comme appliquée")
  }
  if (!v2Row?.finished_at || v2Row.rolled_back_at) {
    fail("la migration V2 n'est pas enregistrée comme appliquée")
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

  console.log("\nRecette migrate deploy : OK")
  console.log("Les tables Live* et les données existantes sont laissées en place (aucun DROP automatique).")
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
