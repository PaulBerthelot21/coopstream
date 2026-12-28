export const ACCOUNT_SECTIONS = [
  { id: "profil", label: "Profil" },
  { id: "preferences", label: "Préférences" },
  { id: "technique", label: "Paramètres techniques" },
  { id: "deconnexion", label: "Déconnexion" },
] as const

export type AccountSectionId = (typeof ACCOUNT_SECTIONS)[number]["id"]

export const ACCOUNT_PATH = "/espace"

export const HISTORICAL_ACCOUNT_PATHS = {
  "/profile": "profil",
  "/settings": "preferences",
} as const satisfies Record<string, AccountSectionId>

export function isAccountSectionId(value: string | null | undefined): value is AccountSectionId {
  return ACCOUNT_SECTIONS.some((section) => section.id === value)
}

export function accountHref(section: AccountSectionId = "profil") {
  return `${ACCOUNT_PATH}#${section}`
}

export function historicalAccountHref(path: string) {
  const section = HISTORICAL_ACCOUNT_PATHS[path as keyof typeof HISTORICAL_ACCOUNT_PATHS]
  return section ? accountHref(section) : null
}

export function resolveAccountSection(hash: string, search: string): AccountSectionId {
  const fromHash = hash.replace(/^#/, "")
  if (isAccountSectionId(fromHash)) return fromHash

  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search)
  const fromQuery = params.get("section")
  if (isAccountSectionId(fromQuery)) return fromQuery

  if (fromQuery === "parametres" || fromQuery === "settings") return "preferences"
  if (fromQuery === "profile") return "profil"
  return "profil"
}
