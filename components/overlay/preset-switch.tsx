"use client"

import Image from "next/image"
import { Monitor } from "lucide-react"
import { useOverlayPreset } from "./overlay-preset-provider"

export function PresetSwitch() {
  const { preset, selectPreset } = useOverlayPreset()
  return <div role="group" aria-label="Preset actif" className="flex shrink-0 items-center gap-1 rounded-lg border border-[var(--cs-line)] bg-[rgb(28_20_14_/_4%)] p-1">
    {(["default", "lecalme-rebrand"] as const).map(id => {
      const selected = preset === id
      const label = id === "default" ? "Par défaut" : "Bryan / LeCalme"
      return <button key={id} type="button" aria-pressed={selected} aria-label={label} title={label} onClick={() => selectPreset(id)} className={`flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium ${selected ? "bg-[var(--cs-sheet)] text-[var(--cs-ink)]" : "text-[var(--cs-mute)]"}`}>
        {id === "default" ? <Monitor className="size-4" strokeWidth={1.5} /> : <Image src="/overlays/lecalme-rebrand/chibi-goal.png" width={16} height={16} alt="" className="size-4 object-contain" />}
        <span className="hidden lg:inline">{label}</span>
      </button>
    })}
  </div>
}
