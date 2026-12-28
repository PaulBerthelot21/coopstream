import { describe, expect, it } from "vitest"

import {
  accountHref,
  historicalAccountHref,
  resolveAccountSection,
} from "@/lib/account-sections"

describe("account sections", () => {
  it("envoie les liens historiques vers la bonne section", () => {
    expect(historicalAccountHref("/profile")).toBe("/espace#profil")
    expect(historicalAccountHref("/settings")).toBe("/espace#preferences")
    expect(accountHref("technique")).toBe("/espace#technique")
  })

  it("résout hash et query vers une section connue", () => {
    expect(resolveAccountSection("#technique", "")).toBe("technique")
    expect(resolveAccountSection("", "?section=preferences")).toBe("preferences")
    expect(resolveAccountSection("", "?section=settings")).toBe("preferences")
    expect(resolveAccountSection("", "")).toBe("profil")
  })
})
