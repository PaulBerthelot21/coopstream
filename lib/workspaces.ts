export const workspaces = [
  { href: "/admin", label: "Live", links: [
    { href: "/admin", label: "Accueil" },
    { href: "/admin/regie", label: "Messages" },
    { href: "/admin/animations", label: "Animations" },
    { href: "/admin/controles", label: "Contrôles" },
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
    { href: "/overlay/scenes", label: "Scènes" },
    { href: "/overlay/widgets", label: "Widgets" },
    { href: "/overlay/alerts", label: "Alertes et messages" },
    { href: "/overlay/games", label: "Jeux et interactions" },
    { href: "/overlay/visuals", label: "Éléments visuels" },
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
  if (path === "/remote" || path.startsWith("/remote/") || path === "/overlay-test" || path.startsWith("/overlay-test/")) {
    return workspaces[0]
  }
  if (path === "/overlay" || path.startsWith("/overlay/") || path === "/stinger" || path.startsWith("/stinger/")) {
    return workspaces[2]
  }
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
  if (href === "/admin/controles") {
    return (
      pathname === "/admin/controles" ||
      pathname.startsWith("/admin/controles/") ||
      pathname === "/remote" ||
      pathname.startsWith("/remote/") ||
      pathname === "/overlay-test" ||
      pathname.startsWith("/overlay-test/")
    )
  }
  return pathname === href
}
