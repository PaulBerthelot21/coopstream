"use client"

import * as React from "react"
import Link from "next/link"
import { Copy, Download, Monitor, Smartphone } from "lucide-react"
import { toast } from "sonner"

import { OverlayFamilyArt } from "@/components/overlay/overlay-family-art"
import { OverlaySourcePreview } from "@/components/overlay/overlay-source-preview"
import { SocialCardPngExport } from "@/components/overlay/social-card-png-export"
import { PresetSwitch } from "@/components/overlay/preset-switch"
import { useOverlayPreset } from "@/components/overlay/overlay-preset-provider"
import { CsLoading } from "@/components/ds/loading"
import { CsPage } from "@/components/ds/page"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  CHANNEL_OVERLAY_HREFS,
  OVERLAY_FAMILIES,
  OVERLAYS,
  overlayFamilyById,
  overlaysForFamily,
  type OverlayDef,
  type OverlayFamilyId,
} from "@/lib/overlay/catalog"
import type { OverlayFormat } from "@/lib/overlay/format"
import {
  buildOverlayRelativeHref,
  normalizeChannel,
  previewHref,
  type OverlayFx,
} from "@/lib/overlay/library-href"
import {
  CHIBI_VARIANTS,
  SOCIAL_PLATFORMS,
  SOCIAL_PLATFORM_LABELS,
  parseChibiVariant,
  parseSocialPlatform,
} from "@/lib/overlay/live-elements"
import {
  collectSocialCards,
  downloadPng,
  socialCardForExport,
  type SocialCardSpec,
} from "@/lib/overlay/social-card-png"
import { useLiveCardData } from "@/lib/overlay/use-live-card-data"
import { INTRO_3D_SCENES } from "@/lib/intro-3d-scenes"
import { useAuthSession } from "@/lib/useAuthSession"

const COOPSTREAM_KEY_STORAGE = "coopstream-last-coopstreamKey"
const TWITCH_CHANNEL_STORAGE = "coopstream-twitch-channel"

function safeCopy(text: string) {
  return new Promise<void>((resolve, reject) => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(resolve).catch(reject)
      return
    }

    try {
      const ta = document.createElement("textarea")
      ta.value = text
      ta.style.position = "fixed"
      ta.style.left = "-9999px"
      ta.style.top = "-9999px"
      document.body.appendChild(ta)
      ta.focus()
      ta.select()
      const ok = document.execCommand("copy")
      document.body.removeChild(ta)
      if (ok) resolve()
      else reject(new Error("copy_failed"))
    } catch (e) {
      reject(e)
    }
  })
}

function FxSelect({
  value,
  onChange,
  label,
}: {
  value: OverlayFx
  onChange: (value: OverlayFx) => void
  label: string
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange((e.target.value as OverlayFx) ?? "medium")}
      className="h-8 rounded-md border border-input bg-background px-2 text-xs"
    >
      <option value="off">fx off</option>
      <option value="low">fx low</option>
      <option value="medium">fx medium</option>
      <option value="high">fx high</option>
    </select>
  )
}

export function OverlaySelector({
  family,
}: {
  title?: string
  description?: string
  family?: OverlayFamilyId
}) {
  const familyMeta = overlayFamilyById(family)
  const [origin, setOrigin] = React.useState<string>("")
  const session = useAuthSession()
  const sessionUser = (session as { user?: { name?: string; email?: string } } | null)?.user
  const isAuthed = Boolean(sessionUser)

  const [coopstreamKey, setCoopstreamKey] = React.useState<string>("")
  const [channel, setChannel] = React.useState<string>("")
  const { preset, ready } = useOverlayPreset()
  const [socialPlatform, setSocialPlatform] = React.useState("youtube")
  const [socialHandle, setSocialHandle] = React.useState("")
  const [overlayPlatform, setOverlayPlatform] = React.useState("youtube")
  const [overlayHandle, setOverlayHandle] = React.useState("")
  const [chibiVariant, setChibiVariant] = React.useState("goal")
  const [animateTitle, setAnimateTitle] = React.useState(true)
  const [animateChibi, setAnimateChibi] = React.useState(true)
  const [timerSeconds, setTimerSeconds] = React.useState("300")
  const [sceneFormats, setSceneFormats] = React.useState<Record<string, OverlayFormat>>({})
  const [introSeconds, setIntroSeconds] = React.useState<string>("300")
  const [introSubtitle, setIntroSubtitle] = React.useState<string>("")
  const [introFx, setIntroFx] = React.useState<OverlayFx>("medium")
  const [outroTitle, setOutroTitle] = React.useState<string>("Merci d'avoir suivi")
  const [outroSubtitle, setOutroSubtitle] = React.useState<string>("")
  const [outroFx, setOutroFx] = React.useState<OverlayFx>("medium")
  const [pauseTitle, setPauseTitle] = React.useState<string>("Pause")
  const [pauseSubtitle, setPauseSubtitle] = React.useState<string>("")
  const [pauseFx, setPauseFx] = React.useState<OverlayFx>("medium")
  const [intro3dSeconds, setIntro3dSeconds] = React.useState("300")
  const [intro3dSubtitle, setIntro3dSubtitle] = React.useState("")
  const [intro3dFx, setIntro3dFx] = React.useState<OverlayFx>("medium")
  const [intro3dScene, setIntro3dScene] = React.useState("portal")
  const [introCsSeconds, setIntroCsSeconds] = React.useState("300")
  const [introCsSubtitle, setIntroCsSubtitle] = React.useState("")
  const [introCsFx, setIntroCsFx] = React.useState<OverlayFx>("medium")
  const [musicKey, setMusicKey] = React.useState("")
  const [openOptions, setOpenOptions] = React.useState<string | null>(null)
  const [exportingSocial, setExportingSocial] = React.useState<null | "card" | "strip">(null)
  const [pngJob, setPngJob] = React.useState<null | { mode: "card" | "strip"; cards: SocialCardSpec[] }>(null)
  const { room: socialRoom } = useLiveCardData({ coopstreamKey })

  React.useEffect(() => {
    try {
      setOrigin(window.location.origin)
    } catch {
      setOrigin("")
    }
  }, [])

  React.useEffect(() => {
    if (!isAuthed) {
      setCoopstreamKey("")
      setChannel("")
      setMusicKey("")
      return
    }

    try {
      setCoopstreamKey(window.localStorage.getItem(COOPSTREAM_KEY_STORAGE) ?? "")
    } catch {
      setCoopstreamKey("")
    }

    try {
      const stored = window.localStorage.getItem(TWITCH_CHANNEL_STORAGE) ?? ""
      const candidate =
        stored.trim() ||
        sessionUser?.name?.toString()?.trim() ||
        sessionUser?.email?.toString()?.trim() ||
        ""
      setChannel(candidate ? normalizeChannel(candidate) : "")
    } catch {
      setChannel("")
    }

    ;(async () => {
      try {
        const res = await fetch("/api/coopstream/rooms/me", { cache: "no-store" })
        if (!res.ok) return
        const data = (await res.json()) as { coopstreamKey?: string }
        const key = data?.coopstreamKey?.trim() ?? ""
        if (!key) return
        setCoopstreamKey(key)
        try {
          window.localStorage.setItem(COOPSTREAM_KEY_STORAGE, key)
        } catch {
          // ignore
        }
      } catch {
        // ignore
      }
    })()
    ;(async () => {
      try {
        const res = await fetch("/api/music", { cache: "no-store" })
        if (!res.ok) return
        const data = (await res.json()) as { key?: string }
        const key = data?.key?.trim() ?? ""
        if (key) setMusicKey(key)
      } catch {
        // ignore
      }
    })()
  }, [isAuthed, session, sessionUser?.name, sessionUser?.email])

  const hrefInput = React.useMemo(
    () => ({
      origin,
      isAuthed,
      coopstreamKey,
      channel,
      preset,
      overlayPlatform,
      overlayHandle,
      chibiVariant,
      animateTitle,
      animateChibi,
      timerSeconds,
      sceneFormats,
      introSeconds,
      introSubtitle,
      introFx,
      outroTitle,
      outroSubtitle,
      outroFx,
      pauseTitle,
      pauseSubtitle,
      pauseFx,
      intro3dSeconds,
      intro3dSubtitle,
      intro3dFx,
      intro3dScene,
      introCsSeconds,
      introCsSubtitle,
      introCsFx,
      musicKey,
    }),
    [
      animateChibi,
      animateTitle,
      channel,
      chibiVariant,
      coopstreamKey,
      intro3dFx,
      intro3dScene,
      intro3dSeconds,
      intro3dSubtitle,
      introCsFx,
      introCsSeconds,
      introCsSubtitle,
      introFx,
      introSeconds,
      introSubtitle,
      isAuthed,
      musicKey,
      origin,
      outroFx,
      outroSubtitle,
      outroTitle,
      overlayHandle,
      overlayPlatform,
      pauseFx,
      pauseSubtitle,
      pauseTitle,
      preset,
      sceneFormats,
      timerSeconds,
    ],
  )

  const copyOverlayLink = React.useCallback(async (fullUrl: string) => {
    try {
      await safeCopy(fullUrl)
      toast.success("Lien overlay copié")
    } catch {
      toast.error("Impossible de copier le lien. Copie-le manuellement.")
    }
  }, [])

  const socialExportInput = React.useMemo(
    () => ({
      typedPlatform: parseSocialPlatform(socialPlatform),
      typedHandle: socialHandle,
      youtube: socialRoom.socialYoutube,
      instagram: socialRoom.socialInstagram,
      tiktok: socialRoom.socialTiktok,
      website: socialRoom.socialWebsite,
      twitchChannel: channel,
    }),
    [channel, socialHandle, socialPlatform, socialRoom.socialInstagram, socialRoom.socialTiktok, socialRoom.socialWebsite, socialRoom.socialYoutube],
  )
  const savedSocialCards = React.useMemo(() => collectSocialCards(socialExportInput), [socialExportInput])

  const pngJobRef = React.useRef(pngJob)
  pngJobRef.current = pngJob
  const savedSocialCountRef = React.useRef(savedSocialCards.length)
  savedSocialCountRef.current = savedSocialCards.length

  const exportSocialPng = React.useCallback(
    (mode: "card" | "strip") => {
      const selected = socialCardForExport(socialExportInput)
      const cards = mode === "strip" && savedSocialCards.length > 0 ? savedSocialCards : [selected]
      setExportingSocial(mode)
      setPngJob({ mode, cards })
    },
    [savedSocialCards, socialExportInput],
  )

  const finishSocialPng = React.useCallback((blob: Blob) => {
    const job = pngJobRef.current
    if (!job) return
    const selected = job.cards[0]
    downloadPng(blob, job.mode === "strip" ? "cartes-reseaux-sous-stream.png" : `carte-${selected?.platform ?? "reseau"}.png`)
    if (job.mode === "strip" && savedSocialCountRef.current === 0) {
      toast.success("Aucun compte enregistré : carte d’exemple exportée.")
    } else if (job.mode === "strip") {
      toast.success(`Cartes exportées · ${job.cards.length}. Même rendu que l’intro, fond transparent.`)
    } else {
      toast.success(`Carte ${selected?.label ?? ""} exportée`)
    }
    setPngJob(null)
    setExportingSocial(null)
  }, [])

  const failSocialPng = React.useCallback(() => {
    toast.error("Export PNG impossible.")
    setPngJob(null)
    setExportingSocial(null)
  }, [])

  const visibleOverlays = family ? overlaysForFamily(family, preset) : []
  const showSharedChannel = visibleOverlays.some((overlay) => CHANNEL_OVERLAY_HREFS.has(overlay.href))

  if (!ready) {
    return (
      <CsPage>
        <CsLoading label="Chargement des overlays" variant="page" bird />
      </CsPage>
    )
  }

  return (
    <CsPage className="cs-overlay-home" width="wide">
      {pngJob ? (
        <SocialCardPngExport cards={pngJob.cards} preset={preset} onDone={finishSocialPng} onError={failSocialPng} />
      ) : null}

      <header className="cs-page-header">
        <div>
          <p className="cs-kicker">OVERLAYS</p>
          <h1 className="cs-display" style={{ fontSize: "clamp(28px, 4vw, 38px)", margin: "8px 0" }}>
            {familyMeta ? familyMeta.title : "Bibliothèque OBS"}
          </h1>
          <p className="cs-mute">
            {familyMeta
              ? familyMeta.description
              : "Choisis une famille, copie le lien, colle-le dans OBS."}
          </p>
        </div>
        <div className="cs-overlay-header-actions">
          {familyMeta ? (
            <Link href="/overlay" className="cs-btn cs-btn-secondary cs-btn-sm">
              Toutes les familles
            </Link>
          ) : null}
          <PresetSwitch />
        </div>
      </header>

      {!familyMeta ? (
        <section aria-label="Familles d’overlays" className="cs-overlay-tiles">
          {OVERLAY_FAMILIES.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              className="cs-home-tile cs-overlay-tile"
              data-space={item.id}
              aria-label={`Ouvrir ${item.title}`}
            >
              <OverlayFamilyArt family={item.id} />
              <span className="cs-home-tile-copy">
                <strong>{item.title}</strong>
                <span>{item.description}</span>
              </span>
            </Link>
          ))}
        </section>
      ) : (
        <>
          {showSharedChannel ? (
            <div className="cs-overlay-channel">
              <div className="cs-mute">Canal</div>
              <Input
                value={channel}
                placeholder="anthemtv_"
                aria-label="Canal Twitch"
                onChange={(e) => {
                  const next = normalizeChannel(e.target.value)
                  setChannel(next)
                  try {
                    window.localStorage.setItem(TWITCH_CHANNEL_STORAGE, next)
                  } catch {
                    // ignore
                  }
                }}
                className="h-8"
              />
            </div>
          ) : null}

          <section aria-label={`Sources ${familyMeta.title}`} className="cs-overlay-grid">
            {visibleOverlays.map((overlay) => (
              <OverlaySourceCard
                key={overlay.href}
                overlay={overlay}
                origin={origin}
                hrefInput={hrefInput}
                optionsOpen={openOptions === overlay.href}
                onToggleOptions={() =>
                  setOpenOptions((current) => (current === overlay.href ? null : overlay.href))
                }
                onCopy={copyOverlayLink}
                musicReady={overlay.href !== "/overlay-music" || Boolean(musicKey)}
                options={
                  <OverlaySourceOptions
                    overlay={overlay}
                    animateTitle={animateTitle}
                    setAnimateTitle={setAnimateTitle}
                    socialPlatform={socialPlatform}
                    setSocialPlatform={setSocialPlatform}
                    socialHandle={socialHandle}
                    setSocialHandle={setSocialHandle}
                    setOverlayPlatform={setOverlayPlatform}
                    setOverlayHandle={setOverlayHandle}
                    exportingSocial={exportingSocial}
                    exportSocialPng={exportSocialPng}
                    savedSocialCards={savedSocialCards}
                    chibiVariant={chibiVariant}
                    setChibiVariant={setChibiVariant}
                    animateChibi={animateChibi}
                    setAnimateChibi={setAnimateChibi}
                    timerSeconds={timerSeconds}
                    setTimerSeconds={setTimerSeconds}
                    sceneFormats={sceneFormats}
                    setSceneFormats={setSceneFormats}
                    introSeconds={introSeconds}
                    setIntroSeconds={setIntroSeconds}
                    introSubtitle={introSubtitle}
                    setIntroSubtitle={setIntroSubtitle}
                    introFx={introFx}
                    setIntroFx={setIntroFx}
                    outroTitle={outroTitle}
                    setOutroTitle={setOutroTitle}
                    outroSubtitle={outroSubtitle}
                    setOutroSubtitle={setOutroSubtitle}
                    outroFx={outroFx}
                    setOutroFx={setOutroFx}
                    pauseTitle={pauseTitle}
                    setPauseTitle={setPauseTitle}
                    pauseSubtitle={pauseSubtitle}
                    setPauseSubtitle={setPauseSubtitle}
                    pauseFx={pauseFx}
                    setPauseFx={setPauseFx}
                    intro3dSeconds={intro3dSeconds}
                    setIntro3dSeconds={setIntro3dSeconds}
                    intro3dSubtitle={intro3dSubtitle}
                    setIntro3dSubtitle={setIntro3dSubtitle}
                    intro3dFx={intro3dFx}
                    setIntro3dFx={setIntro3dFx}
                    intro3dScene={intro3dScene}
                    setIntro3dScene={setIntro3dScene}
                    introCsSeconds={introCsSeconds}
                    setIntroCsSeconds={setIntroCsSeconds}
                    introCsSubtitle={introCsSubtitle}
                    setIntroCsSubtitle={setIntroCsSubtitle}
                    introCsFx={introCsFx}
                    setIntroCsFx={setIntroCsFx}
                  />
                }
              />
            ))}
          </section>
        </>
      )}
    </CsPage>
  )
}

function OverlaySourceCard({
  overlay,
  origin,
  hrefInput,
  optionsOpen,
  onToggleOptions,
  onCopy,
  musicReady,
  options,
}: {
  overlay: OverlayDef
  origin: string
  hrefInput: Omit<Parameters<typeof buildOverlayRelativeHref>[0], "href">
  optionsOpen: boolean
  onToggleOptions: () => void
  onCopy: (url: string) => Promise<void>
  musicReady: boolean
  options: React.ReactNode
}) {
  const relativeHref = buildOverlayRelativeHref({ ...hrefInput, href: overlay.href })
  const fullUrl = origin ? `${origin}${relativeHref}` : relativeHref
  const previewSrc = previewHref(relativeHref, overlay.previewDemo)

  return (
    <article className="cs-overlay-card">
      <OverlaySourcePreview
        src={previewSrc}
        title={overlay.title}
        width={overlay.previewWidth}
        height={overlay.previewHeight}
      />
      <div className="cs-overlay-card-body">
        <h2>{overlay.title}</h2>
        <p>{overlay.description}</p>
        <div className="cs-overlay-card-actions">
          <button
            type="button"
            className="cs-btn cs-btn-primary cs-btn-sm"
            disabled={!musicReady}
            onClick={() => void onCopy(fullUrl)}
          >
            <Copy className="h-3.5 w-3.5" />
            Copier le lien OBS
          </button>
          <Link href={relativeHref} className="cs-btn cs-btn-secondary cs-btn-sm">
            Ouvrir
          </Link>
          {overlay.options || overlay.pngUrl || overlay.webmUrl || overlay.hint ? (
            <button
              type="button"
              className="cs-btn cs-btn-ghost cs-btn-sm"
              aria-expanded={optionsOpen}
              onClick={onToggleOptions}
            >
              {optionsOpen ? "Masquer" : overlay.options ? "Options" : "Détails"}
            </button>
          ) : null}
        </div>
        {optionsOpen ? (
          <div className="cs-overlay-card-options">
            {overlay.hint ? <p className="cs-overlay-hint">{overlay.hint}</p> : null}
            {overlay.webmUrl ? (
              <a className="cs-btn cs-btn-secondary cs-btn-sm" href={overlay.webmUrl} download="le-calme-titre-anime.webm">
                <Download className="h-3.5 w-3.5" />
                Exporter le titre complet animé · WebM transparent
              </a>
            ) : null}
            {overlay.pngUrl ? (
              <a
                className="cs-btn cs-btn-secondary cs-btn-sm"
                href={overlay.pngUrl}
                download={overlay.href === "/overlay-camera" ? "camera-frame-rebrand-1024.png" : "fond-scene-chat-rebrand-1920x1080.png"}
              >
                <Download className="h-3.5 w-3.5" />
                {overlay.href === "/overlay-camera" ? "Exporter PNG · 1024 × 1024" : "Exporter PNG · 1920 × 1080"}
              </a>
            ) : null}
            {overlay.href === "/overlay-music" && !musicReady ? (
              <p className="cs-overlay-hint">
                Connecte-toi et ouvre Studio → Musique pour générer le lien privé.
              </p>
            ) : null}
            {options}
          </div>
        ) : null}
      </div>
    </article>
  )
}

function OverlaySourceOptions(props: {
  overlay: OverlayDef
  animateTitle: boolean
  setAnimateTitle: (value: boolean) => void
  socialPlatform: string
  setSocialPlatform: (value: string) => void
  socialHandle: string
  setSocialHandle: (value: string) => void
  setOverlayPlatform: (value: string) => void
  setOverlayHandle: (value: string) => void
  exportingSocial: null | "card" | "strip"
  exportSocialPng: (mode: "card" | "strip") => void
  savedSocialCards: SocialCardSpec[]
  chibiVariant: string
  setChibiVariant: (value: string) => void
  animateChibi: boolean
  setAnimateChibi: (value: boolean) => void
  timerSeconds: string
  setTimerSeconds: (value: string) => void
  sceneFormats: Record<string, OverlayFormat>
  setSceneFormats: React.Dispatch<React.SetStateAction<Record<string, OverlayFormat>>>
  introSeconds: string
  setIntroSeconds: (value: string) => void
  introSubtitle: string
  setIntroSubtitle: (value: string) => void
  introFx: OverlayFx
  setIntroFx: (value: OverlayFx) => void
  outroTitle: string
  setOutroTitle: (value: string) => void
  outroSubtitle: string
  setOutroSubtitle: (value: string) => void
  outroFx: OverlayFx
  setOutroFx: (value: OverlayFx) => void
  pauseTitle: string
  setPauseTitle: (value: string) => void
  pauseSubtitle: string
  setPauseSubtitle: (value: string) => void
  pauseFx: OverlayFx
  setPauseFx: (value: OverlayFx) => void
  intro3dSeconds: string
  setIntro3dSeconds: (value: string) => void
  intro3dSubtitle: string
  setIntro3dSubtitle: (value: string) => void
  intro3dFx: OverlayFx
  setIntro3dFx: (value: OverlayFx) => void
  intro3dScene: string
  setIntro3dScene: (value: string) => void
  introCsSeconds: string
  setIntroCsSeconds: (value: string) => void
  introCsSubtitle: string
  setIntroCsSubtitle: (value: string) => void
  introCsFx: OverlayFx
  setIntroCsFx: (value: OverlayFx) => void
}) {
  const { overlay } = props
  if (overlay.href === "/overlay-brand-title") {
    return (
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={props.animateTitle}
          onChange={(e) => props.setAnimateTitle(e.target.checked)}
        />
        Animer le titre
      </label>
    )
  }
  if (overlay.href === "/overlay-social") {
    return (
      <div className="space-y-3">
        <label className="block space-y-1 text-xs text-muted-foreground">
          Réseau
          <select
            aria-label="Réseau social"
            value={props.socialPlatform}
            onChange={(e) => {
              const next = parseSocialPlatform(e.target.value)
              props.setSocialPlatform(next)
              if (next !== "website") props.setOverlayPlatform(next)
            }}
            className="h-9 w-full rounded-md border border-input bg-background px-2"
          >
            {SOCIAL_PLATFORMS.map((value) => (
              <option key={value} value={value}>
                {SOCIAL_PLATFORM_LABELS[value]}
              </option>
            ))}
          </select>
        </label>
        <Input
          aria-label="Compte du réseau social"
          placeholder={props.socialPlatform === "website" ? "tonsite.fr · vide = adresse enregistrée" : "@toncompte · vide = compte enregistré"}
          value={props.socialHandle}
          onChange={(e) => {
            const next = e.target.value
            props.setSocialHandle(next)
            if (props.socialPlatform !== "website") props.setOverlayHandle(next)
          }}
        />
        <div className="flex flex-col gap-2">
          <Button type="button" size="sm" variant="outline" className="self-start" disabled={props.exportingSocial !== null} onClick={() => void props.exportSocialPng("card")}>
            <Download className="mr-2 h-4 w-4" />
            {props.exportingSocial === "card" ? "Export…" : "Exporter cette carte · PNG"}
          </Button>
          <Button type="button" size="sm" variant="outline" className="self-start" disabled={props.exportingSocial !== null} onClick={() => void props.exportSocialPng("strip")}>
            <Download className="mr-2 h-4 w-4" />
            {props.exportingSocial === "strip" ? "Export…" : "Exporter la barre sous le stream · PNG"}
          </Button>
          <p className="text-[11px] text-muted-foreground">
            {props.savedSocialCards.length > 0
              ? `Cartes : ${props.savedSocialCards.map((card) => `${card.label} ${card.handle}`).join(" · ")}. PNG identique à l’intro, fond transparent.`
              : "Le pseudo saisi, ou les comptes d’Animations → Réseaux sociaux. Fond transparent."}
          </p>
        </div>
      </div>
    )
  }
  if (overlay.href === "/overlay-chibi") {
    return (
      <div className="space-y-3">
        <label className="block space-y-1 text-xs text-muted-foreground">
          Variante
          <select
            aria-label="Variante du chibi"
            value={props.chibiVariant}
            onChange={(e) => props.setChibiVariant(parseChibiVariant(e.target.value))}
            className="h-9 w-full rounded-md border border-input bg-background px-2"
          >
            {CHIBI_VARIANTS.map((value) => (
              <option key={value} value={value}>
                {({ goal: "Objectif", follow: "Follow", sub: "Sub", raid: "Raid" })[value]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" checked={props.animateChibi} onChange={(e) => props.setAnimateChibi(e.target.checked)} />
          Animation de flottement
        </label>
      </div>
    )
  }
  if (overlay.href === "/overlay-timer") {
    return (
      <label className="space-y-1 text-xs text-muted-foreground">
        Durée en secondes
        <Input
          aria-label="Durée du minuteur en secondes"
          type="number"
          min={0}
          max={86400}
          value={props.timerSeconds}
          onChange={(e) => props.setTimerSeconds(e.target.value)}
        />
      </label>
    )
  }
  if (["/overlay-intro", "/overlay-pause", "/overlay-outro"].includes(overlay.href)) {
    return (
      <div className="space-y-3">
        <section className="space-y-2 rounded-xl border border-border/60 bg-muted/20 p-3" aria-label={`Format ${overlay.title}`}>
          <p className="text-xs font-semibold">Format de diffusion</p>
          <div role="group" aria-label={`Orientation ${overlay.title}`} className="grid grid-cols-2 gap-2">
            {([{ value: "landscape", label: "Paysage", icon: Monitor }, { value: "portrait", label: "Portrait mobile", icon: Smartphone }] as const).map((option) => (
              <Button
                key={option.value}
                size="sm"
                variant={(props.sceneFormats[overlay.href] ?? "landscape") === option.value ? "secondary" : "outline"}
                aria-pressed={(props.sceneFormats[overlay.href] ?? "landscape") === option.value}
                onClick={() => props.setSceneFormats((prev) => ({ ...prev, [overlay.href]: option.value }))}
              >
                <option.icon className="mr-1.5 h-4 w-4" />
                {option.label}
              </Button>
            ))}
          </div>
          <p className="text-[11px] text-muted-foreground">
            {props.sceneFormats[overlay.href] === "portrait" ? "OBS : 1080 × 1920 · 9:16 · composition verticale" : "OBS : 1920 × 1080 · 16:9"}
          </p>
        </section>
        {overlay.href === "/overlay-intro" ? (
          <div className="flex flex-col gap-2">
            <div className="text-xs font-semibold text-muted-foreground">Paramètres Intro</div>
            <Input value={props.introSeconds} placeholder="300" inputMode="numeric" onChange={(e) => props.setIntroSeconds(e.target.value)} />
            <Input value={props.introSubtitle} placeholder="Le live commence bientôt" onChange={(e) => props.setIntroSubtitle(e.target.value)} />
            <FxSelect label="Effets intro" value={props.introFx} onChange={props.setIntroFx} />
            <a href="/admin/animations/reseaux" className="text-xs text-muted-foreground underline-offset-2 hover:underline">
              Configurer les réseaux de l’intro
            </a>
          </div>
        ) : null}
        {overlay.href === "/overlay-outro" ? (
          <div className="flex flex-col gap-2">
            <div className="text-xs font-semibold text-muted-foreground">Paramètres Outro</div>
            <Input value={props.outroTitle} placeholder="Merci d'avoir suivi" onChange={(e) => props.setOutroTitle(e.target.value)} />
            <Input value={props.outroSubtitle} placeholder="À bientôt pour le prochain live" onChange={(e) => props.setOutroSubtitle(e.target.value)} />
            <FxSelect label="Effets outro" value={props.outroFx} onChange={props.setOutroFx} />
          </div>
        ) : null}
        {overlay.href === "/overlay-pause" ? (
          <div className="flex flex-col gap-2">
            <div className="text-xs font-semibold text-muted-foreground">Paramètres Pause</div>
            <Input value={props.pauseTitle} placeholder="Pause" onChange={(e) => props.setPauseTitle(e.target.value)} />
            <Input value={props.pauseSubtitle} placeholder="Je reviens dans 5 minutes" onChange={(e) => props.setPauseSubtitle(e.target.value)} />
            <FxSelect label="Effets pause" value={props.pauseFx} onChange={props.setPauseFx} />
          </div>
        ) : null}
      </div>
    )
  }
  if (overlay.href === "/overlay-intro-3d") {
    return (
      <div className="flex flex-col gap-2">
        <Input value={props.intro3dSeconds} placeholder="300" inputMode="numeric" aria-label="Durée intro 3D" onChange={(e) => props.setIntro3dSeconds(e.target.value)} />
        <Input value={props.intro3dSubtitle} placeholder="Sous-titre" aria-label="Sous-titre intro 3D" onChange={(e) => props.setIntro3dSubtitle(e.target.value)} />
        <FxSelect label="Effets intro 3D" value={props.intro3dFx} onChange={props.setIntro3dFx} />
        <select
          aria-label="Scène intro 3D"
          value={props.intro3dScene}
          onChange={(e) => props.setIntro3dScene(e.target.value)}
          className="h-8 rounded-md border border-input bg-background px-2 text-xs"
        >
          {INTRO_3D_SCENES.map((scene) => (
            <option key={scene.id} value={scene.id}>
              {scene.label}
            </option>
          ))}
        </select>
      </div>
    )
  }
  if (overlay.href === "/overlay-intro-cs") {
    return (
      <div className="flex flex-col gap-2">
        <Input value={props.introCsSeconds} placeholder="300" inputMode="numeric" aria-label="Durée intro CS" onChange={(e) => props.setIntroCsSeconds(e.target.value)} />
        <Input value={props.introCsSubtitle} placeholder="Sous-titre" aria-label="Sous-titre intro CS" onChange={(e) => props.setIntroCsSubtitle(e.target.value)} />
        <FxSelect label="Effets intro CS" value={props.introCsFx} onChange={props.setIntroCsFx} />
      </div>
    )
  }
  return null
}

export { OVERLAYS }
