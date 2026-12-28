"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Menu, X } from "lucide-react"

import { workspaces, workspaceForPath } from "@/lib/workspaces"
import { CHANNEL_STORAGE_KEY, normalizeChannel, writeStoredChannel } from "@/lib/appearance"
import { isBareChromePath } from "@/lib/chrome-paths"
import { useDeskIdentity } from "@/lib/use-desk-identity"
import { PresetSwitch } from "@/components/overlay/preset-switch"
import { HypeSwitch } from "@/components/overlay/hype-switch"
import { DeskTally } from "@/components/desk-identity"
import { DsBird } from "@/components/ds/ds-bird"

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

export function SiteNav() {
  const pathname = usePathname()
  const [open, setOpen] = React.useState(false)
  const session = useAuthSession()
  const user = (session as { user?: { name?: string; email?: string; image?: string } } | null)?.user
  const isAuthed = Boolean(user)
  const displayName = user?.name ?? user?.email ?? "Twitch"
  const avatarUrl = user?.image ?? null
  const { channel, overlayConnected } = useDeskIdentity()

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

  if (isBareChromePath(pathname)) return null

  const space = workspaceForPath(pathname)

  return (
    <>
      <header className="cs-app-header" suppressHydrationWarning>
        <div className="cs-wrap cs-app-header-bar">
          <div className="cs-row">
            <Link href="/" className="cs-app-brand">
              <DsBird pixel={2} mood={overlayConnected ? "listen" : "sleep"} title="Perchoir CoopStream" />
              <span>
                <span className="cs-kicker">Régie</span>
                <strong>CoopStream</strong>
                {channel ? <small>@{channel}</small> : null}
              </span>
            </Link>
            <nav aria-label="Navigation principale" className="cs-nav hidden md:flex">
              {links.map((link) => {
                const active = space?.href === link.href
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                  >
                    {link.label}
                  </Link>
                )
              })}
            </nav>
          </div>
          <div className="cs-app-tools">
            <DeskTally />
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
              >
                <TwitchLogo className="h-4 w-4" />
                <span className="hidden sm:inline">Connexion</span>
              </Button>
            )}
            <button
              type="button"
              className="cs-btn cs-btn-icon cs-btn-sm md:hidden"
              onClick={() => setOpen((v) => !v)}
              aria-label={open ? "Fermer la navigation" : "Ouvrir la navigation"}
              aria-expanded={open}
              aria-controls="mobile-navigation"
            >
              {open ? <X className="size-4" strokeWidth={1.5} /> : <Menu className="size-4" strokeWidth={1.5} />}
            </button>
          </div>
        </div>
        {open ? (
          <nav id="mobile-navigation" aria-label="Navigation mobile" className="cs-wrap" style={{ paddingBottom: 12 }}>
            <div className="cs-nav" style={{ flexDirection: "column", alignItems: "stretch" }}>
              {links.map((link) => {
                const active = space?.href === link.href
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setOpen(false)}
                  >
                    {link.label}
                  </Link>
                )
              })}
            </div>
          </nav>
        ) : null}
      </header>
      {space ? (
        <nav aria-label={`Outils ${space.label}`} className="cs-subnav">
          <div className="cs-wrap cs-subnav-inner">
            <span className="cs-subnav-label">{space.label}</span>
            {space.links.map((link) => {
              const active = pathname === link.href
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className="cs-tab"
                  style={{ padding: "8px 10px" }}
                >
                  {link.label}
                </Link>
              )
            })}
          </div>
        </nav>
      ) : null}
    </>
  )
}
