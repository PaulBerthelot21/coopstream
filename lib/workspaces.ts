export const workspaces = [
  { href: "/admin", label: "Live", links: [
    { href: "/admin", label: "Accueil" },
    { href: "/admin/regie", label: "Programmation" },
    { href: "/admin/animations", label: "Animations" },
  ] },
  { href: "/studio", label: "Studio", links: [
    { href: "/studio", label: "Vue d’ensemble" },
    { href: "/studio/music", label: "Musique" },
    { href: "/studio/thumbnails", label: "Miniatures YouTube" },
    { href: "/studio/planning", label: "Planning" },
    { href: "/studio/banners", label: "Bannières" },
    { href: "/studio/avatar", label: "Photo de profil" },
  ] },
  { href: "/overlay", label: "Overlays", links: [
    { href: "/overlay", label: "Bibliothèque OBS" },
    { href: "/overlay/social", label: "Infos à l’écran" },
    { href: "/overlay/promo", label: "Promo" },
    { href: "/overlay-test", label: "Tester les alertes" },
    { href: "/remote", label: "Télécommande potes" },
    { href: "/stinger", label: "Transitions" },
  ] },
] as const

const LIVE_ANIMATION_PATHS = [
  "/admin/animations",
  "/admin/follower-goal",
  "/admin/challenges",
  "/admin/wheel",
  "/admin/streamdeck",
] as const

export function workspaceForPath(path: string) {
  if (path === "/admin/thumbnails") return workspaces[1]
  if (path === "/admin" || path.startsWith("/admin/")) return workspaces[0]
  return workspaces.find(space => space.links.some(link => path === link.href || path.startsWith(`${link.href}/`)))
}

export function isWorkspaceLinkActive(pathname: string, href: string) {
  if (href === "/admin") {
    return pathname === "/admin"
  }
  if (href === "/admin/regie") {
    return pathname === "/admin/regie" || pathname.startsWith("/admin/regie/")
  }
  if (href === "/admin/animations") {
    return LIVE_ANIMATION_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`))
  }
  return pathname === href
}
