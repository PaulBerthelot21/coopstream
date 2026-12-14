"use client"

import { authClient } from "@/lib/auth.client"
import { extractAuthSession, type AuthSession } from "@/lib/auth-session"

/**
 * Session Better Auth côté client.
 *
 * Important: utiliser `better-auth/react` (hook `useSession`), pas le client
 * vanilla + `typeof client === "object"`. Le client Better Auth est un Proxy
 * autour d'une function (`typeof === "function"`), ce qui cassait la lecture
 * de session après le lot 1 (PR #1) et laissait l'UI sur « connecte-toi »
 * même après un login Twitch réussi.
 */
export function useAuthSession(): AuthSession {
  const { data } = authClient.useSession()
  return extractAuthSession(data ?? null)
}
