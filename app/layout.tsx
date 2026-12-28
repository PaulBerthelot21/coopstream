import type { Metadata } from "next";
import "./globals.css";
import "@/components/ds/ds.css";
import { ThemeProvider } from "@/components/theme-provider";
import { AppearanceProvider } from "@/components/appearance-provider";
import { Toaster } from "@/components/ui/sonner";
import { SiteNav } from "@/components/site-nav";
import { AppFooter } from "@/components/ds/app-footer";
import { AppShell } from "@/components/ds/app-shell";
import { PrimaryColorProvider } from "@/components/primary-color-provider";
import { OverlaySettingsProvider } from "@/components/overlay/overlay-settings-provider";
import localFont from "next/font/local";
import { Bricolage_Grotesque, IBM_Plex_Mono, IBM_Plex_Sans, Silkscreen } from "next/font/google";
import { TooltipProvider } from "@/components/ui/tooltip"
import { OverlayPresetProvider } from "@/components/overlay/overlay-preset-provider"
import { OverlayHeartbeat } from "@/components/overlay/overlay-heartbeat"

const geistSans = localFont({
  src: "../public/fonts/geist/geist-latin.woff2",
  variable: "--font-geist-sans",
  weight: "100 900",
  display: "swap",
});

const geistMono = localFont({
  src: "../public/fonts/geist/geist-mono-latin.woff2",
  variable: "--font-geist-mono",
  weight: "100 900",
  display: "swap",
});

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--cs-font-bricolage",
  display: "swap",
});

const plex = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--cs-font-plex",
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--cs-font-plex-mono",
  display: "swap",
});

const silk = Silkscreen({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--cs-font-silk",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Coopstream",
  description: "Coopstream : Streaming tools",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fr"
      className={`${geistSans.variable} ${geistMono.variable} ${bricolage.variable} ${plex.variable} ${plexMono.variable} ${silk.variable} look-bureau cs-app`}
      suppressHydrationWarning
    >
      <body className="min-h-dvh bg-background text-foreground antialiased">
        <ThemeProvider>
          <AppearanceProvider>
            <PrimaryColorProvider>
              <TooltipProvider>
                <OverlaySettingsProvider>
                  <OverlayPresetProvider>
                    <AppShell
                      nav={
                        <>
                          <SiteNav />
                          <OverlayHeartbeat />
                        </>
                      }
                      footer={<AppFooter />}
                    >
                      {children}
                    </AppShell>
                    <Toaster />
                  </OverlayPresetProvider>
                </OverlaySettingsProvider>
              </TooltipProvider>
            </PrimaryColorProvider>
          </AppearanceProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
