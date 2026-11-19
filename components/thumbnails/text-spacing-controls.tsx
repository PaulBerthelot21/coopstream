"use client"

import { AlignEndVertical, AlignStartVertical, AlignVerticalJustifyCenter, MoveVertical, RotateCcw, WrapText } from "lucide-react"
import { Button } from "@/components/ui/button"
import { RangeControl } from "./badge-controls"
import type { TextItem } from "@/lib/thumbnails"

export function TextSpacingControls({ item, onChange }: { item: TextItem; onChange: (next: TextItem) => void }) {
  const patch = (partial: Partial<TextItem>) => onChange({ ...item, verticalAlign: item.verticalAlign ?? "center", ...partial })
  return <section className="space-y-4 rounded-xl border border-border/60 bg-background/30 p-3" aria-label="Espacement du texte">
    <div className="flex items-center justify-between"><h4 className="flex items-center gap-2 text-xs font-semibold"><MoveVertical className="h-4 w-4 text-primary" />Position et espacement</h4><Button size="icon" variant="ghost" className="h-7 w-7" aria-label="Réinitialiser les espacements" title="Réinitialiser les espacements" onClick={() => onChange({ ...item, verticalAlign: "center", paddingTop: 0, paddingBottom: 0, paddingX: 0, lineHeight: undefined, letterSpacing: undefined })}><RotateCcw className="h-3.5 w-3.5" /></Button></div>
    <div className="grid grid-cols-3 gap-1">{([{ id: "top", label: "Haut", icon: AlignStartVertical }, { id: "center", label: "Milieu", icon: AlignVerticalJustifyCenter }, { id: "bottom", label: "Bas", icon: AlignEndVertical }] as const).map(a => <Button key={a.id} size="sm" variant={(item.verticalAlign ?? "center") === a.id ? "secondary" : "outline"} aria-pressed={(item.verticalAlign ?? "center") === a.id} onClick={() => patch({ verticalAlign: a.id })}><a.icon className="mr-1 h-3.5 w-3.5" />{a.label}</Button>)}</div>
    <RangeControl label="Marge au-dessus" value={item.paddingTop ?? 0} max={160} onChange={paddingTop => patch({ paddingTop })} />
    <RangeControl label="Marge en dessous" value={item.paddingBottom ?? 0} max={160} onChange={paddingBottom => patch({ paddingBottom })} />
    <RangeControl label="Marges gauche et droite" value={item.paddingX ?? 0} max={160} onChange={paddingX => patch({ paddingX })} />
    <RangeControl label="Interligne" value={item.lineHeight ?? (item.fillMode === "outline" ? .82 : 1)} min={.6} max={2} step={.02} unit="×" onChange={lineHeight => patch({ lineHeight })} />
    <RangeControl label="Espacement des lettres" value={item.letterSpacing ?? (item.tightTracking ? -4 : 0)} min={-12} max={24} step={.5} onChange={letterSpacing => patch({ letterSpacing })} />
    <p className="flex gap-2 text-[11px] leading-relaxed text-muted-foreground"><WrapText className="mt-0.5 h-3.5 w-3.5 shrink-0" />Entrée ajoute une ligne. Les marges s’appliquent à l’intérieur du cadre ; agrandis-le si le texte dépasse.</p>
  </section>
}
