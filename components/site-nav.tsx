"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Menu, X } from "lucide-react"

import { isWorkspaceLinkActive, workspaces, workspaceForPath } from "@/lib/workspaces"
import { CHANNEL_STORAGE_KEY, normalizeChannel, writeStoredChannel } from "@/lib/appearance"
import { ACCOUNT_PATH } from "@/lib/account-sections"
import { isBareChromePath } from "@/lib/chrome-paths"
import { useDeskIdentity } from "@/lib/use-desk-identity"
import { DsBird } from "@/components/ds/ds-bird"
import {
  IconChallenge,
  IconControls,
  IconHome,
  IconLive,
  IconMegaphone,
  IconOverlay,
  IconShare,
  IconStudio,
  IconTarget,
  IconWheel,
} from "@/components/ds/icons"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { useAuthSession } from "@/lib/useAuthSession"

const links = workspaces

const SPACE_ICONS = {
  "/admin": IconLive,
  "/studio": IconStudio,
  "/overlay": IconOverlay,
} as const

const LIVE_LINK_ICONS = {
  "/admin": IconHome,
  "/admin/regie": IconMegaphone,
  "/admin/controles": IconControls,
  "/admin/follower-goal": IconTarget,
  "/admin/wheel": IconWheel,
  "/admin/social": IconShare,
  "/admin/challenges": IconChallenge,
} as const

export function SiteNav() {
  const pathname = usePathname()
  const [open, setOpen] = React.useState(false)
  const session = useAuthSession()
  const user = (session as { user?: { name?: string; email?: string; image?: string } } | null)?.user
  const isAuthed = Boolean(user)
  const displayName = user?.name ?? user?.email ?? "Twitch"
  const avatarUrl = user?.image ?? null
  const { overlayConnected } = useDeskIdentity()
  const accountActive = pathname === ACCOUNT_PATH || pathname === "/profile" || pathname === "/settings"

  React.useEffect(() => {
    setOpen(false)
  }, [pathname])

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
                <strong>CoopStream</strong>
              </span>
            </Link>
            <nav aria-label="Navigation principale" className="cs-nav hidden md:flex">
              {links.map((link) => {
                const active = space?.href === link.href
                const Icon = SPACE_ICONS[link.href]
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                  >
                    <Icon />
                    {link.label}
                  </Link>
                )
              })}
            </nav>
          </div>
          <div className="cs-app-tools">
            <Link
              href={ACCOUNT_PATH}
              className="cs-account"
              aria-label="Mon espace"
              aria-current={accountActive ? "page" : undefined}
            >
              <Avatar className="h-8 w-8">
                {avatarUrl ? (
                  <AvatarImage
                    src={avatarUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                  />
                ) : null}
                <AvatarFallback className="bg-muted text-foreground">
                  {isAuthed ? displayName?.[0]?.toUpperCase?.() ?? "T" : "C"}
                </AvatarFallback>
              </Avatar>
            </Link>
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
            <div className="cs-nav cs-nav-mobile">
              {links.map((link) => {
                const active = space?.href === link.href
                const Icon = SPACE_ICONS[link.href]
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setOpen(false)}
                  >
                    <Icon />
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
              const active = isWorkspaceLinkActive(pathname, link.href)
              const LiveIcon = space.href === "/admin" ? LIVE_LINK_ICONS[link.href as keyof typeof LIVE_LINK_ICONS] : undefined
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className="cs-tab"
                  style={{ padding: "8px 10px" }}
                >
                  {LiveIcon ? <LiveIcon /> : null}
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
