"use client";

import * as React from "react";
import Link from "next/link";
import { usePrimaryColor } from "@/components/primary-color-provider";
import { useAppearance } from "@/components/appearance-provider";
import { Button } from "@/components/ui/button";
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
    bureau: { page: "#f7f4ee", card: "#fdfbf7" },
    nuit: { page: "#f5f7fa", card: "#ffffff" },
  },
  dark: {
    graphite: { page: "#141415", card: "#19191b" },
    bureau: { page: "#161513", card: "#1c1a18" },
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
    <main className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-6 py-8">
      <section className="max-w-2xl">
        <p className="text-xs text-muted-foreground">Compte</p>
        <h1 className="mt-2 text-[32px] font-medium leading-[1.15] tracking-tight">Paramètres</h1>
        <p className="mt-3 text-sm leading-5 text-muted-foreground">
          Ambiance, accent, thème et canal de la chaîne
        </p>
      </section>

      <section className="max-w-2xl rounded-xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium">Ambiance</h2>
        <p className="mt-1 text-sm text-muted-foreground">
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
                className={`rounded-lg border p-3 text-left transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-2 focus-visible:outline-primary ${selected ? "border-primary bg-primary/10" : "border-border hover:bg-muted/70"}`}
              >
                <span
                  className="mb-3 flex h-12 items-end overflow-hidden rounded-md border border-border p-2"
                  style={{ backgroundColor: preview.page }}
                >
                  <span className="h-6 flex-1 rounded-sm" style={{ backgroundColor: preview.card }} />
                </span>
                <span className="block text-sm font-medium">{LOOK_META[id].label}</span>
                <span className="mt-1 block text-xs leading-4 text-muted-foreground">{LOOK_META[id].description}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="max-w-2xl rounded-xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium">Couleur d’accent</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Boutons, sélection et éléments mis en avant de l’interface
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {ACCENT_PRESETS.map((preset) => {
            const selected = selectedPreset?.id === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setPrimaryColor(preset.value)}
                className={`inline-flex h-8 items-center gap-2 rounded-lg border px-2.5 text-sm transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-2 focus-visible:outline-primary ${selected ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:bg-muted/70 hover:text-foreground"}`}
              >
                <span className="size-3 rounded-full" style={{ backgroundColor: preset.value }} />
                {preset.label}
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-3 text-sm">
            <span className="text-muted-foreground">Couleur libre</span>
            <input
              type="color"
              value={primaryColor}
              onChange={(e) => setPrimaryColor(e.target.value)}
              className="h-8 w-10 cursor-pointer rounded-md border border-border bg-transparent p-0"
            />
          </label>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>Hex</span>
            <input
              type="text"
              value={primaryColor}
              onChange={(e) => setPrimaryColor(e.target.value)}
              className="h-8 w-28 rounded-lg border border-input bg-background px-2 font-mono text-xs"
            />
          </div>
          <Button variant="outline" size="sm" onClick={resetPrimaryColor}>
            Réinitialiser
          </Button>
        </div>
      </section>

      <section className="max-w-2xl rounded-xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium">Thème</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Clair ou sombre pour l’interface, les overlays restent transparents
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            type="button"
            variant={themeReady && theme === "light" ? "secondary" : "outline"}
            size="sm"
            onClick={() => setTheme("light")}
            className="gap-2"
          >
            <SunMedium className="size-4" strokeWidth={1.5} />
            Clair
          </Button>

          <Button
            type="button"
            variant={!themeReady || theme === "dark" || !theme ? "secondary" : "outline"}
            size="sm"
            onClick={() => setTheme("dark")}
            className="gap-2"
          >
            <Moon className="size-4" strokeWidth={1.5} />
            Sombre
          </Button>
        </div>
      </section>

      <section className="max-w-2xl rounded-xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium">Chat Twitch</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Canal affiché dans le poste de contrôle et utilisé par l’overlay chat
        </p>

        <div className="mt-4 flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Nom du canal</span>
            <input
              type="text"
              value={twitchChannel}
              onChange={(e) => setTwitchChannel(e.target.value)}
              placeholder="@chaine"
              className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
            />
          </label>

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-muted-foreground">
              Tu peux aussi passer{" "}
              <span className="font-mono">?channel=...</span> dans l’URL
            </span>
            <Button type="button" variant="outline" onClick={saveTwitchChannel}>
              Sauvegarder
            </Button>
          </div>
        </div>
      </section>
      <section className="max-w-2xl rounded-xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium">Outils secondaires</h2>
        <p className="mt-1 text-sm text-muted-foreground">La bibliothèque de skins CS2 reste disponible ici</p>
        <Button asChild variant="outline" size="sm" className="mt-3"><Link href="/skins">Bibliothèque de skins</Link></Button>
      </section>
    </main>
  );
}
