type SessionUser = {
  id?: unknown
  sub?: unknown
  email?: unknown
  name?: unknown
  image?: unknown
}

function readOptionalString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined
  const normalized = value.trim()
  return normalized.length > 0 ? normalized : undefined
}

function readSessionUser(session: unknown): SessionUser | null {
  if (!session || typeof session !== "object") return null
  const maybeUser = (session as { user?: unknown }).user
  if (!maybeUser || typeof maybeUser !== "object") return null
  return maybeUser as SessionUser
}

export type AuthSessionUser = {
  id?: string
  sub?: string
  email?: string
  name?: string
  image?: string
}

export type AuthSession = {
  user?: AuthSessionUser
} | null

export function extractAuthSession(session: unknown): AuthSession {
  const user = readSessionUser(session)
  if (!user) return null

  return {
    user: {
      id: readOptionalString(user.id),
      sub: readOptionalString(user.sub),
      email: readOptionalString(user.email),
      name: readOptionalString(user.name),
      image: readOptionalString(user.image),
    },
  }
}

export function extractSessionUserId(session: unknown): string | undefined {
  const authSession = extractAuthSession(session)
  const user = authSession?.user
  return user?.id ?? user?.sub
}

export function extractSessionUserEmail(session: unknown): string | undefined {
  return extractAuthSession(session)?.user?.email
}
