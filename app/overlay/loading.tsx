import { CsLoading } from "@/components/ds/loading"
import { CsPage } from "@/components/ds/page"

export default function OverlayLoading() {
  return (
    <CsPage>
      <CsLoading label="Chargement des overlays" variant="page" bird />
    </CsPage>
  )
}
