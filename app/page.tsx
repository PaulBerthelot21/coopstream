import Link from "next/link"
import { ArrowUpRight } from "lucide-react"

import { DsBird } from "@/components/ds/ds-bird"
import { CsPage } from "@/components/ds/page"
import { DeskIdentity } from "@/components/desk-identity"

const SPACES = [
  {
    title: "Live",
    href: "/admin",
    kicker: "Antenne",
    description: "Régie, objectifs, roue et défis pendant le stream",
    links: [
      { href: "/admin/regie", label: "Régie live" },
      { href: "/admin/follower-goal", label: "Objectifs" },
      { href: "/admin/challenges", label: "Défis" },
    ],
  },
  {
    title: "Studio",
    href: "/studio",
    kicker: "Visuels",
    description: "Miniatures, plannings, bannières et musique",
    links: [
      { href: "/studio/thumbnails", label: "Miniatures" },
      { href: "/studio/planning", label: "Planning" },
      { href: "/studio/music", label: "Musique" },
    ],
  },
  {
    title: "Overlays",
    href: "/overlay",
    kicker: "Sources OBS",
    description: "Bibliothèque, tests d’alertes et télécommande",
    links: [
      { href: "/overlay", label: "Bibliothèque" },
      { href: "/overlay-test", label: "Tester les alertes" },
      { href: "/remote", label: "Télécommande" },
    ],
  },
] as const

export default function HomePage() {
  return (
    <CsPage>
      <section className="cs-hero">
        <div>
          <p className="cs-kicker">Poste de contrôle</p>
          <h1 className="cs-display" style={{ fontSize: "clamp(34px, 6vw, 54px)", margin: "8px 0 12px" }}>
            Régie chaleureuse,
            <br />
            outils au même endroit.
          </h1>
          <p className="cs-mute" style={{ maxWidth: 480 }}>
            Live, studio et sources OBS. Le pupitre reste lisible pendant le stream,
            les overlays gardent leur transparence.
          </p>
          <DeskIdentity className="mt-4" />
          <div className="cs-row" style={{ marginTop: 18 }}>
            <Link href="/admin" className="cs-btn cs-btn-primary">Ouvrir le live</Link>
            <Link href="/overlay" className="cs-btn cs-btn-secondary">Bibliothèque OBS</Link>
          </div>
        </div>
        <div className="cs-card cs-card-raised" style={{ justifySelf: "end", width: "min(100%, 420px)" }}>
          <div className="cs-row" style={{ justifyContent: "space-between" }}>
            <span className="cs-kicker">Mascotte</span>
            <span className="cs-mono cs-mute">Perchoir</span>
          </div>
          <div style={{ display: "flex", justifyContent: "center", marginTop: 8 }}>
            <DsBird pixel={4} mood="listen" />
          </div>
          <p className="cs-mute" style={{ margin: "4px 0 0" }}>
            Un perchoir, un rôle : tenir le poste pendant que tu règles le live.
          </p>
        </div>
      </section>

      <section aria-label="Les trois espaces" className="cs-home-spaces">
        <article className="cs-panel cs-home-live">
          <div className="cs-row" style={{ justifyContent: "space-between" }}>
            <span className="cs-badge cs-badge-live">Live</span>
            <Link href={SPACES[0].href} className="cs-link" style={{ color: "#fff6ea" }}>
              Ouvrir
            </Link>
          </div>
          <div>
            <h2 className="cs-title" style={{ fontSize: 28, margin: 0, color: "#fff6ea" }}>
              <Link href={SPACES[0].href}>{SPACES[0].title}</Link>
            </h2>
            <p style={{ color: "#cbbba6", margin: "8px 0 0" }}>{SPACES[0].description}</p>
          </div>
          <div className="cs-row">
            {SPACES[0].links.map((link) => (
              <Link key={link.href} href={link.href} className="cs-btn cs-btn-regie">
                {link.label}
              </Link>
            ))}
          </div>
        </article>

        <div className="cs-home-pair">
          {SPACES.slice(1).map((space) => (
            <article key={space.title} className="cs-card">
              <div className="cs-row" style={{ justifyContent: "space-between" }}>
                <span className="cs-kicker">{space.kicker}</span>
                <Link href={space.href} className="cs-link">
                  Ouvrir
                  <ArrowUpRight className="size-4" strokeWidth={1.5} />
                </Link>
              </div>
              <h2 className="cs-title" style={{ fontSize: 26, margin: "12px 0 6px" }}>
                <Link href={space.href}>{space.title}</Link>
              </h2>
              <p className="cs-mute" style={{ margin: 0 }}>{space.description}</p>
              <ul className="cs-row" style={{ margin: "14px 0 0", padding: 0, listStyle: "none" }}>
                {space.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="cs-btn cs-btn-secondary cs-btn-sm">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>
    </CsPage>
  )
}
