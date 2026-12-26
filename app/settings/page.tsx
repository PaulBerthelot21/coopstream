"use client";

import * as React from "react";
import Link from "next/link";
import { usePrimaryColor } from "@/components/primary-color-provider";
import { Button } from "@/components/ui/button";
import { useTheme } from "next-themes";
import { Moon, SunMedium } from "lucide-react";

export default function SettingsPage() {
  const { primaryColor, setPrimaryColor, resetPrimaryColor } = usePrimaryColor();
  const { theme, setTheme } = useTheme();
  const [themeReady, setThemeReady] = React.useState(false);

  React.useEffect(() => {
    setThemeReady(true);
  }, []);
  const STORAGE_KEY = "coopstream-twitch-channel";
  const [twitchChannel, setTwitchChannel] = React.useState<string>("");

  function normalize(input: string) {
    return input
      .trim()
      .replace(/^@/, "")
      .replace(/^https?:\/\/(www\.)?twitch\.tv\//i, "")
      .split("/")[0]
      .toLowerCase();
  }

  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) setTwitchChannel(normalize(raw));
    } catch {
      // ignore
    }
  }, []);

  function saveTwitchChannel() {
    try {
      const normalized = normalize(twitchChannel);
      window.localStorage.setItem(STORAGE_KEY, normalized);
    } catch {
      // ignore
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-6 py-8">
      <section className="max-w-2xl">
        <p className="text-xs text-muted-foreground">Compte</p>
        <h1 className="mt-2 text-[32px] font-medium leading-[1.15] tracking-tight">Paramètres</h1>
        <p className="mt-3 text-sm leading-5 text-muted-foreground">
          Thème, accent de l’interface et canal Twitch
        </p>
      </section>

      <section className="max-w-2xl rounded-xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium">Couleur d’accent</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Boutons, sélection et éléments mis en avant de l’interface
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-3 text-sm">
            <span className="text-muted-foreground">Choisir une couleur</span>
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
          <div className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
            <span>Aperçu</span>
            <div
              className="h-6 w-16 rounded-md border border-border"
              style={{ backgroundColor: primaryColor }}
            />
          </div>
          <Button variant="outline" size="sm" onClick={resetPrimaryColor}>
            Réinitialiser
          </Button>
        </div>
      </section>

      <section className="max-w-2xl rounded-xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium">Chat Twitch</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Canal utilisé par l’overlay chat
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
        <h2 className="text-sm font-medium">Outils secondaires</h2>
        <p className="mt-1 text-sm text-muted-foreground">La bibliothèque de skins CS2 reste disponible ici</p>
        <Button asChild variant="outline" size="sm" className="mt-3"><Link href="/skins">Bibliothèque de skins</Link></Button>
      </section>
    </main>
  );
}
