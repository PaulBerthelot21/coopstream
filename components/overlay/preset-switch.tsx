"use client"

import Image from "next/image"
import { Monitor } from "lucide-react"
import { useOverlayPreset } from "./overlay-preset-provider"

export function PresetSwitch() {
  const { preset, selectPreset } = useOverlayPreset()
  return <div role="group" aria-label="Preset actif" className="flex shrink-0 items-center gap-1 rounded-lg border border-border bg-muted/40 p-1">
    {(["default", "lecalme-rebrand"] as const).map(id => {
      const selected = preset === id
      const label = id === "default" ? "Par défaut" : "Bryan / LeCalme"
      return <button key={id} type="button" aria-pressed={selected} aria-label={label} title={label} onClick={() => selectPreset(id)} className={`flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-2 focus-visible:outline-primary ${selected ? "bg-background text-foreground" : "text-muted-foreground hover:bg-background/70 hover:text-foreground"}`}>
        {id === "default" ? <Monitor className="size-4" strokeWidth={1.5} /> : <Image src="/overlays/lecalme-rebrand/chibi-goal.png" width={16} height={16} alt="" className="size-4 object-contain" />}
        <span className="hidden lg:inline">{label}</span>
      </button>
    })}
  </div>
}
