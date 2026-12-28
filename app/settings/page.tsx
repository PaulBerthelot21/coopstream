"use client";

import * as React from "react";
import Link from "next/link";
import { usePrimaryColor } from "@/components/primary-color-provider";
import { useAppearance } from "@/components/appearance-provider";
import { Button } from "@/components/ui/button";
import { CsPage, CsPageHeader } from "@/components/ds/page";
import { useTheme } from "next-themes";
import { Moon, SunMedium } from "lucide-react";
import {
  ACCENT_PRESETS,
  LOOKS,
  LOOK_META,
  readStoredChannel,
  writeStoredChannel,
} from "@/lib/appearance";

const LOOK_PREVIEW = {
  light: {
    graphite: { page: "#fafafa", card: "#ffffff" },
    bureau: { page: "#f3eadc", card: "#fbf6ee" },
    nuit: { page: "#f5f7fa", card: "#ffffff" },
  },
  dark: {
    graphite: { page: "#141415", card: "#19191b" },
    bureau: { page: "#1a130f", card: "#241910" },
    nuit: { page: "#0b0d14", card: "#11141c" },
  },
} as const;

export default function SettingsPage() {
  const { primaryColor, setPrimaryColor, resetPrimaryColor } = usePrimaryColor();
  const { look, setLook } = useAppearance();
  const { theme, setTheme } = useTheme();
  const [themeReady, setThemeReady] = React.useState(false);
  const [twitchChannel, setTwitchChannel] = React.useState<string>("");

  React.useEffect(() => {
    setThemeReady(true);
    setTwitchChannel(readStoredChannel());
  }, []);

  function saveTwitchChannel() {
    setTwitchChannel(writeStoredChannel(twitchChannel));
  }

  const selectedPreset = ACCENT_PRESETS.find(
    (preset) => preset.value.toLowerCase() === primaryColor.toLowerCase(),
  );
  const previewTheme = !themeReady || theme === "dark" || !theme ? "dark" : "light";

  return (
    <CsPage width="narrow">
      <CsPageHeader
        kicker="Compte"
        title="Paramètres"
        description="Ambiance, accent, thème et canal de la chaîne"
      />

      <section className="cs-card">
        <h2 className="cs-title" style={{ fontSize: 20, margin: 0 }}>Ambiance</h2>
        <p className="cs-mute" style={{ margin: "6px 0 0" }}>
          Teinte des surfaces de l’interface, les overlays restent inchangés
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {LOOKS.map((id) => {
            const selected = look === id;
            const preview = LOOK_PREVIEW[previewTheme][id];
            return (
              <button
                key={id}
                type="button"
                aria-pressed={selected}
                onClick={() => setLook(id)}
                className={`rounded-[10px] border p-3 text-left ${selected ? "border-[var(--cs-ember)] bg-[rgb(194_65_12_/_8%)]" : "border-[var(--cs-line)]"}`}
              >
                <span
                  className="mb-3 flex h-12 items-end overflow-hidden rounded-md border border-[var(--cs-line)] p-2"
                  style={{ backgroundColor: preview.page }}
                >
                  <span className="h-6 flex-1 rounded-sm" style={{ backgroundColor: preview.card }} />
                </span>
                <span className="block text-sm font-medium">{LOOK_META[id].label}</span>
                <span className="cs-mute mt-1 block text-xs leading-4">{LOOK_META[id].description}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="cs-card">
        <h2 className="cs-title" style={{ fontSize: 20, margin: 0 }}>Couleur d’accent</h2>
        <p className="cs-mute" style={{ margin: "6px 0 0" }}>
          Boutons, sélection et éléments mis en avant de l’interface
        </p>
        <div className="cs-row" style={{ marginTop: 16 }}>
          {ACCENT_PRESETS.map((preset) => {
            const selected = selectedPreset?.id === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setPrimaryColor(preset.value)}
                className={`cs-btn cs-btn-sm ${selected ? "cs-btn-primary" : "cs-btn-secondary"}`}
              >
                <span className="size-3 rounded-full" style={{ backgroundColor: preset.value }} />
                {preset.label}
              </button>
            );
          })}
        </div>
        <div className="cs-row" style={{ marginTop: 16 }}>
          <label className="cs-row text-sm">
            <span className="cs-mute">Couleur libre</span>
            <input
              type="color"
              value={primaryColor}
              onChange={(e) => setPrimaryColor(e.target.value)}
              className="h-8 w-10 cursor-pointer rounded-md border border-[var(--cs-line)] bg-transparent p-0"
            />
          </label>
          <label className="cs-row text-xs">
            <span className="cs-mute">Hex</span>
            <input
              type="text"
              value={primaryColor}
              onChange={(e) => setPrimaryColor(e.target.value)}
              className="cs-input cs-mono"
              style={{ width: 112 }}
            />
          </label>
          <Button variant="outline" size="sm" onClick={resetPrimaryColor}>
            Réinitialiser
          </Button>
        </div>
      </section>

      <section className="cs-card">
        <h2 className="cs-title" style={{ fontSize: 20, margin: 0 }}>Thème</h2>
        <p className="cs-mute" style={{ margin: "6px 0 0" }}>
          Clair ou sombre pour l’interface, les overlays restent transparents
        </p>
        <div className="cs-row" style={{ marginTop: 16 }}>
          <Button
            type="button"
            variant={themeReady && theme === "light" ? "secondary" : "outline"}
            size="sm"
            onClick={() => setTheme("light")}
          >
            <SunMedium className="size-4" strokeWidth={1.5} />
            Clair
          </Button>
          <Button
            type="button"
            variant={!themeReady || theme === "dark" || !theme ? "secondary" : "outline"}
            size="sm"
            onClick={() => setTheme("dark")}
          >
            <Moon className="size-4" strokeWidth={1.5} />
            Sombre
          </Button>
        </div>
      </section>

      <section className="cs-well">
        <h2 className="cs-title" style={{ fontSize: 20, margin: 0 }}>Chat Twitch</h2>
        <p className="cs-mute" style={{ margin: "6px 0 0" }}>
          Canal affiché dans le poste de contrôle et utilisé par l’overlay chat
        </p>
        <div className="mt-4 flex flex-col gap-3">
          <label className="cs-field">
            <span className="cs-label">Nom du canal</span>
            <input
              type="text"
              value={twitchChannel}
              onChange={(e) => setTwitchChannel(e.target.value)}
              placeholder="@chaine"
              className="cs-input"
            />
          </label>
          <div className="flex items-center justify-between gap-3">
            <span className="cs-mute text-xs">
              Tu peux aussi passer{" "}
              <span className="cs-mono">?channel=...</span> dans l’URL
            </span>
            <Button type="button" variant="outline" onClick={saveTwitchChannel}>
              Sauvegarder
            </Button>
          </div>
        </div>
      </section>

      <section className="cs-card">
        <h2 className="cs-title" style={{ fontSize: 20, margin: 0 }}>Outils secondaires</h2>
        <p className="cs-mute" style={{ margin: "6px 0 12px" }}>La bibliothèque de skins CS2 reste disponible ici</p>
        <Button asChild variant="outline" size="sm"><Link href="/skins">Bibliothèque de skins</Link></Button>
      </section>
    </CsPage>
  );
}
