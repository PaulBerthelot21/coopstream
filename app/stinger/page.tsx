import type { Metadata } from "next"
import { Suspense } from "react"

import { CsLoad, CsBone } from "@/components/ds/skeleton"
import { StingerExportShell } from "@/components/stinger/stinger-export-shell"

export const metadata: Metadata = {
  title: "Stinger OBS",
  description:
    "Prévisualisation et capture de stingers 1920×1080 (fond vert chroma) pour OBS.",
}

export default function StingerPage() {
  return (
    <Suspense
      fallback={
        <main className="cs-page">
          <CsLoad label="Chargement du stinger" wait>
            <CsBone style={{ width: 180, height: 28, marginBottom: 12 }} />
            <CsBone style={{ width: "100%", height: 220 }} />
          </CsLoad>
        </main>
      }
    >
      <StingerExportShell />
    </Suspense>
  )
}
