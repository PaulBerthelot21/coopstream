import { prisma } from "@/lib/prisma"
import {
  hasPrismaLiveDelegates,
  isLiveSchemaMissingError,
  isMissingLiveSchema,
  LiveSchemaMissingError,
} from "@/lib/live/errors"

/**
 * Persistance Prisma partagée.
 * Les tests unitaires sans modèles live restent en mémoire.
 * En runtime réel, une migration absente lève LiveSchemaMissingError :
 * on ne prétend pas que le live est fiable via un repli mémoire serverless.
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
    if (isMissingLiveSchema(error) || isLiveSchemaMissingError(error)) {
      throw new LiveSchemaMissingError()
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
