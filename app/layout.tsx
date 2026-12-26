import type { Metadata } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { AppearanceProvider } from "@/components/appearance-provider";
import { Toaster } from "@/components/ui/sonner";
import { SiteNav } from "@/components/site-nav";
import { PrimaryColorProvider } from "@/components/primary-color-provider";
import { OverlaySettingsProvider } from "@/components/overlay/overlay-settings-provider";
import localFont from "next/font/local";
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
      className={`${geistSans.variable} ${geistMono.variable} look-bureau`}
      suppressHydrationWarning
    >
      <body className="min-h-dvh bg-background text-foreground antialiased">
        <ThemeProvider>
          <AppearanceProvider>
            <PrimaryColorProvider>
              <TooltipProvider>
                <OverlaySettingsProvider>
                  <OverlayPresetProvider>
                    <SiteNav />
                    <OverlayHeartbeat />
                    {children}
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
