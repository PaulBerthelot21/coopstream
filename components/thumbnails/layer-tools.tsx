"use client"

import { AlignHorizontalJustifyCenter, AlignVerticalJustifyCenter, ArrowDown, ArrowUp, Copy, ImagePlus, Layers, Lock, LockOpen, Eye, EyeOff, Trash2, Type } from "lucide-react"
import { useRef, type Dispatch, type SetStateAction } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { foregroundOrder, selectedLayer } from "@/lib/thumbnails/layers"
import { isImageLayerId, type ThumbnailEditorState } from "@/lib/thumbnails"

type Props = { state: ThumbnailEditorState; setState: Dispatch<SetStateAction<ThumbnailEditorState>>; selected: string | null; onSelect: (id: string | null) => void }

export function ImageImport({ setState, onSelect }: Pick<Props, "setState" | "onSelect">) {
  const input = useRef<HTMLInputElement>(null)
  return <><Button variant="secondary" size="sm" onClick={() => input.current?.click()}><ImagePlus className="mr-2 h-4 w-4" />Image</Button><input ref={input} type="file" accept="image/*" multiple className="hidden" aria-label="Ajouter des images libres" onChange={async event => {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ""
    for (const file of files) {
      if (!file.type.startsWith("image/") || file.size > 15 * 1024 * 1024) { toast.error("Choisis une image de moins de 15 Mo"); continue }
      try {
        const url = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(file) })
        await new Promise<void>((resolve, reject) => { const image = new window.Image(); image.onload = () => resolve(); image.onerror = reject; image.src = url })
        const id = `image-${crypto.randomUUID()}`
        setState(prev => ({ ...prev, images: [...(prev.images ?? []), { id, name: file.name, url, fit: "contain", rect: { x: .25, y: .2, w: .5, h: .6 }, visible: true, locked: false }], layerOrder: [...foregroundOrder(prev), id] }))
        onSelect(id)
      } catch { toast.error(`Image illisible : ${file.name}`) }
    }
  }} /></>
}

export function LayerTools({ state, setState, selected, onSelect }: Props) {
  const layer = selectedLayer(state, selected)
  const image = state.images?.find(i => i.id === selected)
  const text = state.texts.find(t => t.id === selected)
  const name = image?.name ?? text?.text ?? (selected === "background" ? "Fond" : selected === "head" ? "Sujet" : "Élément")
  const order = foregroundOrder(state)
  const index = order.indexOf(selected ?? "")
  const update = (partial: Partial<NonNullable<typeof layer>>) => setState(prev => {
    if (!selected) return prev
    if (isImageLayerId(selected)) return { ...prev, layers: { ...prev.layers, [selected]: { ...prev.layers[selected], ...partial } } }
    return { ...prev, images: prev.images?.map(i => i.id === selected ? { ...i, ...partial } : i), texts: prev.texts.map(t => t.id === selected ? { ...t, ...partial } : t) }
  })
  const reorder = (direction: number) => setState(prev => { const ids = foregroundOrder(prev); const i = ids.indexOf(selected!); const j = i + direction; if (i < 0 || j < 0 || j >= ids.length) return prev; [ids[i], ids[j]] = [ids[j], ids[i]]; return { ...prev, layerOrder: ids } })
  const duplicate = () => {
    if (!layer || !selected) return
    const url = image?.url ?? (selected === "background" ? state.backgroundUrl : selected === "head" ? state.headUrl : state.propUrl)
    if (!text && !url) return
    const id = `copy-${crypto.randomUUID()}`
    const rect = { ...layer.rect, x: layer.rect.x + .025, y: layer.rect.y + .025 }
    setState(prev => text ? { ...prev, texts: [...prev.texts, { ...text, id, rect, locked: false }], layerOrder: [...foregroundOrder(prev), id] } : { ...prev, images: [...(prev.images ?? []), { ...layer, id, name: `${name} · copie`, url: url!, fit: image?.fit ?? (selected === "head" ? prev.headFit : selected === "prop" ? prev.propFit : "cover"), rect, locked: false }], layerOrder: [...foregroundOrder(prev), id] })
    onSelect(id)
  }
  return <section aria-label="Outils de sélection" className="space-y-3">
    <p className="truncate text-xs font-semibold">{layer ? name : "Sélectionne un élément"}</p>
    {layer ? <><div className="grid grid-cols-2 gap-2">
      <Button size="sm" variant="outline" disabled={layer.locked} onClick={() => update({ rect: { ...layer.rect, x: (1-layer.rect.w)/2 } })}><AlignHorizontalJustifyCenter className="mr-2 h-4 w-4" />Centrer H</Button>
      <Button size="sm" variant="outline" disabled={layer.locked} onClick={() => update({ rect: { ...layer.rect, y: (1-layer.rect.h)/2 } })}><AlignVerticalJustifyCenter className="mr-2 h-4 w-4" />Centrer V</Button>
      <Button size="sm" variant="outline" disabled={layer.locked || index < 0 || index === order.length-1} onClick={() => reorder(1)}><ArrowUp className="mr-2 h-4 w-4" />Avancer</Button>
      <Button size="sm" variant="outline" disabled={layer.locked || index <= 0} onClick={() => reorder(-1)}><ArrowDown className="mr-2 h-4 w-4" />Reculer</Button>
    </div><div className="flex flex-wrap gap-1">
      <Button size="sm" variant="ghost" onClick={duplicate}><Copy className="mr-1 h-4 w-4" />Dupliquer</Button>
      <Button size="icon" variant="ghost" aria-label="Verrouiller ou déverrouiller" title="Verrouillage" onClick={() => update({ locked: !layer.locked })}>{layer.locked ? <Lock className="h-4 w-4" /> : <LockOpen className="h-4 w-4" />}</Button>
      <Button size="icon" variant="ghost" aria-label="Afficher ou masquer" title="Visibilité" onClick={() => update({ visible: !layer.visible })}>{layer.visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}</Button>
      {(image || text) && <Button size="icon" variant="ghost" className="text-destructive" disabled={layer.locked} aria-label="Supprimer la sélection" title="Supprimer" onClick={() => { setState(prev => ({ ...prev, images: prev.images?.filter(i => i.id !== selected), texts: prev.texts.filter(t => t.id !== selected), layerOrder: foregroundOrder(prev).filter(id => id !== selected) })); onSelect(null) }}><Trash2 className="h-4 w-4" /></Button>}
    </div>{image && <label className="flex items-center justify-between text-xs">Cadrage<select className="rounded-lg border border-border bg-background p-2" value={image.fit} disabled={layer.locked} onChange={event => { const fit = event.target.value as "contain" | "cover"; setState(prev => ({ ...prev, images: prev.images?.map(i => i.id === selected ? { ...i, fit } : i) })) }}><option value="contain">Image entière</option><option value="cover">Remplir le cadre</option></select></label>}</> : <p className="text-xs leading-relaxed text-muted-foreground">Clique sur la miniature ou choisis un calque pour le personnaliser.</p>}
  </section>
}

export function CompositionLayers({ state, selected, onSelect }: Omit<Props, "setState">) {
  return <section className="space-y-2"><p className="flex items-center gap-2 text-xs font-semibold"><Layers className="h-4 w-4 text-primary" />Composition · avant vers arrière</p>{[...foregroundOrder(state)].reverse().map(id => {
    const layer = selectedLayer(state, id)!
    const image = state.images?.find(i => i.id === id)
    const text = state.texts.find(t => t.id === id)
    return <button type="button" key={id} aria-pressed={selected === id} onClick={() => onSelect(id)} className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs ${selected === id ? "border-primary/50 bg-primary/10 text-primary" : "border-border/50 hover:bg-muted/50"}`}>
      {text ? <Type className="h-4 w-4 shrink-0" /> : <ImagePlus className="h-4 w-4 shrink-0" />}<span className="min-w-0 flex-1 truncate">{image?.name ?? text?.text ?? (id === "head" ? "Sujet" : "Élément")}</span>{!layer.visible && <EyeOff className="h-3.5 w-3.5" />}{layer.locked && <Lock className="h-3.5 w-3.5" />}
    </button>
  })}</section>
}
