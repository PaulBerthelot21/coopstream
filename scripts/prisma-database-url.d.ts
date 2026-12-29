export function isPooledDatabaseUrl(urlString: string | undefined | null): boolean
export function toDirectDatabaseUrl(urlString: string): string
export function resolvePrismaCliDatabaseUrl(
  env?: Record<string, string | undefined>,
): string | undefined
export function describeDatabaseHost(urlString: string): string
