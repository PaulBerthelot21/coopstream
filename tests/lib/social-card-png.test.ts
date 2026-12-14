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

describe("format du site", () => {
  it("garde le nom de domaine sur la carte", () => {
    const cards = collectSocialCards({
      typedPlatform: "youtube",
      typedHandle: "",
      website: "https://www.lecalme.fr/live",
    })
    expect(cards.map((card) => [card.platform, card.handle])).toEqual([["website", "lecalme.fr"]])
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

  it("affiche un site d’exemple quand l’adresse est vide", () => {
    expect(
      socialCardForExport({
        typedPlatform: "website",
        typedHandle: "",
      }).handle,
    ).toBe("tonsite.fr")
  })
})
