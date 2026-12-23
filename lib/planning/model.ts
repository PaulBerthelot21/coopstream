import { z } from "zod"

export const DAY_NAMES = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"] as const
export const PLANNING_FORMATS = {
  landscape: { label: "Paysage · 16:9", width: 1920, height: 1080 },
  portrait: { label: "Publication · 4:5", width: 1080, height: 1350 },
  story: { label: "Story · 9:16", width: 1080, height: 1920 },
} as const
export const PLANNING_TEMPLATES = [
  { id: "essential", label: "Essentiel", description: "Sombre et épuré, avec ta couleur d’accent." },
  { id: "paper", label: "Clair", description: "Un fond lumineux et une lecture directe." },
  { id: "rebrand", label: "Le Calme · Rebrand", description: "Marbre violet, lettres blanches et accent pêche." },
] as const

export const DEFAULT_WEEK_KICKER = "LES RENDEZ-VOUS DE LA SEMAINE"

export function isCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T12:00:00Z`)
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

export const PlanningEventSchema = z.object({
  id: z.string().min(1),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).default("22:30"),
  game: z.string().max(70),
  note: z.string().max(90),
  image: z.string().max(700000).regex(/^(data:image\/jpeg;base64,[A-Za-z0-9+/=]+)?$/).default(""),
  imageFit: z.enum(["contain", "cover"]).default("contain"),
  onOtherChannel: z.boolean().default(false),
  channel: z.string().max(60).default(""),
})
export const PlanningDaySchema = z.preprocess(value => {
  if (!value || typeof value !== "object") return value
  const day = value as Record<string, unknown>
  // Upgrade the original one-live-per-day draft without losing its artwork.
  if (!Array.isArray(day.events)) return { ...day, events: [{ ...day, id: "first-live" }] }
  return day
}, z.object({
  status: z.enum(["live", "off", "tba"]),
  events: z.array(PlanningEventSchema).min(1).max(6),
}))
export const PlanningSchema = z.object({
  version: z.literal(1),
  scope: z.enum(["week", "day"]).default("week"),
  title: z.string().max(60),
  creator: z.string().max(60),
  subtitle: z.string().max(100),
  kicker: z.string().max(60).default(""),
  accentLine: z.string().max(60).default(""),
  weekStart: z.string().refine(isCalendarDate),
  dayDate: z.string().refine(isCalendarDate).optional(),
  template: z.enum(["essential", "paper", "rebrand"]),
  format: z.enum(["landscape", "portrait", "story"]),
  layout: z.enum(["poster", "vertical", "columns", "timeline"]).default("poster"),
  eventView: z.enum(["balanced", "timeline", "posters"]).default("balanced"),
  timelineAxis: z.enum(["horizontal", "vertical"]).default("horizontal"),
  timelineStart: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).default("16:00"),
  timelineEnd: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).default("02:00"),
  hideOff: z.boolean(),
  showDates: z.boolean(),
  /** Affiche le badge chaîne (@pseudo) sur les cartes / créneaux. Absent = semaine oui, journée non. */
  showChannel: z.boolean().optional(),
  days: z.array(PlanningDaySchema).length(7),
})
export type PlanningState = z.infer<typeof PlanningSchema>
export type PlanningDay = z.infer<typeof PlanningDaySchema>
export type PlanningEvent = z.infer<typeof PlanningEventSchema>
export type PlanningScope = PlanningState["scope"]

export function newPlanningEvent(overrides?: Partial<PlanningEvent>): PlanningEvent {
  const id = typeof crypto.randomUUID === "function" ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, "0")).join("")
  return { id, time: "20:30", endTime: "22:30", game: "", note: "", image: "", imageFit: "cover", onOtherChannel: false, channel: "", ...overrides }
}

export function sortedEvents(day: PlanningDay) {
  // Early-morning lives belong at the end of a streaming day.
  const order = (time: string) => { const [h, m] = time.split(":").map(Number); return ((h + 18) % 24) * 60 + m }
  return [...day.events].sort((a, b) => order(a.time) - order(b.time))
}

export function planningRows(state: PlanningState) {
  if (state.scope === "day") {
    const day = state.days[0]
    if (!day) return []
    return (day.status === "live" ? sortedEvents(day) : day.events.slice(0, 1)).map(event => ({
      ...event,
      status: day.status,
      index: 0,
    }))
  }
  return state.days.flatMap((day, index) => {
    if (state.hideOff && day.status === "off") return []
    return (day.status === "live" ? sortedEvents(day) : day.events.slice(0, 1)).map(event => ({ ...event, status: day.status, index }))
  })
}

/** Days drawn on the canvas (one lane in day scope). */
export function planningDaysForView(state: PlanningState) {
  if (state.scope === "day") {
    const day = state.days[0] ?? { status: "live" as const, events: [newPlanningEvent()] }
    return [{ ...day, status: "live" as const, index: 0 }]
  }
  return state.days
    .map((day, index) => ({ ...day, index }))
    .filter(day => !state.hideOff || day.status !== "off")
}

export function shiftDate(value: string, days: number) {
  const date = new Date(`${value}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export function mondayOf(value: string) {
  const date = new Date(`${value}T12:00:00Z`)
  return shiftDate(value, -((date.getUTCDay() + 6) % 7))
}

export function weekLabel(start: string) {
  const format = (value: string) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${value}T12:00:00Z`))
  return `${format(start)} — ${format(shiftDate(start, 6))}`
}

export function dayLabel(date: string) {
  const formatted = new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`))
  return formatted.toLocaleUpperCase("fr-FR")
}

function clockMinutes(value: string) {
  const [hours, minutes] = value.split(":").map(Number)
  return hours * 60 + minutes
}

function hourTag(value: string) {
  const [hours] = value.split(":").map(Number)
  if (hours === 0) return "00H"
  return `${hours}H`
}

export function defaultAccentLineForRange(timelineStart: string, timelineEnd: string) {
  const start = clockMinutes(timelineStart)
  let end = clockMinutes(timelineEnd)
  if (end <= start) end += 1440
  const hours = Math.max(1, Math.round((end - start) / 60))
  return `${hours}H DE LIVE · ${hourTag(timelineStart)} – ${hourTag(timelineEnd)}`
}

export function suggestedKicker(state: Pick<PlanningState, "scope" | "dayDate" | "weekStart" | "showDates">) {
  if (state.scope === "day") return dayLabel(state.dayDate ?? state.weekStart)
  return DEFAULT_WEEK_KICKER
}

export function suggestedAccentLine(state: Pick<PlanningState, "scope" | "showDates" | "weekStart" | "timelineStart" | "timelineEnd">) {
  if (state.scope === "day") return defaultAccentLineForRange(state.timelineStart, state.timelineEnd)
  return state.showDates ? weekLabel(state.weekStart).toLocaleUpperCase("fr-FR") : "CHAQUE SEMAINE"
}

export function resolveKicker(state: PlanningState) {
  return state.kicker.trim() || suggestedKicker(state)
}

export function resolveAccentLine(state: PlanningState) {
  return state.accentLine.trim() || suggestedAccentLine(state)
}

export function emptyDays(): PlanningDay[] {
  return DAY_NAMES.map((_, index) => ({ status: "tba", events: [{ ...newPlanningEvent(), id: `day-${index}-first` }] }))
}

function emptyDayScopeDays(): PlanningDay[] {
  const days: PlanningDay[] = emptyDays().map(day => ({ ...day, status: "off" }))
  days[0] = {
    status: "live",
    events: [{ ...newPlanningEvent({ time: "08:00", endTime: "10:00" }), id: "day-0-first" }],
  }
  return days
}

export function channelLabel(value: string) {
  const clean = value.trim().replace(/^https?:\/\//i, "").replace(/^(www\.)?twitch\.tv\//i, "").replace(/^@/, "").split("/")[0]
  return /^[a-z0-9_]+$/i.test(clean) ? `@${clean.toLowerCase()}` : value.trim()
}

export function todayParis() {
  return new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Europe/Paris" }).format(new Date())
}

export function defaultPlanning(scope: PlanningScope = "week"): PlanningState {
  const today = todayParis()
  if (scope === "day") {
    return {
      version: 1,
      scope: "day",
      title: "LE PLANNING",
      creator: "",
      subtitle: "On se retrouve en live.",
      kicker: dayLabel(today),
      accentLine: defaultAccentLineForRange("08:00", "00:00"),
      weekStart: mondayOf(today),
      dayDate: today,
      template: "essential",
      format: "landscape",
      layout: "poster",
      eventView: "balanced",
      timelineAxis: "horizontal",
      timelineStart: "08:00",
      timelineEnd: "00:00",
      hideOff: true,
      showDates: true,
      showChannel: false,
      days: emptyDayScopeDays(),
    }
  }
  return {
    version: 1,
    scope: "week",
    title: "LE PLANNING",
    creator: "",
    subtitle: "On se retrouve en live.",
    kicker: DEFAULT_WEEK_KICKER,
    accentLine: weekLabel(mondayOf(today)).toLocaleUpperCase("fr-FR"),
    weekStart: mondayOf(today),
    dayDate: today,
    template: "essential",
    format: "landscape",
    layout: "poster",
    eventView: "balanced",
    timelineAxis: "horizontal",
    timelineStart: "16:00",
    timelineEnd: "02:00",
    hideOff: false,
    showDates: true,
    showChannel: true,
    days: emptyDays(),
  }
}

/** Normalize parsed drafts (legacy week-only) into a full PlanningState. */
export function normalizePlanning(raw: PlanningState): PlanningState {
  const scope = raw.scope ?? "week"
  const today = todayParis()
  const dayDate = raw.dayDate && isCalendarDate(raw.dayDate) ? raw.dayDate : today
  const base: PlanningState = {
    ...raw,
    scope,
    dayDate,
    title: raw.title.slice(0, 60),
    kicker: raw.kicker ?? "",
    accentLine: raw.accentLine ?? "",
  }
  const withTexts: PlanningState = {
    ...base,
    kicker: base.kicker.trim() || suggestedKicker(base),
    accentLine: base.accentLine.trim() || suggestedAccentLine(base),
    showChannel: raw.showChannel ?? (scope === "day" ? false : true),
  }
  if (scope === "day") {
    return {
      ...withTexts,
      hideOff: true,
      timelineAxis: raw.format === "landscape" ? "horizontal" : "vertical",
      days: raw.days.map((day, index) =>
        index === 0
          ? { ...day, status: day.status === "off" ? "live" : day.status }
          : { ...day, status: "off" as const },
      ),
    }
  }
  return withTexts
}
