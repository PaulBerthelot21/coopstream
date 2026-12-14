import { describe, expect, it } from "vitest"

import { collectSocialCards, socialCardForExport } from "@/lib/overlay/social-card-png"

describe("collectSocialCards", () => {
  it("prend le pseudo saisi pour le réseau choisi et garde les comptes enregistrés", () => {
    const cards = collectSocialCards({
      typedPlatform: "youtube",
      typedHandle: "@live",
      youtube: "ancien",
      instagram: "insta",
      tiktok: "   ",
      twitchChannel: "AnthemTV_",
    })

    expect(cards.map((card) => [card.platform, card.handle])).toEqual([
      ["youtube", "@live"],
      ["instagram", "insta"],
      ["twitch", "@anthemtv_"],
    ])
  })

  it("ignore un canal Twitch qui n’est pas un pseudo", () => {
    expect(
      collectSocialCards({
        typedPlatform: "youtube",
        typedHandle: "",
        twitchChannel: "paul@mail.com",
      }),
    ).toEqual([])
  })
})

describe("socialCardForExport", () => {
  it("affiche un compte d’exemple quand rien n’est renseigné", () => {
    expect(
      socialCardForExport({
        typedPlatform: "tiktok",
        typedHandle: "",
      }).handle,
    ).toBe("@toncompte")
  })
})
