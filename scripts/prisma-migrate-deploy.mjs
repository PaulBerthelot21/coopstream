#!/usr/bin/env node
/**
 * `prisma migrate deploy` via la connexion Neon directe.
 * Conserve le verrou PostgreSQL (pg_advisory_lock) et réessaie P1002
 * pour sérialiser les déploiements concurrents sans le désactiver.
 */
import { spawnSync } from "node:child_process"
import {
  describeDatabaseHost,
  isPooledDatabaseUrl,
  resolvePrismaCliDatabaseUrl,
} from "./prisma-database-url.mjs"

const MAX_ATTEMPTS = 8
const RETRY_DELAY_MS = 3000

function fail(message) {
  console.error(message)
  process.exit(1)
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function isAdvisoryLockTimeout(output) {
  return (
    output.includes("P1002") &&
    (output.includes("pg_advisory_lock") || output.includes("advisory lock"))
  )
}

function runMigrateDeploy(cliUrl) {
  const env = {
    ...process.env,
    // Le CLI lit prisma.config.ts ; on force aussi DATABASE_URL côté process
    // enfant pour qu’aucun fallback poolé ne soit utilisé pendant migrate.
    DATABASE_URL: cliUrl,
    DIRECT_URL: cliUrl,
    DATABASE_URL_UNPOOLED: cliUrl,
    POSTGRES_URL_NON_POOLING: cliUrl,
  }
  delete env.PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK

  const result =
    process.platform === "win32"
      ? spawnSync(
          "cmd.exe",
          ["/c", "npx prisma migrate deploy --schema prisma/schema.prisma"],
          { encoding: "utf8", env },
        )
      : spawnSync(
          "npx",
          ["prisma", "migrate", "deploy", "--schema", "prisma/schema.prisma"],
          { encoding: "utf8", env },
        )

  const output = `${result.stdout ?? ""}${result.stderr ?? ""}`
  process.stdout.write(output)
  return { status: result.status ?? 1, output, error: result.error }
}

async function main() {
  if (process.env.PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK) {
    fail(
      "PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK est défini : le verrou PostgreSQL des migrations doit rester actif.",
    )
  }

  const cliUrl = resolvePrismaCliDatabaseUrl(process.env)
  if (!cliUrl) {
    fail(
      "Aucune URL de migration : définir DATABASE_URL_UNPOOLED, DIRECT_URL ou DATABASE_URL.",
    )
  }
  if (isPooledDatabaseUrl(cliUrl)) {
    fail(
      "Prisma Migrate refuse une connexion poolée. Utiliser DATABASE_URL_UNPOOLED (hôte Neon sans -pooler).",
    )
  }

  console.log(
    `Prisma Migrate : connexion ${describeDatabaseHost(cliUrl)} (distincte du pool applicatif).`,
  )

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const result = runMigrateDeploy(cliUrl)
    if (result.error) {
      fail(`prisma migrate deploy n'a pas pu démarrer: ${result.error.message}`)
    }
    if (result.status === 0) return

    if (isAdvisoryLockTimeout(result.output) && attempt < MAX_ATTEMPTS) {
      console.error(
        `Verrou Prisma encore détenu (tentative ${attempt}/${MAX_ATTEMPTS}). Nouvelle tentative dans ${RETRY_DELAY_MS / 1000}s, sans désactiver pg_advisory_lock.`,
      )
      await sleep(RETRY_DELAY_MS)
      continue
    }

    process.exit(result.status)
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
