import { prisma } from "@/lib/prisma"
import { hasPrismaLiveDelegates, isMissingLiveSchema } from "@/lib/live/errors"

/**
 * Persistance Prisma partagée. Repli mémoire uniquement si le client de test
 * n’expose pas les modèles live, ou si la migration n’est pas encore appliquée.
 */
export async function withLiveStore<T>(
  prismaOp: () => Promise<T>,
  memoryOp: () => T | Promise<T>,
): Promise<T> {
  if (!hasPrismaLiveDelegates(prisma)) {
    return memoryOp()
  }
  try {
    return await prismaOp()
  } catch (error) {
    if (isMissingLiveSchema(error)) {
      return memoryOp()
    }
    throw error
  }
}

export function toMs(value: Date | number): number {
  return value instanceof Date ? value.getTime() : value
}

export function fromMs(value: number): Date {
  return new Date(value)
}
