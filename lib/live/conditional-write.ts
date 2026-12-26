import { isUniqueConstraint } from "@/lib/live/errors"

/**
 * Écriture conditionnelle atomique :
 * 1. UPDATE ... WHERE prédicat (at plus ancien, id différent)
 * 2. sinon INSERT
 * 3. si la course d'INSERT est perdue, rejouer l'UPDATE
 *
 * Un événement plus ancien ou un doublon d'id ne peut pas écraser un état plus récent.
 */
export async function writeIfNewer(options: {
  update: () => Promise<number>
  create: () => Promise<void>
}): Promise<void> {
  if ((await options.update()) > 0) return
  try {
    await options.create()
  } catch (error) {
    if (!isUniqueConstraint(error)) throw error
    await options.update()
  }
}
