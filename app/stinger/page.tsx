import type { Metadata } from "next"
import { Suspense } from "react"

import { CsLoading } from "@/components/ds/loading"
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
          <CsLoading label="Chargement du stinger" variant="page" bird />
        </main>
      }
    >
      <StingerExportShell />
    </Suspense>
  )
}
