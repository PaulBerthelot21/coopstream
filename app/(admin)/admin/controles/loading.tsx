import { CsLoading } from "@/components/ds/loading"
import { CsPage } from "@/components/ds/page"

export default function ControlesLoading() {
  return (
    <CsPage>
      <CsLoading label="Chargement des contrôles" variant="page" bird />
    </CsPage>
  )
}
