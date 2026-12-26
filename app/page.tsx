import Link from "next/link"
import { ArrowUpRight, MonitorPlay, Palette, Radio } from "lucide-react"

import { CoopBird } from "@/components/home/coop-bird"
import { DeskIdentity } from "@/components/desk-identity"

const SPACES = [
  {
    title: "Live",
    href: "/admin",
    icon: Radio,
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
    icon: Palette,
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
    icon: MonitorPlay,
    description: "Sources OBS, tests d’alertes et télécommande",
    links: [
      { href: "/overlay", label: "Bibliothèque" },
      { href: "/overlay-test", label: "Tester les alertes" },
      { href: "/remote", label: "Télécommande" },
    ],
  },
] as const

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-[1440px] flex-col px-6 pb-12 pt-8">
      <section className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(280px,420px)] lg:gap-12">
        <div className="max-w-xl">
          <p className="text-xs text-muted-foreground">CoopStream</p>
          <h1 className="mt-2 text-[32px] font-medium leading-[1.15] tracking-tight sm:text-[40px]">
            Poste de contrôle du stream
          </h1>
          <p className="mt-3 max-w-md text-sm leading-5 text-muted-foreground">
            Live, studio et sources OBS au même endroit
          </p>
          <DeskIdentity className="mt-4" />
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/admin"
              className="inline-flex h-9 items-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Ouvrir le live
            </Link>
            <Link
              href="/overlay"
              className="inline-flex h-9 items-center rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Bibliothèque OBS
            </Link>
          </div>
        </div>
        <CoopBird />
      </section>

      <section aria-label="Les trois espaces" className="mt-10 flex flex-col gap-4">
        <article className="rounded-xl border border-border bg-card p-5">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-xl">
              <div className="flex items-center gap-3">
                <span className="flex size-8 items-center justify-center rounded-md bg-muted text-muted-foreground">
                  <Radio className="size-4" strokeWidth={1.5} />
                </span>
                <h2 className="text-lg font-medium tracking-tight">
                  <Link href="/admin" className="focus-visible:outline-2 focus-visible:outline-primary">
                    Live
                  </Link>
                </h2>
              </div>
              <p className="mt-3 text-sm leading-5 text-muted-foreground">
                Régie, objectifs, roue et défis pendant le stream
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {SPACES[0].links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="inline-flex h-8 items-center rounded-lg border border-border px-3 text-sm text-foreground transition-colors duration-150 hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </div>
        </article>

        <div className="grid gap-4 md:grid-cols-2">
          {SPACES.slice(1).map((space) => {
            const Icon = space.icon
            return (
              <article key={space.title} className="flex flex-col rounded-xl border border-border bg-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <span className="flex size-8 items-center justify-center rounded-md bg-muted text-muted-foreground">
                    <Icon className="size-4" strokeWidth={1.5} />
                  </span>
                  <Link
                    href={space.href}
                    className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    Ouvrir
                    <ArrowUpRight className="size-4" strokeWidth={1.5} />
                  </Link>
                </div>
                <h2 className="mt-4 text-lg font-medium tracking-tight">
                  <Link href={space.href} className="focus-visible:outline-2 focus-visible:outline-primary">
                    {space.title}
                  </Link>
                </h2>
                <p className="mt-2 text-sm leading-5 text-muted-foreground">{space.description}</p>
                <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1">
                  {space.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="inline-flex h-8 items-center text-sm text-foreground/80 transition-colors duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </article>
            )
          })}
        </div>
      </section>
    </main>
  )
}
