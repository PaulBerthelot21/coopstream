"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { ArrowLeft, Eye, MousePointer2 } from "lucide-react"

export type StudioMode = "edit" | "preview"

export function StudioHeader({ title, section, status, children }: { title: string; section: string; status: string; children: ReactNode }) {
  return <header className="flex flex-wrap items-center justify-between gap-4">
    <div className="flex items-center gap-4"><Link href="/studio" aria-label="Retour au Studio" className="cs-btn cs-btn-icon cs-btn-sm"><ArrowLeft className="size-4" strokeWidth={1.5} /></Link><div><p className="cs-kicker">Studio / {section}</p><h1 className="cs-title" style={{ fontSize: 28, margin: "4px 0 0" }}>{title}</h1></div></div>
    <div className="flex flex-wrap items-center gap-2"><span role="status" className="cs-mono cs-mute mr-3 hidden text-xs xl:block">{status}</span>{children}</div>
  </header>
}

export function StudioModeSwitch({ value, onChange }: { value: StudioMode; onChange: (mode: StudioMode) => void }) {
  return <div role="group" aria-label="Mode de l’éditeur" className="inline-flex rounded-lg border border-[var(--cs-line)] bg-[rgb(28_20_14_/_4%)] p-1">{([['edit', 'Édition', MousePointer2], ['preview', 'Aperçu', Eye]] as const).map(([mode, label, Icon]) => <button key={mode} type="button" aria-pressed={value === mode} onClick={() => onChange(mode)} className={`inline-flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium ${value === mode ? "bg-[var(--cs-sheet)] text-[var(--cs-ink)]" : "text-[var(--cs-mute)]"}`}><Icon className="size-4" strokeWidth={1.5} />{label}</button>)}</div>
}
