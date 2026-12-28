export type OverlayFamilyId = "scenes" | "widgets" | "alerts" | "games" | "visuals"

export type OverlayDef = {
  href: string
  title: string
  description: string
  webmUrl?: string
  pngUrl?: string
  rebrandOnly?: boolean
  hint?: string
  family: OverlayFamilyId
  previewDemo?: boolean
  previewWidth: number
  previewHeight: number
  options?: boolean
  listed?: boolean
}

export const OVERLAY_FAMILIES: {
  id: OverlayFamilyId
  href: string
  title: string
  description: string
}[] = [
  {
    id: "scenes",
    href: "/overlay/scenes",
    title: "Scènes",
    description: "Intro, outro et pause.",
  },
  {
    id: "widgets",
    href: "/overlay/widgets",
    title: "Widgets",
    description: "Chat, planning, followers et réseaux.",
  },
  {
    id: "alerts",
    href: "/overlay/alerts",
    title: "Alertes et messages",
    description: "Follow, sub, raid, notification, promotion et carrousel.",
  },
  {
    id: "games",
    href: "/overlay/games",
    title: "Jeux et interactions",
    description: "Roue, gages et défis.",
  },
  {
    id: "visuals",
    href: "/overlay/visuals",
    title: "Éléments visuels",
    description: "Fond, titre, chibi, minuteur et cadre.",
  },
]

export const OVERLAYS: OverlayDef[] = [
  {
    href: "/overlay-intro",
    title: "Intro",
    description: "Fond animé et compte à rebours avant le live.",
    hint: "Optionnel : `?seconds=300&subtitle=Le%20live%20commence%20bientot&fx=off|low|medium|high`.",
    family: "scenes",
    previewWidth: 1920,
    previewHeight: 1080,
    options: true,
  },
  {
    href: "/overlay-outro",
    title: "Outro",
    description: "Écran de fin avec un message de remerciement.",
    hint: "Optionnel : `?title=Merci%20d%27avoir%20suivi&subtitle=A%20bientot&fx=off|low|medium|high`.",
    family: "scenes",
    previewWidth: 1920,
    previewHeight: 1080,
    options: true,
  },
  {
    href: "/overlay-pause",
    title: "Pause",
    description: "Écran de pause avec message personnalisable.",
    hint: "Optionnel : `?title=Pause&subtitle=Je%20reviens%20dans%205%20min&fx=off|low|medium|high`.",
    family: "scenes",
    previewWidth: 1920,
    previewHeight: 1080,
    options: true,
  },
  {
    href: "/overlay-scene-chat",
    title: "Scène chat",
    description: "Scène complète : fond, titre, écran, webcam, chat et objectif.",
    hint: "Scène assemblée en 1920 × 1080. Dans OBS, place tes captures écran et webcam au-dessus du fond dans les emplacements prévus.",
    family: "scenes",
    previewWidth: 1920,
    previewHeight: 1080,
    listed: false,
  },
  {
    href: "/overlay-intro-3d",
    title: "Intro 3D",
    description: "Intro WebGL : portail néon, élégance, nébuleuse ou vitesse.",
    hint: "Optionnel : `?seconds=300&subtitle=...&fx=off|low|medium|high&scene=portal|elegance|nebula|pulse`. OBS : 1920 × 1080.",
    family: "scenes",
    previewWidth: 1920,
    previewHeight: 1080,
    options: true,
    listed: false,
  },
  {
    href: "/overlay-intro-cs",
    title: "Intro CS",
    description: "Intro tactique WebGL, style Counter-Strike.",
    hint: "Optionnel : `?seconds=300&subtitle=...&fx=off|low|medium|high`. OBS : 1920 × 1080.",
    family: "scenes",
    previewWidth: 1920,
    previewHeight: 1080,
    options: true,
    listed: false,
  },
  {
    href: "/overlay-chat",
    title: "Chat Twitch",
    description: "Chat en source navigateur, prêt pour OBS.",
    hint: "Optionnel : `?channel=...`. Son on par défaut ; `sound=0` pour couper ; `soundUrl=/ton.mp3`.",
    family: "widgets",
    previewWidth: 420,
    previewHeight: 720,
  },
  {
    href: "/overlay-comments",
    title: "Commentaires",
    description: "Messages Twitch en haut à droite, sans fond de panel.",
    hint: "Optionnel : `?channel=...&max=3&ttl=9000` (ttl en ms). Aperçu : `demo=1`. OBS : ~420 × 380, coin haut droit.",
    family: "widgets",
    previewDemo: true,
    previewWidth: 420,
    previewHeight: 380,
  },
  {
    href: "/overlay-planning",
    title: "Planning",
    description: "Prochains lives du planning Twitch.",
    hint: "Optionnel : `?channel=...` ; `coopstreamKey` recommandé. Configure le planning sur Twitch.",
    family: "widgets",
    previewWidth: 420,
    previewHeight: 520,
  },
  {
    href: "/overlay-follower-goal",
    title: "Objectif followers",
    description: "Compteur `current/target` à partir des followers Twitch.",
    hint: "Requiert une `coopstreamKey` (objectif configuré dans Live → Objectifs).",
    family: "widgets",
    previewDemo: true,
    previewWidth: 420,
    previewHeight: 180,
  },
  {
    href: "/overlay-last-follower",
    title: "Dernier follower",
    description: "Dernier abonné Twitch, avec compteurs.",
    hint: "Optionnel : `channel` ; pour éviter la config ajoute `coopstreamKey`.",
    family: "widgets",
    previewWidth: 420,
    previewHeight: 180,
  },
  {
    href: "/overlay-followers-summary",
    title: "Résumé followers",
    description: "Compteur, objectif et dernier follower dans la carte de l’intro.",
    hint: "Utilise ton canal Twitch et l’objectif configuré dans Live. OBS : 440 × 340.",
    family: "widgets",
    previewWidth: 440,
    previewHeight: 340,
  },
  {
    href: "/overlay-social",
    title: "Carte réseau social",
    description: "Carte de l’intro, indépendante : réseau et compte à afficher.",
    hint: "Compte personnalisé ou compte enregistré dans Live → Réseaux sociaux. Source navigateur OBS : 440 × 180. Le PNG reprend exactement cette carte, fond transparent.",
    family: "widgets",
    previewWidth: 440,
    previewHeight: 180,
    options: true,
  },
  {
    href: "/overlay-talk",
    title: "Chat talk",
    description: "Variante chat large, calée en bas à gauche.",
    hint: "Optionnel : `?channel=...`. Preset via le sélecteur Overlays. OBS : ~560 × 520.",
    family: "widgets",
    previewWidth: 560,
    previewHeight: 520,
    listed: false,
  },
  {
    href: "/overlay-music",
    title: "Musique",
    description: "Titre en cours, piloté depuis Studio → Musique.",
    hint: "Le lien privé se copie aussi dans Studio → Musique. OBS / Streamlabs : 480 × 180. Paramètre `key`.",
    family: "widgets",
    previewWidth: 480,
    previewHeight: 180,
  },
  {
    href: "/overlay-new-follower",
    title: "Nouveau follower",
    description: "Toast animé quand un nouveau follow arrive pendant le live.",
    hint: "Optionnel : `channel` + `coopstreamKey`. Son activé par défaut ; `soundUrl=/ton.mp3` ou `sound=0` pour couper. OBS : ne pas mute la source. Aperçu : `demo=1`.",
    family: "alerts",
    previewDemo: true,
    previewWidth: 520,
    previewHeight: 220,
  },
  {
    href: "/overlay-new-sub",
    title: "Nouveau sub",
    description: "Toast animé quand un nouvel abonnement Twitch arrive.",
    hint: "Requiert le scope `channel:read:subscriptions` (reconnecte Twitch) + `coopstreamKey` recommandé. Aperçu : `demo=1`.",
    family: "alerts",
    previewDemo: true,
    previewWidth: 520,
    previewHeight: 220,
  },
  {
    href: "/overlay-new-raid",
    title: "Nouveau raid",
    description: "Toast animé quand un raid arrive sur la chaîne.",
    hint: "Optionnel : `channel` + `coopstreamKey` pour s’abonner à EventSub `channel.raid`. Aperçu : `demo=1`.",
    family: "alerts",
    previewDemo: true,
    previewWidth: 520,
    previewHeight: 220,
  },
  {
    href: "/overlay-regie-toast",
    title: "Notification",
    description: "Toast ponctuel ou récurrent, uniquement les messages de type Notification.",
    hint: "Requiert `coopstreamKey`. Optionnel : `channel` pour EventSub stream.online/offline. OBS ~420 × 180. Aperçu : `demo=1`.",
    family: "alerts",
    previewDemo: true,
    previewWidth: 520,
    previewHeight: 200,
  },
  {
    href: "/overlay-regie-promo",
    title: "Promotion",
    description: "Carte programmée, uniquement les messages de type Promotion.",
    hint: "Créés dans Live → Messages. Requiert `coopstreamKey`. OBS ~1920 × 320, fond transparent. Aperçu : `demo=1`.",
    family: "alerts",
    previewDemo: true,
    previewWidth: 1920,
    previewHeight: 320,
  },
  {
    href: "/overlay-promo",
    title: "Carrousel Promotion",
    description: "Boucle les messages Promotion de Live → Messages, sans déclenchement programmé.",
    hint: "URL OBS historique conservée. Requiert `coopstreamKey`. OBS ~1920 × 320, fond transparent. Aperçu : `demo=1`.",
    family: "alerts",
    previewDemo: true,
    previewWidth: 1920,
    previewHeight: 320,
  },
  {
    href: "/overlay-wheel-texte",
    title: "Roue",
    description: "Roulette de défis texte, animation casino.",
    hint: "Requiert `coopstreamKey`. Channel points : reward avec “roue/wheel/défi”. Relance aussi via `/remote`.",
    family: "games",
    previewWidth: 520,
    previewHeight: 520,
  },
  {
    href: "/overlay-new-gage",
    title: "Gage",
    description: "Toast déclenché depuis la télécommande potes.",
    hint: "Ajoute `coopstreamKey`. Déclenche depuis Live → Contrôles, `/remote` ou `/overlay-test`.",
    family: "games",
    previewWidth: 420,
    previewHeight: 180,
    listed: false,
  },
  {
    href: "/overlay-defi-carrousel",
    title: "Carrousel de défis",
    description: "Défis synchronisés par `coopstreamKey`, un à la fois.",
    hint: "Requiert une `coopstreamKey`. Source OBS transparente, indépendante du résultat de la roue. Aperçu : `demo=1`.",
    family: "games",
    previewDemo: true,
    previewWidth: 720,
    previewHeight: 220,
  },
  {
    href: "/overlay-wheel-result",
    title: "Résultat de la roue",
    description: "Gage tiré, affiché tant qu’il est en cours.",
    hint: "Requiert une `coopstreamKey`. Disparaît quand le gage est validé, annulé ou réinitialisé. OBS ~720 × 180, fond transparent. Aperçu : `demo=1`.",
    family: "games",
    previewDemo: true,
    previewWidth: 720,
    previewHeight: 180,
  },
  {
    href: "/overlay-scoreboard",
    title: "HUD CS2",
    description: "Score CT/T, round, K/D/A via Game State Integration.",
    hint: "Lance `npm run dev:gsi` + cfg CS2 vers http://127.0.0.1:3001.",
    family: "games",
    previewWidth: 560,
    previewHeight: 240,
    listed: false,
  },
  {
    href: "/overlay-clips-wall",
    title: "Mur de clips",
    description: "TV zapping : les potes envoient une image depuis la télécommande.",
    hint: "Même `coopstreamKey` que `/remote`. OBS ~1280×720.",
    family: "games",
    previewWidth: 1280,
    previewHeight: 720,
    listed: false,
  },
  {
    href: "/overlay-sound-cue",
    title: "Cue son",
    description: "Source invisible qui joue un son quand un pote déclenche Son.",
    hint: "Ne mute pas la source OBS. Même `coopstreamKey` que la télécommande.",
    family: "games",
    previewWidth: 120,
    previewHeight: 80,
    listed: false,
  },
  {
    href: "/overlay-background",
    title: "Fond",
    description: "Fond marbré de la scène Chat, séparé des cadres et widgets.",
    hint: "Place cette source tout en bas dans OBS, en 1920 × 1080. Le PNG est aussi utilisable comme source Image.",
    family: "visuals",
    rebrandOnly: true,
    pngUrl: "/overlays/lecalme-rebrand/scene-chat-bg.png",
    previewWidth: 1920,
    previewHeight: 1080,
  },
  {
    href: "/overlay-brand-title",
    title: "Titre animé",
    description: "Titre complet de l’intro : LE CALME ARRIVE BIENTÔT.",
    hint: "Titre complet indépendant du rebrand. Source OBS : 1920 × 1080 ; WebM transparent : 700 × 620.",
    family: "visuals",
    rebrandOnly: true,
    webmUrl: "/overlays/lecalme-rebrand/title-animated.webm",
    previewWidth: 700,
    previewHeight: 620,
    options: true,
  },
  {
    href: "/overlay-chibi",
    title: "Chibi",
    description: "Chibi du rebrand, seul et repositionnable dans OBS.",
    hint: "Choisis la variante et active ou coupe le flottement. OBS : 400 × 400.",
    family: "visuals",
    rebrandOnly: true,
    previewWidth: 400,
    previewHeight: 400,
    options: true,
  },
  {
    href: "/overlay-timer",
    title: "Minuteur",
    description: "Compte à rebours de l’intro, sans fond.",
    hint: "Démarre au chargement de la source, reste à 00:00 en fin de décompte. OBS : 480 × 200.",
    family: "visuals",
    previewWidth: 480,
    previewHeight: 200,
    options: true,
  },
  {
    href: "/overlay-camera",
    title: "Cadre caméra",
    description: "Cadre carré, trou transparent pour la webcam.",
    hint: "Par défaut carré (`aspect=1/1`). Aussi : `16/9`, `4/3`, `9/16`. OBS : PNG 1024×1024 ou source navigateur ~520 × 520.",
    family: "visuals",
    pngUrl: "/overlays/lecalme-rebrand/camera-frame.png",
    previewWidth: 520,
    previewHeight: 520,
  },
]

/** Catalogue historique des 27 sources, dans l’ordre d’origine. */
export const ORIGINAL_OVERLAY_HREFS = [
  "/overlay-background",
  "/overlay-social",
  "/overlay-followers-summary",
  "/overlay-brand-title",
  "/overlay-chibi",
  "/overlay-timer",
  "/overlay-chat",
  "/overlay-comments",
  "/overlay-planning",
  "/overlay-camera",
  "/overlay-follower-goal",
  "/overlay-last-follower",
  "/overlay-new-follower",
  "/overlay-new-sub",
  "/overlay-new-raid",
  "/overlay-new-gage",
  "/overlay-sound-cue",
  "/overlay-defi-carrousel",
  "/overlay-wheel-texte",
  "/overlay-scoreboard",
  "/overlay-clips-wall",
  "/overlay-regie-toast",
  "/overlay-promo",
  "/overlay-intro",
  "/overlay-outro",
  "/overlay-pause",
  "/overlay-scene-chat",
] as const

export const CHANNEL_OVERLAY_HREFS = new Set([
  "/overlay-followers-summary",
  "/overlay-chat",
  "/overlay-comments",
  "/overlay-planning",
  "/overlay-follower-goal",
  "/overlay-last-follower",
  "/overlay-new-follower",
  "/overlay-new-sub",
  "/overlay-new-raid",
  "/overlay-regie-toast",
  "/overlay-scene-chat",
  "/overlay-talk",
])

export function overlayFamilyById(id: string | undefined) {
  return OVERLAY_FAMILIES.find((family) => family.id === id)
}

export function overlayFamilyFromPath(pathname: string) {
  return OVERLAY_FAMILIES.find((family) => pathname === family.href)
}

function isListedOverlay(overlay: OverlayDef, preset: string) {
  return overlay.listed !== false && (!overlay.rebrandOnly || preset === "lecalme-rebrand")
}

export function overlaysForFamily(family: OverlayFamilyId, preset: string) {
  return OVERLAYS.filter((overlay) => overlay.family === family && isListedOverlay(overlay, preset))
}

export function availableOverlays(preset: string) {
  return OVERLAYS.filter((overlay) => isListedOverlay(overlay, preset))
}
