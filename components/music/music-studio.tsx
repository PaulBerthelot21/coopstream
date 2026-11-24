"use client"

import * as React from "react"
import { Copy, Headphones, ListMusic, LoaderCircle, Music2, Pause, Play, Plus, Radio, Repeat, Shuffle, SkipBack, SkipForward, Trash2, Volume2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { MusicCard } from "./music-card"
import type { MusicLibrary } from "@/lib/music/types"

export function MusicStudio() {
  const [library, setLibrary] = React.useState<MusicLibrary | null>(null)
  const [error, setError] = React.useState("")
  const [origin, setOrigin] = React.useState("")
  const [uploading, setUploading] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const [draftVolume, setDraftVolume] = React.useState<number | null>(null)
  const fileInput = React.useRef<HTMLInputElement>(null)
  React.useEffect(() => {
    setOrigin(window.location.origin)
    let active = true
    let timer: ReturnType<typeof setTimeout>
    const poll = async () => {
      try {
        const response = await fetch("/api/music", { cache: "no-store", signal: AbortSignal.timeout(5000) })
        if (!response.ok) throw new Error(response.status === 401 ? "Connecte-toi pour accéder à ta musique." : "Le lecteur est indisponible. Vérifie que le serveur de l’outil est démarré.")
        const data = await response.json() as MusicLibrary
        if (active) { setLibrary(data); setError("") }
      } catch (err) { if (active) setError(err instanceof Error ? err.message : "Connexion indisponible") }
      if (active) timer = setTimeout(poll, 1500)
    }
    void poll()
    return () => { active = false; clearTimeout(timer) }
  }, [])
  const command = async (action: string, extra: Record<string, unknown> = {}) => {
    setBusy(true)
    try {
      const response = await fetch("/api/music", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...extra }) })
      if (!response.ok) throw new Error()
      setLibrary(await response.json())
    } catch { toast.error("Impossible de modifier la lecture") } finally { setBusy(false) }
  }
  const importFiles = async (files: File[]) => {
    setUploading(true)
    for (const file of files) {
      if (file.size > 100 * 1024 * 1024) { toast.error(`${file.name} : 100 Mo maximum`); continue }
      const extension = file.name.split(".").pop()?.toLowerCase()
      const mime = file.type || ({ mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg", m4a: "audio/mp4", aac: "audio/aac", flac: "audio/flac" } as Record<string, string>)[extension ?? ""]
      if (!mime?.startsWith("audio/")) { toast.error(`${file.name} : choisis un fichier audio`); continue }
      try {
        const response = await fetch("/api/music", { method: "POST", headers: { "Content-Type": mime, "X-File-Name": encodeURIComponent(file.name) }, body: file })
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || "Import impossible")
        setLibrary(data)
        toast.success(`${file.name} ajouté`)
      } catch (err) { toast.error(err instanceof Error ? err.message : "Import impossible") }
    }
    setUploading(false)
  }
  const connected = Boolean(library?.player && Date.now() - library.player.seen < 6000)
  const current = library?.tracks.find(t => t.id === library.currentId)
  const url = library && origin ? `${origin}/overlay-music?key=${library.key}` : ""
  return <div className="space-y-6">
    <header className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[.2em] text-primary">Studio / Musique</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Le son de ton live.</h1><p className="mt-2 text-sm text-muted-foreground">Un fichier ou une playlist, avec le titre affiché automatiquement dans Streamlabs.</p></div><Button disabled={uploading || !library} onClick={() => fileInput.current?.click()}>{uploading ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}{uploading ? "Import en cours…" : "Ajouter des musiques"}</Button><input ref={fileInput} className="hidden" type="file" multiple accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac" aria-label="Importer des musiques" onChange={event => { const files = Array.from(event.target.files ?? []); event.target.value = ""; void importFiles(files) }} /></header>
    {error && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm">{error}</p>}
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-5"><section className="rounded-2xl border border-border/60 bg-card/60 p-6"><div className="flex gap-4"><div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-primary/10"><Headphones className="h-8 w-8 text-primary" /></div><div className="min-w-0"><p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">{connected && library?.player?.status === "playing" && library.playing ? "En écoute dans Streamlabs" : "Sélection actuelle"}</p><h2 className="mt-1 break-words text-xl font-bold">{current?.title ?? "Ta prochaine ambiance"}</h2><p className="mt-1 text-sm text-muted-foreground">{current?.artist || "Ajoute tes fichiers et personnalise leur titre ci-dessous."}</p></div></div>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2"><Button size="icon" variant="ghost" aria-label="Morceau précédent" disabled={busy || !current} onClick={() => void command("previous")}><SkipBack className="h-5 w-5" /></Button><Button size="lg" disabled={busy || !current} onClick={() => void command(library?.playing ? "pause" : "play")}>{library?.playing ? <Pause className="mr-2 h-5 w-5" /> : <Play className="mr-2 h-5 w-5" />}{library?.playing ? "Pause" : "Lancer la musique"}</Button><Button size="icon" variant="ghost" aria-label="Morceau suivant" disabled={busy || !current} onClick={() => void command("next")}><SkipForward className="h-5 w-5" /></Button></div>
        <div className="mt-5 flex flex-wrap items-center gap-3"><Button size="sm" variant={library?.shuffle ? "secondary" : "ghost"} aria-pressed={library?.shuffle ?? false} disabled={!library || busy} onClick={() => void command("shuffle", { value: !library?.shuffle })}><Shuffle className="mr-2 h-4 w-4" />Aléatoire</Button><Button size="sm" variant={library?.repeat ? "secondary" : "ghost"} aria-pressed={library?.repeat ?? false} disabled={!library || busy} onClick={() => void command("repeat", { value: !library?.repeat })}><Repeat className="mr-2 h-4 w-4" />Boucle</Button><label className="ml-auto flex items-center gap-2 text-xs"><Volume2 className="h-4 w-4 text-muted-foreground" /><span>Volume</span><input aria-label="Volume de la musique" type="range" min={0} max={100} value={draftVolume ?? Math.round((library?.volume ?? .5) * 100)} disabled={!library || busy} onChange={e => setDraftVolume(Number(e.target.value))} onPointerUp={e => void command("volume", { value: Number(e.currentTarget.value) / 100 }).finally(() => setDraftVolume(null))} onKeyUp={e => void command("volume", { value: Number(e.currentTarget.value) / 100 }).finally(() => setDraftVolume(null))} className="w-24 accent-primary" /></label></div>
        {library?.playing && !connected && <p role="status" className="mt-4 text-sm text-amber-500">Lecture en attente : ajoute ou active la source navigateur dans Streamlabs.</p>}
        {connected && library?.player?.status === "error" && <p role="alert" className="mt-4 text-sm text-destructive">Streamlabs n’a pas pu lire ce fichier. Essaie un MP3 ou WAV, puis relance la lecture. Si la source affiche « Activer le son », ouvre « Interagir » sur la source navigateur dans Streamlabs et clique sur ce bouton.</p>}
      </section>
      <section className="rounded-2xl border border-border/60 bg-card/60 p-5"><h2 className="mb-4 flex items-center gap-2 font-semibold"><ListMusic className="h-4 w-4 text-primary" />Ta playlist <span className="ml-auto text-xs text-muted-foreground">{library?.tracks.length ?? 0} morceau(x)</span></h2>{!library?.tracks.length ? <button type="button" disabled={!library || uploading} onClick={() => fileInput.current?.click()} className="flex min-h-44 w-full flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-primary/30 bg-primary/5 p-6 text-center"><Music2 className="h-8 w-8 text-primary/60" /><span className="text-sm">Ajoute ton premier morceau</span><span className="text-xs text-muted-foreground">MP3, WAV, M4A, OGG, AAC, FLAC · 100 Mo par fichier</span></button> : <div className="space-y-2">{library.tracks.map((track, index) => <div key={track.id} className={`flex items-center gap-3 rounded-xl border p-3 ${track.id === library.currentId ? "border-primary/40 bg-primary/5" : "border-border/50"}`}><Button size="icon" variant="ghost" disabled={busy} aria-label={`Lire ${track.title}`} onClick={() => void command("select", { id: track.id })}><Play className="h-4 w-4" /></Button><span className="text-xs tabular-nums text-muted-foreground">{String(index + 1).padStart(2, "0")}</span><div className="min-w-0 flex-1 space-y-1"><Input key={`${track.id}-title-${track.title}`} defaultValue={track.title} aria-label={`Titre du morceau ${index + 1}`} onBlur={e => { if (e.target.value !== track.title) void command("rename", { id: track.id, title: e.target.value }) }} className="h-8 border-transparent bg-transparent font-semibold shadow-none hover:border-border" /><Input key={`${track.id}-artist-${track.artist}`} defaultValue={track.artist} placeholder="Artiste (facultatif)" aria-label={`Artiste du morceau ${index + 1}`} onBlur={e => { if (e.target.value !== track.artist) void command("rename", { id: track.id, artist: e.target.value }) }} className="h-7 border-transparent bg-transparent text-xs shadow-none hover:border-border" /></div><Button size="icon" variant="ghost" disabled={busy} aria-label={`Retirer ${track.title}`} onClick={() => void command("remove", { id: track.id })}><Trash2 className="h-4 w-4 text-muted-foreground" /></Button></div>)}</div>}</section></div>
      <aside className="space-y-5"><section className="space-y-4 rounded-2xl border border-primary/20 bg-primary/5 p-5"><h2 className="flex items-center gap-2 font-semibold"><Radio className="h-4 w-4 text-primary" />Connecter Streamlabs</h2><ol className="list-inside list-decimal space-y-3 text-sm leading-relaxed"><li>Ajoute tes musiques dans la playlist.</li><li>Dans Streamlabs, ajoute une <strong>Source navigateur</strong> et colle ce lien.</li><li>Règle la source sur <strong>480 × 180</strong>, puis lance la musique ici.</li></ol><div className="flex gap-2"><Input aria-label="Lien musique Streamlabs" readOnly value={url} placeholder="Chargement…" onFocus={e => e.target.select()} /><Button size="icon" variant="outline" aria-label="Copier le lien musique" disabled={!url} onClick={() => void navigator.clipboard.writeText(url).then(() => toast.success("Lien copié")).catch(() => toast.error("Sélectionne le lien pour le copier"))}><Copy className="h-4 w-4" /></Button></div><p className="text-xs leading-relaxed text-muted-foreground">Le lien donne accès à ta playlist : garde-le privé. Désactive ton ancienne source média pour éviter deux musiques à la fois. Réutilise la même source navigateur dans tes scènes.</p><p className="flex items-center gap-2 text-xs"><span className={`h-2 w-2 rounded-full ${connected ? "bg-emerald-500" : "bg-amber-500"}`} />{connected ? "Lecteur Streamlabs connecté" : "En attente de la source navigateur"}</p></section>
      <section className="space-y-3 rounded-2xl border border-border/60 bg-card/60 p-5"><h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Aperçu de la carte</h2><MusicCard title={current?.title || "Nom du morceau"} artist={current?.artist} position={connected ? library?.player?.position : 0} duration={connected ? library?.player?.duration : 0} playing={connected && library?.player?.status === "playing"} /><p className="text-xs leading-relaxed text-muted-foreground">La carte apparaît pendant la lecture et disparaît en pause ou à l’arrêt. Le compteur et la barre suivent le temps réel du lecteur Streamlabs. Cet aperçu reste silencieux.</p></section>
      <p className="text-xs leading-relaxed text-muted-foreground">Les fichiers sont copiés sur le serveur de l’outil. Laisse-le démarré pendant ton live. Tu peux ajouter d’autres morceaux plus tard.</p></aside>
    </div>
  </div>
}
