export const DS_TRACK = "cles" as const

export const DS_PALETTE = {
  paper: { hex: "#f3eadc", role: "Papier — fond de poste" },
  sheet: { hex: "#fbf6ee", role: "Feuille — surfaces" },
  ink: { hex: "#1c140e", role: "Encre — texte et châssis" },
  walnut: { hex: "#3f281c", role: "Noyer — ombres chaudes" },
  ember: { hex: "#c2410c", role: "Braise — accent CoopStream" },
  beak: { hex: "#e07a2f", role: "Bec — orange de la mascotte" },
  cream: { hex: "#fff6ea", role: "Crème — texte sur braise" },
  tally: { hex: "#d7261e", role: "Tally — ON AIR" },
  live: { hex: "#2f6b3a", role: "Signal — overlay connecté" },
  mute: { hex: "#6b5c4c", role: "Sourdine — métadonnées" },
} as const

export const DS_SPACE = [4, 8, 12, 16, 24, 32, 48, 64] as const

export const DS_TYPE = [
  { token: "display", sample: "Poste de régie", spec: "Bricolage Grotesque 650 · 40/44" },
  { token: "title", sample: "Cartouche de contenu", spec: "Bricolage Grotesque 600 · 22/26" },
  { token: "body", sample: "Les commandes restent lisibles en live.", spec: "IBM Plex Sans 400 · 15/22" },
  { token: "label", sample: "ON AIR", spec: "Silkscreen 400 · 11/12" },
  { token: "mono", sample: "01:24:08", spec: "IBM Plex Mono 500 · 13/16" },
] as const

export const DS_MOTION = [
  { name: "press", duration: "90ms", usage: "Enfoncement des clés" },
  { name: "hover", duration: "140ms", usage: "Survol des commandes" },
  { name: "panel", duration: "180ms", usage: "Ouverture menus / modales" },
  { name: "tally", duration: "1.1s", usage: "Pulse ON AIR, hors reduced-motion" },
  { name: "scan", duration: "1.6s", usage: "Balayage pixel des chargements, hors reduced-motion" },
] as const
