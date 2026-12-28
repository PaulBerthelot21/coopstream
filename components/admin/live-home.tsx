import Link from "next/link"

import { LiveHubArt } from "@/components/admin/live-hub-art"
import { CsPage } from "@/components/ds/page"

const TILES = [
  {
    href: "/admin/regie",
    title: "Messages",
    description: "Messages à déclencher pendant le stream.",
    space: "programmation",
  },
  {
    href: "/admin/animations",
    title: "Animations",
    description: "Objectifs, roue et réseaux sociaux.",
    space: "animations",
  },
] as const

export function LiveHome() {
  return (
    <CsPage className="cs-live-home">
      <header className="cs-page-header">
        <div>
          <p className="cs-kicker">LIVE</p>
          <h1 className="cs-display" style={{ fontSize: "clamp(28px, 4vw, 38px)", margin: "8px 0" }}>
            Prépare tes streams
          </h1>
        </div>
      </header>

      <section aria-label="Outils Live" className="cs-live-tiles">
        {TILES.map((tile) => (
          <Link
            key={tile.href}
            href={tile.href}
            className="cs-home-tile cs-live-tile"
            data-space={tile.space}
            aria-label={`Ouvrir ${tile.title}`}
          >
            <LiveHubArt space={tile.space} />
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
