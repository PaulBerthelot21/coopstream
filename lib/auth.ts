import { betterAuth } from "better-auth"
import { prismaAdapter } from "better-auth/adapters/prisma"
import { nextCookies } from "better-auth/next-js"

import { prisma } from "./prisma"

const AUTH_URL_FALLBACK = "http://localhost:3000"
const AUTH_SECRET_FALLBACK = "dev-only-fallback-secret-change-me-32chars-min"

/**
 * Next build évalue certains modules API pendant la phase de compilation.
 * On autorise donc un fallback en build/dev, mais on reste strict en runtime prod.
 */
function resolveAuthEnv() {
  const baseURL = process.env.BETTER_AUTH_URL?.trim()
  const secret = process.env.BETTER_AUTH_SECRET?.trim()
  const isProductionBuild = process.env.NEXT_PHASE === "phase-production-build"
  const isStrictRuntime =
    process.env.NODE_ENV === "production" && !isProductionBuild

  if (isStrictRuntime) {
    const missing: string[] = []
    if (!baseURL) missing.push("BETTER_AUTH_URL")
    if (!secret) missing.push("BETTER_AUTH_SECRET")
    if (missing.length > 0) {
      throw new Error(`Missing required auth env var(s): ${missing.join(", ")}`)
    }
  }

  return {
    baseURL: baseURL || AUTH_URL_FALLBACK,
    secret: secret || AUTH_SECRET_FALLBACK,
  }
}

const { baseURL, secret } = resolveAuthEnv()

export const auth = betterAuth({
  baseURL,
  secret,
  basePath: "/api/auth",
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  plugins: [nextCookies()],
  socialProviders: {
    twitch: {
      clientId: process.env.TWITCH_CLIENT_ID as string,
      clientSecret: process.env.TWITCH_CLIENT_SECRET as string,
    },
  },
})