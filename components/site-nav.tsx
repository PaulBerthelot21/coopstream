"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  LayoutDashboard,
  MonitorPlay,
  Palette,
  Menu,
  X,
} from "lucide-react"

import { workspaces, workspaceForPath } from "@/lib/workspaces"
import { CHANNEL_STORAGE_KEY, normalizeChannel, writeStoredChannel } from "@/lib/appearance"
import { useDeskIdentity } from "@/lib/use-desk-identity"
import { PresetSwitch } from "@/components/overlay/preset-switch"
import { HypeSwitch } from "@/components/overlay/hype-switch"
import { DeskTally } from "@/components/desk-identity"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { useAuthSession } from "@/lib/useAuthSession"
import { signInWithTwitch } from "@/lib/auth.client"
import { authClient } from "@/lib/auth.client"

function TwitchLogo({ className }: { className?: string }) {
  // SVG simple (bulles + queue) pour rester autonome (pas de fichier public dédié).
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M4 3h16v10.2c0 .4-.2.8-.5 1.1l-3.2 3.2c-.3.3-.7.5-1.1.5H10.5c-.4 0-.8-.2-1.1-.5l-.9-.9H6.5c-.9 0-1.5-.6-1.5-1.5V3zm4.5 3.5v7h2v-7h-2zm6 0v7h2v-7h-2z" />
      <path d="M10.5 16.5l-2-2V6.5h2v10zm5 0l-2-2V6.5h2v10z" opacity="0.18" />
    </svg>
  )
}

const links = workspaces

const OVERLAY_ONLY_PATHS = [
  "/overlay-music",
  "/overlay-background",
  "/overlay-social",
  "/overlay-followers-summary",
  "/overlay-brand-title",
  "/overlay-chibi",
  "/overlay-timer",
  "/overlay-defi-carrousel",
  "/overlay-chat",
  "/overlay-comments",
  "/overlay-planning",
  "/overlay-camera",
  "/overlay-follower-goal",
  "/overlay-intro",
  "/overlay-outro",
  "/overlay-pause",
  "/overlay-scene-chat",
  "/overlay-last-follower",
  "/overlay-new-follower",
  "/overlay-new-sub",
  "/overlay-new-raid",
  "/overlay-new-gage",
  "/overlay-regie-toast",
  "/overlay-sound-cue",
  "/overlay-wheel-texte",
  "/overlay-scoreboard",
  "/overlay-clips-wall",
]

export function SiteNav() {
  const pathname = usePathname()
  const [open, setOpen] = React.useState(false)
  const session = useAuthSession()
  const user = (session as { user?: { name?: string; email?: string; image?: string } } | null)?.user
  const isAuthed = Boolean(user)
  const displayName = user?.name ?? user?.email ?? "Twitch"
  const avatarUrl = user?.image ?? null
  const { channel } = useDeskIdentity()

  // Pré-remplit automatiquement le canal Twitch utilisé par les overlays.
  // Si l'utilisateur a déjà une valeur en localStorage, on ne l'écrase pas.
  React.useEffect(() => {
    if (!isAuthed) return

    try {
      const existing = window.localStorage.getItem(CHANNEL_STORAGE_KEY)
      if (existing && existing.trim()) return

      const candidate = (user?.name ?? user?.email ?? "").toString()
      if (!candidate.trim()) return

      const normalized = normalizeChannel(candidate)
      if (!normalized) return

      writeStoredChannel(normalized)
    } catch {
      // ignore
    }
  }, [isAuthed, user?.name, user?.email])

  if (OVERLAY_ONLY_PATHS.some((p) => pathname.startsWith(p))) return null

  const space = workspaceForPath(pathname)

  const getIconFor = (href: string) => {
    if (href === "/admin") return LayoutDashboard
    if (href === "/overlay") return MonitorPlay
    return Palette
  }

  return (
    <>
    <header className="sticky top-0 z-30 w-full border-b border-border bg-background" suppressHydrationWarning>
      <div className="mx-auto flex h-14 w-full max-w-[1440px] items-center justify-between px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="inline-flex items-center gap-2 text-[17px] font-medium tracking-tight text-foreground">
            <DeskTally />
            <span>CoopStream</span>
            {channel ? <span className="hidden text-sm font-normal text-foreground/70 sm:inline">@{channel}</span> : null}
          </Link>
          <nav aria-label="Navigation principale" className="hidden items-center gap-1 md:flex">
            {links.map((link) => {
              const active = space?.href === link.href
              const Icon = getIconFor(link.href)
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex h-8 items-center gap-2 rounded-lg px-2.5 text-sm transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-2 focus-visible:outline-primary ${active ? "bg-primary/10 text-foreground" : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"}`}
                >
                  <Icon className="size-4" strokeWidth={1.5} />
                  <span>{link.label}</span>
                </Link>
              )
            })}
          </nav>
        </div>
        <div className="flex items-center gap-2">
          <HypeSwitch />
          <PresetSwitch />
            {isAuthed ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Ouvrir le menu utilisateur"
                  >
                    <Avatar className="h-7 w-7">
                      {avatarUrl ? (
                        <AvatarImage
                          src={avatarUrl}
                          alt={displayName}
                          referrerPolicy="no-referrer"
                        />
                      ) : null}
                      <AvatarFallback className="bg-muted text-foreground">
                        {displayName?.[0]?.toUpperCase?.() ?? "T"}
                      </AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  <DropdownMenuLabel>Compte</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/profile">Mon profil</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/settings">Paramètres</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={(e) => {
                      e.preventDefault()
                      void authClient.signOut()
                    }}
                    className="text-destructive focus:text-destructive"
                  >
                    Se déconnecter
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                aria-label="Connexion Twitch"
                onClick={() => void signInWithTwitch()}
                className="gap-2 text-muted-foreground"
              >
                <TwitchLogo className="h-4 w-4" />
                <span className="hidden sm:inline">Connexion</span>
              </Button>
            )}
          <button
            type="button"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:text-foreground md:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Fermer la navigation" : "Ouvrir la navigation"}
            aria-expanded={open}
            aria-controls="mobile-navigation"
          >
            {open ? <X className="size-4" strokeWidth={1.5} /> : <Menu className="size-4" strokeWidth={1.5} />}
          </button>
        </div>
      </div>
      {open && (
        <nav id="mobile-navigation" aria-label="Navigation mobile" className="border-t border-border bg-background md:hidden">
          <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-1 px-6 py-3">
            {links.map((link) => {
                const active = space?.href === link.href
                const Icon = getIconFor(link.href)
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setOpen(false)}
                    className={`inline-flex h-9 items-center gap-2 rounded-lg px-2.5 text-sm ${active ? "bg-primary/10 text-foreground" : "text-muted-foreground"}`}
                  >
                    <Icon className="size-4" strokeWidth={1.5} />
                    <span>{link.label}</span>
                  </Link>
                )
              })}
          </div>
        </nav>
      )}
    </header>
    {space && <nav aria-label={`Outils ${space.label}`} className="border-b border-border bg-background">
      <div className="mx-auto flex max-w-[1440px] items-center gap-1 overflow-x-auto px-6 py-2">
        <span className="mr-3 shrink-0 border-r border-border pr-4 text-xs text-muted-foreground">{space.label}</span>
        {space.links.map(link => {
          const active = pathname === link.href
          return <Link key={link.href} href={link.href} aria-current={active ? "page" : undefined} className={`inline-flex h-8 shrink-0 items-center rounded-lg px-3 text-sm transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-2 focus-visible:outline-primary ${active ? "bg-primary/10 text-foreground" : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"}`}>{link.label}</Link>
        })}
      </div>
    </nav>}
    </>
  )
}

