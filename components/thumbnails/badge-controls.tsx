"use client"

import * as React from "react"
import { AlignCenter, AlignLeft, AlignRight, CaseUpper, Circle, Droplets, Italic, Paintbrush, RectangleHorizontal, RotateCcw, SlidersHorizontal, Square, Tag, Type } from "lucide-react"
import { BADGE_PRESETS, THUMBNAIL_FONTS, ensureThumbnailFont, type TextItem } from "@/lib/thumbnails"
import { drawBadge } from "@/lib/thumbnails/compose-thumbnail"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

type Props = { item: TextItem; onChange: (next: TextItem) => void }

export function RangeControl({ label, value, min = 0, max, step = 1, unit = "px", onChange }: { label: string; value: number; min?: number; max: number; step?: number; unit?: string; onChange: (value: number) => void }) {
  return <label className="block space-y-2 text-xs"><span className="flex items-center justify-between gap-2"><span className="text-muted-foreground">{label}</span><span className="rounded-md bg-muted/60 px-2 py-1 font-mono text-[10px] tabular-nums">{Number(value.toFixed(2))}{unit}</span></span><input className="h-1.5 w-full cursor-pointer" type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))} /></label>
}

function ColorControl({ label, value, onChange }: { label: string; value: string; onChange: (color: string) => void }) {
  return <label className="flex items-center gap-2 rounded-xl border border-border/60 bg-background/40 p-2 text-xs"><input aria-label={label} type="color" value={/^#[\da-f]{6}$/i.test(value) ? value : "#ffffff"} onChange={e => onChange(e.target.value)} className="h-8 w-8 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0" /><span className="min-w-0"><span className="block text-muted-foreground">{label}</span><span className="text-[10px] uppercase">{value}</span></span></label>
}

const APPEARANCES = [
  { id: "glass", label: "Verre", icon: Droplets, bg: "#120e20", border: "#61566e", fg: "#ffffff" },
  { id: "solid", label: "Plein", icon: Square, bg: "#7c3aed", border: "#7c3aed", fg: "#ffffff" },
  { id: "outline", label: "Contour", icon: RectangleHorizontal, bg: "transparent", border: "#a78bfa", fg: "#ffffff" },
  { id: "soft", label: "Doux", icon: Circle, bg: "#ddd6fe", border: "#ddd6fe", fg: "#2e1065" },
] as const

export function BadgeControls({ item, onChange }: Props) {
  const canvas = React.useRef<HTMLCanvasElement>(null)
  const style = item.badgeStyle ?? {}
  const preset = BADGE_PRESETS.find(p => p.id === item.badgeVariant) ?? BADGE_PRESETS[0]
  const patch = (partial: Partial<TextItem>) => onChange({ ...item, ...partial })
  const patchStyle = (partial: NonNullable<TextItem["badgeStyle"]>) => patch({ badgeStyle: { ...style, ...partial } })
  React.useEffect(() => {
    let active = true
    void ensureThumbnailFont(item.fontId).then(() => {
      if (!active || !canvas.current) return
      const el = canvas.current
      const padding = 26
      el.width = Math.max(1, Math.ceil(item.rect.w * 1280)) + padding * 2
      el.height = Math.max(1, Math.ceil(item.rect.h * 720)) + padding * 2
      const ctx = el.getContext("2d")
      if (ctx) drawBadge(ctx, { ...item, rect: { ...item.rect, x: padding / 1280, y: padding / 720 } })
    }).catch(() => {})
    return () => { active = false }
  }, [item])
  return <div className="space-y-5">
    <div className="flex items-center gap-2"><Tag className="h-4 w-4 text-primary" /><h3 className="text-sm font-semibold">Personnaliser le badge</h3></div>
    <div className="rounded-xl border border-border/60 bg-[#11101b] p-3"><p className="mb-2 text-[10px] uppercase tracking-widest text-white/50">Aperçu du style</p><div className="flex min-h-20 items-center justify-center"><canvas ref={canvas} role="img" aria-label={`Aperçu du badge ${item.text}`} className="max-h-28 max-w-full object-contain" /></div></div>
    <label className="block space-y-2 text-xs font-medium">Libellé<Input value={item.text} onChange={e => patch({ text: e.target.value })} placeholder="Ton badge" /></label>
    <div className="space-y-2"><p className="text-xs text-muted-foreground">Libellés rapides</p><div className="flex flex-wrap gap-1.5">{BADGE_PRESETS.map(p => <Button key={p.id} size="sm" variant={item.badgeVariant === p.id ? "secondary" : "ghost"} onClick={() => patch({ badgeVariant: p.id, text: p.label })}>{p.label}</Button>)}</div></div>
    <section className="space-y-3 border-t border-border/50 pt-4"><h4 className="flex items-center gap-2 text-xs font-semibold"><Paintbrush className="h-4 w-4 text-primary" />Apparence</h4><div className="grid grid-cols-2 gap-2">{APPEARANCES.map(a => <button key={a.id} type="button" aria-pressed={(style.appearance ?? "glass") === a.id} onClick={() => patch({ color: a.fg, badgeStyle: { ...style, appearance: a.id, background: a.id === "outline" ? undefined : a.bg, borderColor: a.border, borderWidth: a.id === "outline" ? 2 : 1, accent: style.accent ?? preset.bg } })} className={`space-y-2 rounded-xl border p-3 text-left transition ${(style.appearance ?? "glass") === a.id ? "border-primary bg-primary/10 ring-1 ring-primary/20" : "border-border/60 hover:bg-muted/40"}`}><span className="block truncate rounded-md border px-2 py-1 text-center text-[10px] font-bold" style={{ color: a.fg, background: a.bg, borderColor: a.border }}>TON BADGE</span><span className="flex items-center gap-1.5 text-[11px]"><a.icon className="h-3.5 w-3.5" />{a.label}</span></button>)}</div>
      <div className="grid grid-cols-2 gap-2"><ColorControl label="Texte" value={item.color} onChange={color => patch({ color })} />{style.appearance !== "outline" && <ColorControl label="Fond" value={style.background ?? (style.appearance === "solid" ? preset.bg : "#120e20")} onChange={background => patchStyle({ background })} />}<ColorControl label="Accent" value={style.accent ?? preset.bg} onChange={accent => patchStyle({ accent })} /><ColorControl label="Bordure" value={style.borderColor ?? "#61566e"} onChange={borderColor => patchStyle({ borderColor })} /></div>
    </section>
    <section className="space-y-4 border-t border-border/50 pt-4"><h4 className="flex items-center gap-2 text-xs font-semibold"><SlidersHorizontal className="h-4 w-4 text-primary" />Forme et finition</h4>
      <div className="grid grid-cols-3 gap-1">{([{ id: "square", label: "Carré", icon: Square }, { id: "dot", label: "Point", icon: Circle }, { id: "none", label: "Sans", icon: RectangleHorizontal }] as const).map(m => <Button key={m.id} size="sm" variant={(style.marker ?? "square") === m.id ? "secondary" : "outline"} aria-pressed={(style.marker ?? "square") === m.id} onClick={() => patchStyle({ marker: m.id })}><m.icon className="mr-1 h-3 w-3" />{m.label}</Button>)}</div>
      <RangeControl label="Arrondi" value={style.radius ?? 6} max={100} onChange={radius => patchStyle({ radius })} />
      <RangeControl label="Marge intérieure" value={style.padding ?? 14} max={80} onChange={padding => patchStyle({ padding })} />
      <RangeControl label="Épaisseur de bordure" value={style.borderWidth ?? 1} max={12} onChange={borderWidth => patchStyle({ borderWidth })} />
      <RangeControl label="Opacité" value={(style.opacity ?? 1)*100} max={100} unit="%" onChange={opacity => patchStyle({ opacity: opacity / 100 })} />
      <RangeControl label="Ombre" value={(item.shadow ?? 0)*100} max={100} unit="%" onChange={shadow => patch({ shadow: shadow / 100 })} />
    </section>
    <section className="space-y-3 border-t border-border/50 pt-4"><h4 className="flex items-center gap-2 text-xs font-semibold"><Type className="h-4 w-4 text-primary" />Typographie</h4><label className="block text-xs text-muted-foreground">Police<select className="mt-2 w-full rounded-lg border border-border bg-background p-2 text-foreground" value={item.fontId} onChange={e => patch({ fontId: e.target.value })}>{THUMBNAIL_FONTS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}</select></label>
      <div className="flex flex-wrap gap-1">{([{ id: "left", label: "Aligner à gauche", icon: AlignLeft }, { id: "center", label: "Centrer le libellé", icon: AlignCenter }, { id: "right", label: "Aligner à droite", icon: AlignRight }] as const).map(a => <Button key={a.id} size="icon" variant={item.align === a.id ? "secondary" : "ghost"} aria-label={a.label} title={a.label} aria-pressed={item.align === a.id} onClick={() => patch({ align: a.id })}><a.icon className="h-4 w-4" /></Button>)}<Button size="icon" variant={item.uppercase ? "secondary" : "ghost"} aria-label="Majuscules" title="Majuscules" aria-pressed={item.uppercase} onClick={() => patch({ uppercase: !item.uppercase })}><CaseUpper className="h-4 w-4" /></Button><Button size="icon" variant={item.italic ? "secondary" : "ghost"} aria-label="Italique" title="Italique" aria-pressed={item.italic} onClick={() => patch({ italic: !item.italic })}><Italic className="h-4 w-4" /></Button></div>
      <RangeControl label="Taille du texte" value={item.sizeScale} min={.5} max={2.4} step={.02} unit="×" onChange={sizeScale => patch({ sizeScale })} />
      <RangeControl label="Espacement des lettres" value={style.tracking ?? .12} min={0} max={.5} step={.01} unit="em" onChange={tracking => patchStyle({ tracking })} />
    </section>
    <Button variant="ghost" size="sm" onClick={() => patch({ badgeStyle: undefined, color: preset.fg, fontId: "montserrat", align: "left", italic: false, uppercase: true, sizeScale: 1, shadow: 0 })}><RotateCcw className="mr-2 h-3.5 w-3.5" />Réinitialiser le style</Button>
  </div>
}
