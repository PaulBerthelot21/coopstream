/**
 * URLs Prisma : l’app runtime reste sur DATABASE_URL (pooler Neon).
 * Le CLI / Migrate doit utiliser une connexion directe, compatible avec
 * pg_advisory_lock.
 */

const DIRECT_ENV_KEYS = [
  "DIRECT_URL",
  "DATABASE_URL_UNPOOLED",
  "POSTGRES_URL_NON_POOLING",
]

export function isPooledDatabaseUrl(urlString) {
  if (!urlString || typeof urlString !== "string") return false
  try {
    const url = new URL(urlString)
    if (url.hostname.includes("-pooler.")) return true
    if (url.searchParams.get("pgbouncer") === "true") return true
    return false
  } catch {
    return /(?:-pooler\.|[?&]pgbouncer=true)/i.test(urlString)
  }
}

export function toDirectDatabaseUrl(urlString) {
  const url = new URL(urlString)
  url.hostname = url.hostname.replace(/-pooler\./, ".")
  url.searchParams.delete("pgbouncer")
  return url.toString()
}

/**
 * @param {Record<string, string | undefined>} [env]
 * @returns {string | undefined}
 */
export function resolvePrismaCliDatabaseUrl(env = process.env) {
  for (const key of DIRECT_ENV_KEYS) {
    const candidate = env[key]
    if (!candidate) continue
    if (!isPooledDatabaseUrl(candidate)) return candidate
  }

  const fallback =
    env.DATABASE_URL || env.POSTGRES_PRISMA_URL || env.POSTGRES_URL || ""
  if (!fallback) return undefined
  return isPooledDatabaseUrl(fallback) ? toDirectDatabaseUrl(fallback) : fallback
}

export function describeDatabaseHost(urlString) {
  try {
    const host = new URL(urlString).hostname
    return host.includes("-pooler.") ? "poolée" : "directe"
  } catch {
    return "inconnue"
  }
}
