import { describe, expect, it } from "vitest"

import { workspaceForPath } from "@/lib/workspaces"

describe("workspaceForPath", () => {
  it("marque l’espace métier actif", () => {
    expect(workspaceForPath("/admin")?.label).toBe("Live")
    expect(workspaceForPath("/admin/regie")?.label).toBe("Live")
    expect(workspaceForPath("/studio/planning")?.label).toBe("Studio")
    expect(workspaceForPath("/overlay")?.label).toBe("Overlays")
    expect(workspaceForPath("/overlay-test")?.label).toBe("Overlays")
  })

  it("laisse Mon espace hors de la navigation métier", () => {
    expect(workspaceForPath("/espace")).toBeUndefined()
    expect(workspaceForPath("/profile")).toBeUndefined()
    expect(workspaceForPath("/settings")).toBeUndefined()
  })
})
