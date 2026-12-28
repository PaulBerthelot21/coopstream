"use client"

import * as React from "react"
import Link from "next/link"
import Image from "next/image"
import { toast } from "sonner"
import { z } from "zod"

import type { Challenge } from "@/lib/types/challenge"
import type { CoopStreamEvent } from "@/lib/types/events"
import { useCoopStreamStore } from "@/lib/store/coopstream"
import { useOverlayPreset } from "@/components/overlay/overlay-preset-provider"
import { CsButton } from "@/components/ds/button"
import { CsField, CsInput } from "@/components/ds/forms"
import { CsModal } from "@/components/ds/overlays"
import { CsLoading } from "@/components/ds/loading"

function newId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID()
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function parseOptionalNumberInput(value: string): number | undefined {
  const normalized = value.trim()
  if (!normalized) return undefined
  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : undefined
}

type Draft = {
  id?: string
  title: string
  reward: string
  target: string
  unit: string
  skinImageUrl: string
}

const EMPTY_DRAFT: Draft = {
  title: "",
  reward: "",
  target: "",
  unit: "kills",
  skinImageUrl: "",
}

export function AdminPanel() {
  const { preset } = useOverlayPreset()
  const challenges = useCoopStreamStore((s) => s.challenges)
  const selectedChallengeId = useCoopStreamStore((s) => s.selectedChallengeId)
  const upsertChallenge = useCoopStreamStore((s) => s.upsertChallenge)
  const deleteChallenge = useCoopStreamStore((s) => s.deleteChallenge)
  const selectChallenge = useCoopStreamStore((s) => s.selectChallenge)
  const updateProgress = useCoopStreamStore((s) => s.updateProgress)

  const [coopstreamKey, setCoopstreamKey] = React.useState("")
  const [hydrating, setHydrating] = React.useState(true)
  const [draft, setDraft] = React.useState<Draft | null>(null)
  const importInputRef = React.useRef<HTMLInputElement | null>(null)

  React.useEffect(() => {
    let alive = true
    const loadKey = async () => {
      try {
        const res = await fetch("/api/coopstream/rooms/me", { cache: "no-store" })
        if (!res.ok) return
        const data = (await res.json()) as { coopstreamKey?: string }
        const key = data?.coopstreamKey?.trim() ?? ""
        if (alive && key) setCoopstreamKey(key)
      } catch {
        // ignore
      } finally {
        if (alive) setHydrating(false)
      }
    }
    void loadKey()
    return () => {
      alive = false
    }
  }, [])

  React.useEffect(() => {
    if (!coopstreamKey) return
    try {
      window.localStorage.setItem("coopstream-last-coopstreamKey", coopstreamKey)
    } catch {
      // ignore
    }
  }, [coopstreamKey])

  React.useEffect(() => {
    if (!coopstreamKey) return
    let alive = true
    const hydrate = async () => {
      try {
        const res = await fetch(`/api/coopstream/rooms/${encodeURIComponent(coopstreamKey)}`, {
          cache: "no-store",
        })
        if (!res.ok) return
        const data = (await res.json()) as {
          challenges?: Challenge[]
          selectedChallengeId?: string | null
          lastRewardText?: string | null
          lastRewardAt?: number | null
        }
        if (!alive) return
        const map = Object.fromEntries((data.challenges ?? []).map((c) => [c.id, c])) as Record<
          string,
          Challenge
        >
        useCoopStreamStore.setState((prev) => ({
          ...prev,
          challenges: map,
          selectedChallengeId: data.selectedChallengeId ?? null,
          lastRewardText: data.lastRewardText ?? null,
          lastRewardAt: data.lastRewardAt ?? null,
        }))
      } catch {
        // ignore
      } finally {
        if (alive) setHydrating(false)
      }
    }
    void hydrate()
    return () => {
      alive = false
    }
  }, [coopstreamKey])

  const postEvent = React.useCallback(
    async (event: CoopStreamEvent) => {
      if (!coopstreamKey) return
      try {
        const res = await fetch(
          `/api/coopstream/rooms/${encodeURIComponent(coopstreamKey)}/events`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(event),
          },
        )
        if (!res.ok) toast.error("Impossible de synchroniser l'overlay.")
      } catch {
        toast.error("Impossible de synchroniser l'overlay.")
      }
    },
    [coopstreamKey],
  )

  const list = React.useMemo(() => {
    return Object.values(challenges).sort((a, b) => {
      if (a.id === selectedChallengeId) return -1
      if (b.id === selectedChallengeId) return 1
      return b.updatedAt - a.updatedAt
    })
  }, [challenges, selectedChallengeId])

  const challengeSchema = z.object({
    id: z.string(),
    title: z.string(),
    description: z.string().optional(),
    reward: z.string().optional(),
    current: z.number().optional(),
    target: z.number().optional(),
    unit: z.string().optional(),
    skinImageUrl: z.string().optional(),
    updatedAt: z.number(),
  })
  const exportSchema = z.object({
    version: z.literal(1),
    exportedAt: z.number(),
    selectedChallengeId: z.string().nullable(),
    challenges: z.array(challengeSchema),
  })

  function exportChallenges() {
    const payload = {
      version: 1 as const,
      exportedAt: Date.now(),
      selectedChallengeId,
      challenges: Object.values(challenges),
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `coopstream-defis-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    toast.success("Export JSON téléchargé")
  }

  async function handleImportFile(file: File) {
    try {
      const parsed = exportSchema.parse(JSON.parse(await file.text()))
      const incoming = Object.fromEntries(parsed.challenges.map((c) => [c.id, c]))
      const prevIds = new Set(Object.keys(challenges))
      const nextIds = new Set(Object.keys(incoming))
      useCoopStreamStore.setState((prev) => ({
        ...prev,
        challenges: incoming,
        selectedChallengeId: parsed.selectedChallengeId,
      }))
      for (const id of prevIds) {
        if (!nextIds.has(id)) await postEvent({ type: "DELETE_CHALLENGE", payload: { id } })
      }
      for (const c of parsed.challenges) {
        await postEvent({ type: "UPSERT_CHALLENGE", payload: { challenge: c } })
      }
      await postEvent({
        type: "SELECT_CHALLENGE",
        payload: { id: parsed.selectedChallengeId },
      })
      toast.success(`Import OK (${parsed.challenges.length} défis)`)
    } catch {
      toast.error("Import impossible: JSON invalide ou format non reconnu")
    } finally {
      if (importInputRef.current) importInputRef.current.value = ""
    }
  }

  function saveDraft() {
    if (!draft) return
    const trimmedTitle = draft.title.trim()
    if (!trimmedTitle) {
      toast.error("Titre requis")
      return
    }
    const existing = draft.id ? challenges[draft.id] : undefined
    const challenge: Challenge = {
      id: draft.id ?? newId(),
      title: trimmedTitle,
      reward: draft.reward.trim() || undefined,
      current: existing?.current ?? 0,
      target:
        draft.target.trim().length === 0
          ? undefined
          : parseOptionalNumberInput(draft.target) ?? existing?.target,
      unit: draft.unit.trim() || undefined,
      skinImageUrl: draft.skinImageUrl.trim() || undefined,
      updatedAt: Date.now(),
    }
    upsertChallenge(challenge)
    void postEvent({ type: "UPSERT_CHALLENGE", payload: { challenge } })
    setDraft(null)
    toast.success(draft.id ? "Défi mis à jour" : "Défi créé")
  }

  function setCurrent(id: string | null) {
    selectChallenge(id)
    void postEvent({ type: "SELECT_CHALLENGE", payload: { id } })
  }

  function bump(c: Challenge, delta: number) {
    const next = Math.max(0, (c.current ?? 0) + delta)
    updateProgress(c.id, next)
    void postEvent({ type: "UPDATE_PROGRESS", payload: { id: c.id, current: next } })
  }

  async function copyOverlayLink() {
    if (!coopstreamKey) {
      toast.error("Aucune coopstreamKey disponible pour copier le lien.")
      return
    }
    const url = new URL("/overlay-defi-carrousel", window.location.origin)
    url.searchParams.set("coopstreamKey", coopstreamKey)
    if (preset !== "default") url.searchParams.set("preset", preset)
    try {
      await navigator.clipboard.writeText(url.toString())
      toast.success("Lien overlay copié")
    } catch {
      toast.error("Impossible de copier le lien. Copie-le manuellement.")
    }
  }

  async function removeAll() {
    const ids = Object.keys(challenges)
    if (ids.length === 0) {
      toast.info("Aucun défi à supprimer.")
      return
    }
    if (!window.confirm("Supprimer tous les défis et désélectionner le défi courant ?")) return
    useCoopStreamStore.setState((prev) => ({
      ...prev,
      challenges: {},
      selectedChallengeId: null,
    }))
    for (const id of ids) {
      await postEvent({ type: "DELETE_CHALLENGE", payload: { id } })
    }
    await postEvent({ type: "SELECT_CHALLENGE", payload: { id: null } })
    toast.success("Tous les défis ont été supprimés.")
  }

  return (
    <section className="cs-defis-board" aria-label="Défis">
      <div className="cs-anim-toolbar">
        <CsButton size="sm" onClick={() => setDraft({ ...EMPTY_DRAFT })} disabled={!coopstreamKey}>
          Nouveau défi
        </CsButton>
        <input
          ref={importInputRef}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) void handleImportFile(file)
          }}
        />
        <CsButton size="sm" variant="secondary" onClick={exportChallenges}>
          Exporter
        </CsButton>
        <CsButton size="sm" variant="secondary" onClick={() => importInputRef.current?.click()}>
          Importer
        </CsButton>
        <CsButton size="sm" variant="secondary" onClick={() => void copyOverlayLink()}>
          Copier l’overlay
        </CsButton>
        <CsButton size="sm" variant="danger" onClick={() => void removeAll()}>
          Tout supprimer
        </CsButton>
        <Link className="cs-mute" href="/admin/streamdeck">
          Stream Deck
        </Link>
      </div>

      {hydrating && list.length === 0 ? (
        <CsLoading label="Chargement des défis" variant="block" />
      ) : list.length === 0 ? (
        <p className="cs-mute">Aucun défi. Crée-en un pour le live.</p>
      ) : (
        <div className="cs-defis-grid">
          {list.map((c) => {
            const selected = c.id === selectedChallengeId
            const current = c.current ?? 0
            const hasTarget = typeof c.target === "number"
            const pct = hasTarget && c.target! > 0 ? Math.max(0, Math.min(100, (current / c.target!) * 100)) : null
            return (
              <article key={c.id} className="cs-defi-card" data-active={selected}>
                <div className="cs-defi-card-top">
                  {c.skinImageUrl ? (
                    <div className="cs-defi-skin">
                      <Image src={c.skinImageUrl} alt="" fill sizes="44px" className="object-contain" />
                    </div>
                  ) : null}
                  <div className="min-w-0">
                    <div className="cs-defi-title">
                      <strong>{c.title}</strong>
                      {selected ? <span className="cs-badge cs-badge-live">Actif</span> : null}
                    </div>
                    {c.reward ? <p className="cs-mute">{c.reward}</p> : null}
                    {hasTarget ? (
                      <p className="cs-defi-progress">
                        {current}/{c.target} {c.unit ?? ""}
                      </p>
                    ) : null}
                  </div>
                </div>
                {pct != null ? (
                  <div className="cs-goal-bar" aria-hidden="true">
                    <span style={{ width: `${pct.toFixed(0)}%` }} />
                  </div>
                ) : null}
                <div className="cs-defi-actions">
                  {hasTarget ? (
                    <CsButton size="sm" onClick={() => bump(c, 1)} aria-label={`+1 ${c.title}`}>
                      +1
                    </CsButton>
                  ) : null}
                  {hasTarget ? (
                    <CsButton size="sm" variant="secondary" onClick={() => bump(c, -1)} aria-label={`-1 ${c.title}`}>
                      −1
                    </CsButton>
                  ) : null}
                  <CsButton
                    size="sm"
                    variant={selected ? "secondary" : "ghost"}
                    onClick={() => setCurrent(selected ? null : c.id)}
                  >
                    {selected ? "Retirer" : "Activer"}
                  </CsButton>
                  <CsButton
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setDraft({
                        id: c.id,
                        title: c.title,
                        reward: c.reward ?? "",
                        target: typeof c.target === "number" ? String(c.target) : "",
                        unit: c.unit ?? "",
                        skinImageUrl: c.skinImageUrl ?? "",
                      })
                    }
                  >
                    Modifier
                  </CsButton>
                  <CsButton
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      deleteChallenge(c.id)
                      void postEvent({ type: "DELETE_CHALLENGE", payload: { id: c.id } })
                      toast.success("Défi supprimé")
                    }}
                  >
                    Supprimer
                  </CsButton>
                </div>
              </article>
            )
          })}
        </div>
      )}

      <CsModal
        open={Boolean(draft)}
        title={draft?.id ? "Modifier le défi" : "Nouveau défi"}
        onClose={() => setDraft(null)}
      >
        {draft ? (
          <div className="cs-program-form">
            <CsField label="Titre">
              <CsInput value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
            </CsField>
            <CsField label="Récompense">
              <CsInput value={draft.reward} onChange={(e) => setDraft({ ...draft, reward: e.target.value })} />
            </CsField>
            <CsField label="Objectif">
              <CsInput
                inputMode="numeric"
                value={draft.target}
                onChange={(e) => setDraft({ ...draft, target: e.target.value })}
              />
            </CsField>
            <CsField label="Unité">
              <CsInput value={draft.unit} onChange={(e) => setDraft({ ...draft, unit: e.target.value })} />
            </CsField>
            <CsField label="Image skin (optionnel)">
              <CsInput
                value={draft.skinImageUrl}
                onChange={(e) => setDraft({ ...draft, skinImageUrl: e.target.value })}
              />
            </CsField>
            <CsButton size="sm" onClick={saveDraft}>
              Enregistrer
            </CsButton>
          </div>
        ) : null}
      </CsModal>
    </section>
  )
}
