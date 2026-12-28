"use client"

/**
 * Le mode Hype est retiré de l’interface. Les sources OBS existantes
 * continuent d’importer ce hook : il reste toujours inactif.
 */
export function useHypeMode(scopeKey?: string) {
  void scopeKey
  return false
}
