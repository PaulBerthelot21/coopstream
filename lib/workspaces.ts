export const workspaces = [
  { href: "/admin", label: "Live", links: [
    { href: "/admin", label: "Vue d’ensemble" },
    { href: "/admin/regie", label: "Régie live" },
    { href: "/admin/follower-goal", label: "Objectifs" },
    { href: "/admin/wheel", label: "Roue" },
    { href: "/admin/challenges", label: "Défis" },
    { href: "/admin/streamdeck", label: "Streamdeck" },
    { href: "/admin/social", label: "Infos à l’écran" },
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
    { href: "/overlay-test", label: "Tester les alertes" },
    { href: "/remote", label: "Télécommande potes" },
    { href: "/stinger", label: "Transitions" },
  ] },
] as const

export function workspaceForPath(path: string) {
  if (path === "/admin/thumbnails") return workspaces[1]
  return workspaces.find(space => space.links.some(link => path === link.href || path.startsWith(`${link.href}/`)))
}
