"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { ArrowLeft, Eye, MousePointer2 } from "lucide-react"

export type StudioMode = "edit" | "preview"

export function StudioHeader({ title, section, status, children }: { title: string; section: string; status: string; children: ReactNode }) {
  return <header className="flex flex-wrap items-center justify-between gap-4">
    <div className="flex items-center gap-4"><Link href="/studio" aria-label="Retour au Studio" className="rounded-lg border border-border p-2 text-muted-foreground hover:bg-muted"><ArrowLeft className="size-4" strokeWidth={1.5} /></Link><div><p className="text-xs text-muted-foreground">Studio / {section}</p><h1 className="text-xl font-medium tracking-tight">{title}</h1></div></div>
    <div className="flex flex-wrap items-center gap-2"><span role="status" className="mr-3 hidden font-mono text-xs text-muted-foreground xl:block">{status}</span>{children}</div>
  </header>
}

export function StudioModeSwitch({ value, onChange }: { value: StudioMode; onChange: (mode: StudioMode) => void }) {
  return <div role="group" aria-label="Mode de l’éditeur" className="inline-flex rounded-lg border border-border bg-muted/40 p-1">{([['edit', 'Édition', MousePointer2], ['preview', 'Aperçu', Eye]] as const).map(([mode, label, Icon]) => <button key={mode} type="button" aria-pressed={value === mode} onClick={() => onChange(mode)} className={`inline-flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${value === mode ? "bg-background text-foreground" : "text-muted-foreground hover:bg-background/70"}`}><Icon className="size-4" strokeWidth={1.5} />{label}</button>)}</div>
}
