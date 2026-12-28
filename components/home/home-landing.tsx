"use client"

import Link from "next/link"

import { DsBird } from "@/components/ds/ds-bird"
import { HomeTileArt } from "@/components/home/home-tile-art"
import { useDeskIdentity } from "@/lib/use-desk-identity"
import { useAuthSession } from "@/lib/useAuthSession"

const TILES = [
  {
    href: "/admin",
    title: "Live",
    description: "Régie, objectifs et défis pendant le stream.",
    space: "live",
  },
  {
    href: "/studio",
    title: "Studio",
    description: "Miniatures, planning, bannières et musique.",
    space: "studio",
  },
  {
    href: "/overlay",
    title: "Overlays",
    description: "Sources OBS, alertes et télécommande.",
    space: "overlays",
  },
] as const

export function HomeLanding() {
  const session = useAuthSession()
  const { overlayConnected } = useDeskIdentity()
  const pseudo = session?.user?.name?.trim()
  const greeting = pseudo ? `Salut ${pseudo}` : "Salut"

  return (
    <>
      <section className="cs-home-hero">
        <div>
          <h1 className="cs-display">{greeting}</h1>
          <p className="cs-mute">Choisis un espace pour continuer.</p>
        </div>
        <DsBird
          pixel={4}
          mood={overlayConnected ? "listen" : "sleep"}
          title="Moineau"
        />
      </section>

      <section aria-label="Les trois espaces" className="cs-home-tiles">
        {TILES.map((tile) => (
          <Link
            key={tile.href}
            href={tile.href}
            className="cs-home-tile"
            data-space={tile.space}
            aria-label={`Ouvrir ${tile.title}`}
          >
            <HomeTileArt space={tile.space} />
            <span className="cs-home-tile-copy">
              <strong>{tile.title}</strong>
              <span>{tile.description}</span>
            </span>
          </Link>
        ))}
      </section>
    </>
  )
}
