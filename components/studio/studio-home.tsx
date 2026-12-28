import Link from "next/link"

import { CsPage } from "@/components/ds/page"
import { StudioHubArt, type StudioHubSpace } from "@/components/studio/studio-hub-art"

const TILES: {
  href: string
  title: string
  description: string
  space: StudioHubSpace
}[] = [
  {
    href: "/studio/music",
    title: "Musique",
    description: "Playlist et titre en cours.",
    space: "music",
  },
  {
    href: "/studio/thumbnails",
    title: "Miniatures",
    description: "Fond, visage et titre YouTube.",
    space: "thumbnails",
  },
  {
    href: "/studio/planning",
    title: "Planning",
    description: "Semaine ou journée, export image.",
    space: "planning",
  },
  {
    href: "/studio/banners",
    title: "Bannières",
    description: "Chaîne et réseaux, visuel et pseudo.",
    space: "banners",
  },
  {
    href: "/studio/avatar",
    title: "Photo de profil",
    description: "Portrait ou monogramme, cadrage PNG.",
    space: "avatar",
  },
]

export function StudioHome() {
  return (
    <CsPage className="cs-studio-home">
      <header className="cs-page-header">
        <div>
          <p className="cs-kicker">STUDIO</p>
          <h1 className="cs-display" style={{ fontSize: "clamp(28px, 4vw, 38px)", margin: "8px 0" }}>
            Visuels du stream
          </h1>
          <p className="cs-mute">Musique, images et identité pour le stream.</p>
        </div>
      </header>

      <section aria-label="Outils Studio" className="cs-studio-tiles">
        {TILES.map((tile) => (
          <Link
            key={tile.href}
            href={tile.href}
            className="cs-home-tile cs-studio-tile"
            data-space={tile.space}
            aria-label={`Ouvrir ${tile.title}`}
          >
            <StudioHubArt space={tile.space} />
            <span className="cs-home-tile-copy">
              <strong>{tile.title}</strong>
              <span>{tile.description}</span>
            </span>
          </Link>
        ))}
      </section>
    </CsPage>
  )
}
