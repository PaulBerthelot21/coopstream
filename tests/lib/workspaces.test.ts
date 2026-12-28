import { describe, expect, it } from "vitest"

import { isWorkspaceLinkActive, workspaceForPath, workspaces } from "@/lib/workspaces"

describe("workspaceForPath", () => {
  it("marque l’espace métier actif", () => {
    expect(workspaceForPath("/admin")?.label).toBe("Live")
    expect(workspaceForPath("/admin/regie")?.label).toBe("Live")
    expect(workspaceForPath("/admin/follower-goal")?.label).toBe("Live")
    expect(workspaceForPath("/admin/wheel")?.label).toBe("Live")
    expect(workspaceForPath("/admin/social")?.label).toBe("Live")
    expect(workspaceForPath("/admin/challenges")?.label).toBe("Live")
    expect(workspaceForPath("/admin/animations")?.label).toBe("Live")
    expect(workspaceForPath("/admin/animations/defis")?.label).toBe("Live")
    expect(workspaceForPath("/admin/animations/reseaux")?.label).toBe("Live")
    expect(workspaceForPath("/admin/controles")?.label).toBe("Live")
    expect(workspaceForPath("/admin/streamdeck")?.label).toBe("Live")
    expect(workspaceForPath("/remote")?.label).toBe("Live")
    expect(workspaceForPath("/overlay-test")?.label).toBe("Live")
    expect(workspaceForPath("/studio/planning")?.label).toBe("Studio")
    expect(workspaceForPath("/overlay")?.label).toBe("Overlays")
    expect(workspaceForPath("/overlay/social")?.label).toBe("Overlays")
    expect(workspaceForPath("/overlay/promo")?.label).toBe("Overlays")
    expect(workspaceForPath("/overlay/scenes")?.label).toBe("Overlays")
    expect(workspaceForPath("/overlay/widgets")?.label).toBe("Overlays")
    expect(workspaceForPath("/overlay/alerts")?.label).toBe("Overlays")
    expect(workspaceForPath("/stinger")?.label).toBe("Overlays")
  })

  it("expose la sous-navigation Live sans regroupement Animations", () => {
    expect(workspaces[0].links.map((link) => link.label)).toEqual([
      "Accueil",
      "Messages",
      "Contrôles",
      "Objectifs",
      "Roue",
      "Réseaux sociaux",
      "Défis",
    ])
  })

  it("active les sous-liens Live et Overlays", () => {
    expect(isWorkspaceLinkActive("/admin", "/admin")).toBe(true)
    expect(isWorkspaceLinkActive("/admin", "/admin/regie")).toBe(false)
    expect(isWorkspaceLinkActive("/admin/regie", "/admin")).toBe(false)
    expect(isWorkspaceLinkActive("/admin/regie", "/admin/regie")).toBe(true)
    expect(isWorkspaceLinkActive("/admin/regie/outils", "/admin/regie")).toBe(true)
    expect(isWorkspaceLinkActive("/admin/follower-goal", "/admin/follower-goal")).toBe(true)
    expect(isWorkspaceLinkActive("/admin/animations/objectifs", "/admin/follower-goal")).toBe(true)
    expect(isWorkspaceLinkActive("/admin/wheel", "/admin/wheel")).toBe(true)
    expect(isWorkspaceLinkActive("/admin/animations/roue", "/admin/wheel")).toBe(true)
    expect(isWorkspaceLinkActive("/admin/social", "/admin/social")).toBe(true)
    expect(isWorkspaceLinkActive("/admin/animations/reseaux", "/admin/social")).toBe(true)
    expect(isWorkspaceLinkActive("/admin/challenges", "/admin/challenges")).toBe(true)
    expect(isWorkspaceLinkActive("/admin/animations/defis", "/admin/challenges")).toBe(true)
    expect(isWorkspaceLinkActive("/admin/streamdeck", "/admin/challenges")).toBe(true)
    expect(isWorkspaceLinkActive("/admin/controles", "/admin/controles")).toBe(true)
    expect(isWorkspaceLinkActive("/remote", "/admin/controles")).toBe(true)
    expect(isWorkspaceLinkActive("/overlay-test", "/admin/controles")).toBe(true)
    expect(isWorkspaceLinkActive("/overlay/scenes", "/overlay/scenes")).toBe(true)
    expect(isWorkspaceLinkActive("/overlay/widgets", "/overlay/widgets")).toBe(true)
    expect(isWorkspaceLinkActive("/overlay/alerts", "/overlay/alerts")).toBe(true)
    expect(isWorkspaceLinkActive("/overlay/games", "/overlay/games")).toBe(true)
    expect(isWorkspaceLinkActive("/overlay/visuals", "/overlay/visuals")).toBe(true)
    expect(isWorkspaceLinkActive("/overlay/scenes", "/overlay/widgets")).toBe(false)
    expect(isWorkspaceLinkActive("/overlay/social", "/overlay")).toBe(false)
  })

  it("laisse Mon espace hors de la navigation métier", () => {
    expect(workspaceForPath("/espace")).toBeUndefined()
    expect(workspaceForPath("/profile")).toBeUndefined()
    expect(workspaceForPath("/settings")).toBeUndefined()
  })
})
