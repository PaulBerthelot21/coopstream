"use client"

import { HypeSwitch } from "@/components/overlay/hype-switch"
import { PresetSwitch } from "@/components/overlay/preset-switch"

export function BroadcastDesk() {
  return (
    <section className="cs-card cs-broadcast-desk" aria-labelledby="broadcast-desk-title">
      <p className="cs-kicker">Diffusion</p>
      <h2 id="broadcast-desk-title" className="cs-title" style={{ fontSize: 20, margin: "6px 0 0" }}>
        Contexte OBS
      </h2>
      <p className="cs-mute" style={{ margin: "6px 0 0" }}>
        Hype et preset restent persistés pour les sources et la régie.
      </p>
      <div className="cs-row" style={{ marginTop: 16 }}>
        <HypeSwitch />
        <PresetSwitch />
      </div>
    </section>
  )
}
