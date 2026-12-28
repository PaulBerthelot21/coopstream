"use client"

import * as React from "react"
import { toast } from "sonner"

import { OverlayFollowerGoal } from "@/components/overlay/overlay-follower-goal"
import { useOverlayPreset } from "@/components/overlay/overlay-preset-provider"
import { CsButton } from "@/components/ds/button"
import { CsField, CsInput } from "@/components/ds/forms"
import { CsModal } from "@/components/ds/overlays"
import { CsLoading } from "@/components/ds/loading"
import { CHANNEL_STORAGE_KEY } from "@/lib/appearance"

type RoomResponse = {
  followerGoalTitle?: string | null
  followerGoalTarget?: number | null
  followerGoalUnit?: string | null
}

export function FollowerGoalAdminPanel() {
  const { preset, ready } = useOverlayPreset()
  const [coopstreamKey, setCoopstreamKey] = React.useState("")
  const [channel, setChannel] = React.useState("")
  const [title, setTitle] = React.useState("")
  const [target, setTarget] = React.useState("")
  const [unit, setUnit] = React.useState("followers")
  const [followersTotal, setFollowersTotal] = React.useState<number | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [saving, setSaving] = React.useState(false)
  const [editing, setEditing] = React.useState(false)
  const [draftTitle, setDraftTitle] = React.useState("")
  const [draftTarget, setDraftTarget] = React.useState("")
  const [draftUnit, setDraftUnit] = React.useState("followers")

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch("/api/coopstream/rooms/me", { cache: "no-store" })
      if (!res.ok) return
      const data = (await res.json()) as { coopstreamKey?: string }
      const key = data.coopstreamKey?.trim() ?? ""
      setCoopstreamKey(key)
      if (!key) return

      const roomRes = await fetch(`/api/coopstream/rooms/${encodeURIComponent(key)}`, {
        cache: "no-store",
      })
      if (!roomRes.ok) return
      const room = (await roomRes.json()) as RoomResponse
      setTitle(room.followerGoalTitle ?? "")
      const targetValue = room.followerGoalTarget
      setTarget(
        typeof targetValue === "number" && Number.isFinite(targetValue)
          ? String(targetValue)
          : "",
      )
      setUnit(room.followerGoalUnit ?? "followers")
    } catch {
      toast.error("Impossible de charger l’objectif followers.")
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    try {
      setChannel(window.localStorage.getItem(CHANNEL_STORAGE_KEY)?.trim() ?? "")
    } catch {
      setChannel("")
    }
    void load()
  }, [load])

  React.useEffect(() => {
    if (!channel) {
      setFollowersTotal(null)
      return
    }
    let alive = true
    const readTotal = async () => {
      try {
        const qp = new URLSearchParams({ channel })
        if (coopstreamKey) qp.set("coopstreamKey", coopstreamKey)
        const res = await fetch(`/api/twitch/last-follower?${qp.toString()}`, {
          cache: "no-store",
        })
        if (!res.ok || !alive) {
          if (alive) setFollowersTotal(null)
          return
        }
        const data = (await res.json()) as { total?: number }
        if (!alive) return
        setFollowersTotal(
          typeof data.total === "number" && Number.isFinite(data.total) ? data.total : null,
        )
      } catch {
        if (alive) setFollowersTotal(null)
      }
    }
    void readTotal()
    return () => {
      alive = false
    }
  }, [channel, coopstreamKey])

  const parsedTarget = target.trim() ? Number(target) : NaN
  const hasTarget = Number.isFinite(parsedTarget)
  const progress =
    hasTarget && followersTotal != null && parsedTarget > 0
      ? Math.max(0, Math.min(100, (followersTotal / parsedTarget) * 100))
      : null

  const openEdit = () => {
    setDraftTitle(title)
    setDraftTarget(target)
    setDraftUnit(unit)
    setEditing(true)
  }

  const save = async () => {
    const trimmedTitle = draftTitle.trim()
    const nextTarget = draftTarget.trim() ? Number(draftTarget) : NaN
    if (!trimmedTitle) {
      toast.error("Titre requis.")
      return
    }
    if (!Number.isFinite(nextTarget) || nextTarget < 0) {
      toast.error("Nombre à atteindre invalide.")
      return
    }
    if (!coopstreamKey) return
    setSaving(true)
    try {
      const res = await fetch(
        `/api/coopstream/rooms/${encodeURIComponent(coopstreamKey)}/events`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "UPSERT_FOLLOWER_GOAL",
            payload: {
              title: trimmedTitle,
              target: nextTarget,
              unit: draftUnit.trim() || undefined,
            },
          }),
        },
      )
      if (!res.ok) {
        toast.error("Impossible de sauvegarder l’objectif followers.")
        return
      }
      setTitle(trimmedTitle)
      setTarget(String(nextTarget))
      setUnit(draftUnit.trim() || "followers")
      setEditing(false)
      toast.success("Objectif followers sauvegardé.")
    } catch {
      toast.error("Impossible de sauvegarder l’objectif followers.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="cs-goal-board" aria-label="Objectif followers">
      <div className="cs-goal-copy">
        {loading ? (
          <CsLoading label="Chargement de l’objectif" variant="block" />
        ) : title || hasTarget ? (
          <>
            <p className="cs-kicker">Objectif actuel</p>
            <h2 className="cs-display" style={{ fontSize: 28, margin: "6px 0 10px" }}>
              {title || "Sans titre"}
            </h2>
            <p className="cs-goal-target">
              {followersTotal != null ? followersTotal.toLocaleString("fr-FR") : "—"}
              <span> / {hasTarget ? parsedTarget.toLocaleString("fr-FR") : "—"} {unit}</span>
            </p>
            {progress != null ? (
              <div className="cs-goal-bar" aria-hidden="true">
                <span style={{ width: `${progress.toFixed(0)}%` }} />
              </div>
            ) : (
              <p className="cs-mute">
                Progression indisponible tant que le total Twitch n’est pas lu.
              </p>
            )}
          </>
        ) : (
          <>
            <p className="cs-kicker">Objectif actuel</p>
            <h2 className="cs-display" style={{ fontSize: 28, margin: "6px 0 10px" }}>
              Aucun objectif
            </h2>
            <p className="cs-mute">Définis un texte et une cible pour l’overlay.</p>
          </>
        )}
        <div className="cs-row" style={{ marginTop: 16 }}>
          <CsButton size="sm" onClick={openEdit} disabled={loading || !coopstreamKey}>
            Modifier
          </CsButton>
        </div>
      </div>

      <div className="cs-anim-preview" aria-label="Aperçu de l’overlay objectif">
        {(!ready || (loading && !coopstreamKey)) ? (
          <CsLoading label="Chargement de l’aperçu" variant="block" />
        ) : (
          <>
            <p className="cs-kicker">Aperçu overlay</p>
            <div className="cs-anim-preview-stage" data-preset={preset}>
              {coopstreamKey ? (
                <div
                  className={
                    preset === "lecalme-rebrand"
                      ? "cs-anim-preview-goal is-rebrand"
                      : "cs-anim-preview-goal"
                  }
                >
                  <OverlayFollowerGoal
                    key={preset}
                    channel={channel || undefined}
                    coopstreamKey={coopstreamKey}
                    preset={preset}
                  />
                </div>
              ) : (
                <p className="cs-mute">Connecte une room pour prévisualiser l’overlay.</p>
              )}
            </div>
          </>
        )}
      </div>

      <CsModal open={editing} title="Modifier l’objectif" onClose={() => setEditing(false)}>
        <div className="cs-program-form">
          <CsField label="Texte à afficher">
            <CsInput value={draftTitle} onChange={(e) => setDraftTitle(e.target.value)} />
          </CsField>
          <CsField label="Nombre à atteindre">
            <CsInput
              inputMode="numeric"
              value={draftTarget}
              onChange={(e) => setDraftTarget(e.target.value)}
            />
          </CsField>
          <CsField label="Unité">
            <CsInput value={draftUnit} onChange={(e) => setDraftUnit(e.target.value)} />
          </CsField>
          <CsButton size="sm" disabled={saving} onClick={() => void save()}>
            {saving ? "Sauvegarde…" : "Enregistrer"}
          </CsButton>
        </div>
      </CsModal>
    </section>
  )
}
