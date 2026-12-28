"use client"

import * as React from "react"

import { CsButton } from "@/components/ds/button"
import { CsFooter, CsHeader, CsTabs } from "@/components/ds/chrome"
import { DsBird } from "@/components/ds/ds-bird"
import { CsField, CsInput, CsSelect, CsSlider, CsTextarea, CsToggle } from "@/components/ds/forms"
import { IconBus, IconCut, IconMark, IconTake, IconTally } from "@/components/ds/icons"
import { CsCommand, CsMenu, CsModal, CsToastStack, type CsToast } from "@/components/ds/overlays"
import { CsEmpty, CsErrorState, CsLoading } from "@/components/ds/states"
import {
  CsBone,
  CsDefisSkeleton,
  CsGageSkeleton,
  CsGoalSkeleton,
  CsLoad,
  CsPromoSkeleton,
  CsRegieSkeleton,
  CsWait,
} from "@/components/ds/skeleton"
import { DS_MOTION, DS_PALETTE, DS_SPACE, DS_TYPE } from "@/components/ds/tokens"

const TABS = [
  { id: "avant-apres", label: "Avant / après" },
  { id: "tokens", label: "Tokens" },
  { id: "composants", label: "Composants" },
  { id: "regie", label: "Régie" },
]

export function DesignSystemShowcase() {
  const [tab, setTab] = React.useState("avant-apres")
  const [live, setLive] = React.useState(true)
  const [hype, setHype] = React.useState(false)
  const [gain, setGain] = React.useState(64)
  const [modal, setModal] = React.useState(false)
  const [command, setCommand] = React.useState(false)
  const [menuOpen, setMenuOpen] = React.useState(false)
  const [toasts, setToasts] = React.useState<CsToast[]>([])
  const [title, setTitle] = React.useState("Soirée coop")
  const [invalid, setInvalid] = React.useState(false)

  const pushToast = React.useCallback((toast: Omit<CsToast, "id">) => {
    const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`
    setToasts((current) => [...current, { ...toast, id }])
    window.setTimeout(() => {
      setToasts((current) => current.filter((item) => item.id !== id))
    }, 4200)
  }, [])

  React.useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        setCommand(true)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const scrollTo = (id: string) => {
    setTab(id)
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  return (
    <div className="cs-ds" data-track="cles" id="haut">
      <CsHeader live={live} onCommand={() => setCommand(true)} onMenu={() => setMenuOpen((v) => !v)} />
      {menuOpen ? (
        <div className="cs-wrap" style={{ paddingTop: 10 }}>
          <nav className="cs-nav" aria-label="Navigation design system">
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-current={tab === item.id ? "page" : undefined}
                onClick={() => {
                  scrollTo(item.id)
                  setMenuOpen(false)
                }}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>
      ) : null}

      <main className="cs-wrap">
        <section className="cs-hero">
          <div>
            <p className="cs-kicker">Piste A adoucie · route privée</p>
            <h1 className="cs-display" style={{ fontSize: "clamp(34px, 6vw, 54px)", margin: "8px 0 12px" }}>
              Régie chaleureuse,
              <br />
              tenue moderne.
            </h1>
            <p className="cs-mute" style={{ maxWidth: 480 }}>
              Papier crème, encre de noyer, braise orange. Les clés se pressent encore,
              les cadres se sont tus. L’oiseau tient le perchoir, le reste de l’interface respire.
            </p>
            <div className="cs-row" style={{ marginTop: 18 }}>
              <CsButton onClick={() => scrollTo("regie")}>Voir la régie</CsButton>
              <CsButton variant="secondary" onClick={() => scrollTo("avant-apres")}>Avant / après</CsButton>
              <CsButton variant="ghost" onClick={() => setLive((v) => !v)}>
                {live ? "Couper l’antenne" : "Passer en live"}
              </CsButton>
            </div>
          </div>
          <div className="cs-card cs-card-raised" style={{ justifySelf: "end", width: "min(100%, 420px)" }}>
            <div className="cs-row" style={{ justifyContent: "space-between" }}>
              <span className={live ? "cs-badge cs-badge-live" : "cs-badge cs-badge-off"}>
                {live ? "Live" : "Hors ligne"}
              </span>
              <span className="cs-mono">01:24:08</span>
            </div>
            <div style={{ display: "flex", justifyContent: "center", marginTop: 8 }}>
              <DsBird pixel={4} mood={live ? (hype ? "cheer" : "listen") : "sleep"} />
            </div>
            <p className="cs-mute" style={{ margin: "4px 0 0" }}>
              Un perchoir, un rôle : écouter le live, s’endormir hors antenne.
            </p>
          </div>
        </section>

        <div style={{ marginTop: 12 }}>
          <CsTabs tabs={TABS} value={tab} onChange={scrollTo} />
        </div>

        <section className="cs-section" id="avant-apres">
          <p className="cs-kicker">Piste A retenue</p>
          <h2 className="cs-display">Avant / après</h2>
          <p className="cs-mute" style={{ maxWidth: 560 }}>
            Même identité, moins de pixel sur les composants ordinaires. Le poussoir reste,
            la découpe et les cadres noirs s’effacent.
          </p>

          <div className="cs-compare">
            <div className="cs-compare-col">
              <p className="cs-kicker">Avant · boutons</p>
              <div className="cs-row" style={{ marginTop: 12 }}>
                <button type="button" className="cs-legacy-btn">Prendre l’antenne</button>
              </div>
            </div>
            <div className="cs-compare-col">
              <p className="cs-kicker">Après · boutons</p>
              <div className="cs-row" style={{ marginTop: 12 }}>
                <CsButton>Prendre l’antenne</CsButton>
                <CsButton variant="secondary">Préparer</CsButton>
              </div>
            </div>
          </div>

          <div className="cs-compare">
            <div className="cs-compare-col">
              <p className="cs-kicker">Avant · typographie</p>
              <p className="cs-legacy-display" style={{ fontSize: 32, margin: "10px 0 0" }}>Poste de régie</p>
            </div>
            <div className="cs-compare-col">
              <p className="cs-kicker">Après · typographie</p>
              <p className="cs-display" style={{ fontSize: 32, margin: "10px 0 0" }}>Poste de régie</p>
            </div>
          </div>

          <div className="cs-compare">
            <div className="cs-compare-col">
              <p className="cs-kicker">Avant · panneaux</p>
              <div className="cs-legacy-card" style={{ marginTop: 12 }}>
                Cadre noir, ombre épaisse, même carte partout.
              </div>
            </div>
            <div className="cs-compare-col">
              <p className="cs-kicker">Après · panneaux</p>
              <div className="cs-card" style={{ marginTop: 12 }}>Surface feuille, filet léger.</div>
              <div className="cs-well" style={{ marginTop: 8 }}>Puits pour les formulaires.</div>
            </div>
          </div>

          <div className="cs-compare">
            <div className="cs-compare-col">
              <p className="cs-kicker">Avant · footer A</p>
              <div className="cs-legacy-footer" style={{ marginTop: 12 }}>
                <div className="cs-row">
                  <DsBird pixel={2} mood="sleep" />
                  <div>
                    <strong>Le pupitre se referme.</strong>
                    <p style={{ margin: "4px 0 0", color: "#cbbba6" }}>Mascotte posée à côté du texte.</p>
                  </div>
                </div>
              </div>
            </div>
            <div className="cs-compare-col">
              <p className="cs-kicker">Après · footer A</p>
              <div className="cs-footer-preview" style={{ marginTop: 12 }}>
                <div className="cs-footer-rail" style={{ padding: "8px 12px" }}>
                  <span>Châssis · piste A</span>
                  <span>Antenne ouverte</span>
                </div>
                <div className="cs-row" style={{ padding: 12, justifyContent: "space-between", alignItems: "end" }}>
                  <div className="cs-footer-perch">
                    <DsBird pixel={2} mood="watch" perch={false} />
                    <span className="cs-footer-ledge" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="cs-title" style={{ margin: 0, color: "#fff6ea", fontSize: 18 }}>Le pupitre se referme.</p>
                    <p style={{ margin: "4px 0 0", color: "#cbbba6", fontSize: 12 }}>Perchoir bas, rail, statut.</p>
                  </div>
                  <span className="cs-badge cs-badge-live">Live</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="cs-section" id="tokens">
          <p className="cs-kicker">Fondations</p>
          <h2 className="cs-display">Couleur, type, rythme</h2>
          <div className="cs-grid-3" style={{ marginTop: 16 }}>
            {Object.entries(DS_PALETTE).map(([name, swatch]) => (
              <div key={name} className="cs-swatch">
                <i style={{ background: swatch.hex, color: name === "ink" || name === "walnut" || name === "ember" || name === "tally" || name === "live" ? "#fff6ea" : "#1c140e" }}>{swatch.hex}</i>
                <strong>{name}</strong>
                <span className="cs-mute">{swatch.role}</span>
              </div>
            ))}
          </div>

          <div className="cs-grid-2" style={{ marginTop: 28 }}>
            <div className="cs-card">
              <p className="cs-kicker">Typographie</p>
              {DS_TYPE.map((row) => (
                <div key={row.token} style={{ marginTop: 14 }}>
                  <div className="cs-mute cs-mono">{row.spec}</div>
                  <div
                    className={row.token === "display" || row.token === "title" ? "cs-display" : row.token === "mono" ? "cs-mono" : row.token === "label" ? "cs-kicker" : undefined}
                    style={{ fontSize: row.token === "display" ? 32 : row.token === "title" ? 22 : 15 }}
                  >
                    {row.sample}
                  </div>
                </div>
              ))}
            </div>
            <div className="cs-panel">
              <p className="cs-kicker">Espacement & mouvement</p>
              <div className="cs-row" style={{ marginTop: 12 }}>
                {DS_SPACE.map((space) => (
                  <div key={space} style={{ textAlign: "center" }}>
                    <div style={{ width: space, height: 24, background: "#e07a2f", borderRadius: 2 }} />
                    <div className="cs-mono" style={{ fontSize: 11, marginTop: 6 }}>{space}</div>
                  </div>
                ))}
              </div>
              <hr className="cs-sep" style={{ background: "rgb(255 246 234 / 12%)" }} />
              {DS_MOTION.map((motion) => (
                <p key={motion.name} style={{ margin: "8px 0" }}>
                  <span className="cs-mono">{motion.duration}</span>
                  {" · "}
                  {motion.name} — {motion.usage}
                </p>
              ))}
            </div>
          </div>

          <div className="cs-well" style={{ marginTop: 16 }}>
            <p className="cs-kicker">Iconographie de pupitre</p>
            <div className="cs-row" style={{ marginTop: 12, fontSize: 13 }}>
              <span className="cs-row"><IconTally /> Tally</span>
              <span className="cs-row"><IconCut /> Cut</span>
              <span className="cs-row"><IconTake /> Take</span>
              <span className="cs-row"><IconBus /> Bus</span>
              <span className="cs-row"><IconMark /> Mark</span>
            </div>
          </div>
        </section>

        <section className="cs-section" id="composants">
          <p className="cs-kicker">Composants</p>
          <h2 className="cs-display">États réels, finition commune</h2>

          <div className="cs-card" style={{ marginTop: 16 }}>
            <p className="cs-label">Boutons — survole, focus clavier, presse</p>
            <div className="cs-row" style={{ marginTop: 12 }}>
              <CsButton>Primaire</CsButton>
              <CsButton variant="secondary">Secondaire</CsButton>
              <CsButton variant="danger">Danger</CsButton>
              <CsButton variant="ghost">Fantôme</CsButton>
              <CsButton variant="icon" aria-label="Tally"><IconTally /></CsButton>
              <CsButton variant="regie">Cut</CsButton>
              <CsButton variant="regie" armed>Take</CsButton>
              <CsButton loading>Envoi</CsButton>
              <CsButton disabled>Indispo</CsButton>
            </div>
            <div className="cs-row" style={{ marginTop: 12 }}>
              <CsButton size="sm">Petit</CsButton>
              <CsButton size="lg">Large</CsButton>
              <CsButton className="is-hover">Hover forcé</CsButton>
              <CsButton className="is-active">Active forcé</CsButton>
            </div>
          </div>

          <div className="cs-grid-2" style={{ marginTop: 16 }}>
            <div className="cs-card">
              <p className="cs-label">Liens, menus, navigation</p>
              <p style={{ marginTop: 10 }}>
                Lire la <a className="cs-link" href="#regie">fiche régie</a> ou ouvrir les outils.
              </p>
              <div className="cs-row" style={{ marginTop: 12 }}>
                <CsMenu
                  label="Actions"
                  items={[
                    { id: "mark", label: "Poser un marqueur", hint: "M", onSelect: () => pushToast({ title: "Marqueur", body: "Timecode noté au journal." }) },
                    { id: "clip", label: "Capturer un clip", hint: "C", onSelect: () => pushToast({ title: "Clip", body: "Fenêtre de 20s envoyée." }) },
                  ]}
                />
                <nav className="cs-nav" aria-label="Espaces">
                  <a href="#tokens" aria-current="page">Live</a>
                  <a href="#composants">Studio</a>
                  <a href="#regie">OBS</a>
                </nav>
              </div>
            </div>
            <div className="cs-well">
              <p className="cs-label">Badges et séparateurs</p>
              <div className="cs-row" style={{ marginTop: 12 }}>
                <span className="cs-badge cs-badge-live">Live</span>
                <span className="cs-badge cs-badge-off">Hors ligne</span>
                <span className="cs-badge">Studio</span>
                <span className="cs-tally" data-on="true" />
              </div>
              <hr className="cs-sep" />
              <p className="cs-mute">Un filet suffit. La mire pixel reste pour les labels de régie.</p>
            </div>
          </div>

          <div className="cs-grid-2" style={{ marginTop: 16 }}>
            <form
              className="cs-well"
              onSubmit={(event) => {
                event.preventDefault()
                setInvalid(title.trim().length < 3)
                if (title.trim().length >= 3) {
                  pushToast({ title: "Titre enregistré", body: title, tone: "live" })
                }
              }}
            >
              <p className="cs-label">Champs</p>
              <div style={{ display: "grid", gap: 12, marginTop: 12 }}>
                <CsField label="Titre du live" hint="Visible dans le bandeau OBS" error={invalid ? "Trois caractères minimum." : undefined}>
                  <CsInput value={title} onChange={(event) => setTitle(event.target.value)} />
                </CsField>
                <CsField label="Catégorie">
                  <CsSelect defaultValue="coop">
                    <option value="coop">Jeu coop</option>
                    <option value="talk">Discussion</option>
                    <option value="art">Création</option>
                  </CsSelect>
                </CsField>
                <CsField label="Note régie">
                  <CsTextarea defaultValue="Prévenir le chat avant le raid." />
                </CsField>
                <CsToggle label="Mode hype" checked={hype} onChange={setHype} />
                <CsToggle label="Overlay verrouillé" disabled />
                <CsSlider label="Gain plateau" value={gain} onChange={setGain} />
                <CsButton type="submit" style={{ justifySelf: "start" }}>Enregistrer</CsButton>
              </div>
            </form>
            <div style={{ display: "grid", gap: 12 }}>
              <CsLoading />
              <CsEmpty title="Pas encore d’événement" body="Le journal attend le premier marqueur." action="Créer un marqueur" />
              <CsErrorState title="Overlay injoignable" body="Le heartbeat OBS n’a pas répondu depuis 12s." />
            </div>
          </div>

          <div className="cs-card" style={{ marginTop: 16 }}>
            <p className="cs-kicker">Chargements signature</p>
            <h3 className="cs-title" style={{ fontSize: 22, margin: "8px 0 6px" }}>Trame crème, balayage pixel</h3>
            <p className="cs-mute" style={{ maxWidth: 640 }}>
              Les blocs reprennent la structure de la page. La trame de régie reste discrète,
              avec quelques touches braise. Le moineau n’apparaît que sur les attentes longues.
            </p>

            <div className="cs-grid-2" style={{ marginTop: 16 }}>
              <CsLoad label="Primitives">
                <p className="cs-label">Ligne, titre, bloc</p>
                <CsBone style={{ width: "72%", height: 10, marginTop: 12 }} />
                <CsBone style={{ width: 180, height: 22, marginTop: 10 }} />
                <CsBone style={{ width: "100%", height: 56, marginTop: 10 }} />
              </CsLoad>
              <div className="cs-well">
                <p className="cs-label">Attente longue</p>
                <CsWait label="Transmission en cours" />
              </div>
            </div>

            <div className="cs-grid-2" style={{ marginTop: 16 }}>
              <div className="cs-goal-copy">
                <CsGoalSkeleton />
              </div>
              <CsGageSkeleton />
            </div>

            <div style={{ marginTop: 16 }}>
              <CsDefisSkeleton />
            </div>

            <div className="cs-card" style={{ marginTop: 16, padding: 0, overflow: "hidden" }}>
              <div style={{ padding: 16 }}>
                <CsPromoSkeleton />
              </div>
            </div>

            <div style={{ marginTop: 16 }}>
              <CsRegieSkeleton />
            </div>
          </div>

          <div className="cs-row" style={{ marginTop: 16 }}>
            <CsButton variant="secondary" onClick={() => setModal(true)}>Ouvrir une modale</CsButton>
            <CsButton variant="secondary" onClick={() => pushToast({ title: "Toast régie", body: "File FIFO, 4 secondes." })}>
              Toast info
            </CsButton>
            <CsButton variant="danger" onClick={() => pushToast({ title: "Échec overlay", body: "La source OBS est muette.", tone: "error" })}>
              Toast erreur
            </CsButton>
          </div>
        </section>

        <section className="cs-section" id="regie">
          <p className="cs-kicker">Exemple composé</p>
          <h2 className="cs-display">Régie live, un soir de stream</h2>
          <div className="cs-regie" style={{ marginTop: 16 }}>
            <div className="cs-panel">
              <div className="cs-row" style={{ justifyContent: "space-between" }}>
                <span className={live ? "cs-badge cs-badge-live" : "cs-badge cs-badge-off"}>{live ? "PGM" : "STBY"}</span>
                <span className="cs-mono">01:24:08</span>
              </div>
              <h3 className="cs-title" style={{ fontSize: 28, margin: "12px 0 4px", color: "#fff6ea" }}>{title || "Sans titre"}</h3>
              <p style={{ color: "#cbbba6", marginTop: 0 }}>Jeu coop · overlays {live ? "connectés" : "en veille"}</p>
              <div className="cs-row" style={{ marginTop: 16 }}>
                <CsButton variant="regie" onClick={() => pushToast({ title: "Cut", body: "Passage PGM demandé.", tone: "live" })}>
                  <IconCut /> Cut
                </CsButton>
                <CsButton variant="regie" armed={live} onClick={() => setLive(true)}>
                  <IconTake /> Take
                </CsButton>
                <CsButton variant="regie" onClick={() => pushToast({ title: "Marqueur", body: "Repère posé à 01:24:08." })}>
                  <IconMark /> Mark
                </CsButton>
                <CsButton variant="danger" onClick={() => setLive(false)}>Fin d’antenne</CsButton>
              </div>
            </div>
            <div className="cs-card cs-card-raised">
              <div className="cs-row" style={{ justifyContent: "space-between" }}>
                <strong>Journal</strong>
                <span className="cs-mono cs-mute">3 entrées</span>
              </div>
              <hr className="cs-sep" />
              <p className="cs-mono">00:00:04 · session ouverte</p>
              <p className="cs-mono">00:12:41 · catégorie Jeu coop</p>
              <p className="cs-mono">01:24:08 · en cours</p>
              <CsButton variant="secondary" style={{ marginTop: 12 }} onClick={() => setModal(true)}>
                Programmer un toast
              </CsButton>
            </div>
          </div>
        </section>
      </main>

      <CsFooter live={live} />

      <CsModal open={modal} title="Programmer un toast" onClose={() => setModal(false)}>
        <p className="cs-mute">Le toast partira sur l’overlay à l’offset choisi.</p>
        <div style={{ display: "grid", gap: 12, marginTop: 12 }}>
          <CsField label="Offset">
            <CsInput defaultValue="00:35:00" className="cs-mono" />
          </CsField>
          <CsField label="Message">
            <CsInput defaultValue="Pause dans 2 minutes" />
          </CsField>
          <div className="cs-row">
            <CsButton
              onClick={() => {
                setModal(false)
                pushToast({ title: "Toast programmé", body: "00:35:00 · Pause dans 2 minutes", tone: "live" })
              }}
            >
              Programmer
            </CsButton>
            <CsButton variant="secondary" onClick={() => setModal(false)}>Annuler</CsButton>
          </div>
        </div>
      </CsModal>

      <CsCommand
        open={command}
        onClose={() => setCommand(false)}
        onPick={(id) => {
          if (id === "live") setLive(true)
          if (id === "off") setLive(false)
          if (id === "toast") setModal(true)
          if (id === "studio") scrollTo("composants")
        }}
      />

      <CsToastStack toasts={toasts} onDismiss={(id) => setToasts((current) => current.filter((item) => item.id !== id))} />
    </div>
  )
}
