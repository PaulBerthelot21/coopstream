import { describe, expect, it } from "vitest"

import {
  isPooledDatabaseUrl,
  resolvePrismaCliDatabaseUrl,
  toDirectDatabaseUrl,
} from "../../scripts/prisma-database-url.mjs"

const pooled =
  "postgresql://user:pass@ep-example-pooler.eu-west-2.aws.neon.tech/neondb?sslmode=require"
const direct =
  "postgresql://user:pass@ep-example.eu-west-2.aws.neon.tech/neondb?sslmode=require"

describe("prisma migrate database url", () => {
  it("détecte une URL Neon poolée", () => {
    expect(isPooledDatabaseUrl(pooled)).toBe(true)
    expect(isPooledDatabaseUrl(direct)).toBe(false)
    expect(
      isPooledDatabaseUrl("postgresql://u:p@localhost:5432/db?pgbouncer=true"),
    ).toBe(true)
  })

  it("dérive l’hôte direct depuis l’URL poolée", () => {
    expect(toDirectDatabaseUrl(pooled)).toBe(direct)
  })

  it("préfère DATABASE_URL_UNPOOLED à DATABASE_URL", () => {
    expect(
      resolvePrismaCliDatabaseUrl({
        NODE_ENV: "test",
        DATABASE_URL: pooled,
        DATABASE_URL_UNPOOLED: direct,
      }),
    ).toBe(direct)
  })

  it("dérive la connexion directe si seule l’URL poolée est fournie", () => {
    expect(
      resolvePrismaCliDatabaseUrl({ NODE_ENV: "test", DATABASE_URL: pooled }),
    ).toBe(direct)
  })

  it("laisse une URL locale inchangée", () => {
    const local = "postgresql://coopstream:coopstream@127.0.0.1:5432/coopstream_recipe"
    expect(
      resolvePrismaCliDatabaseUrl({ NODE_ENV: "test", DATABASE_URL: local }),
    ).toBe(local)
  })
})
