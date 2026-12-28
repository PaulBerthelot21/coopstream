import { CsLoading } from "@/components/ds/loading"
import { CsPage } from "@/components/ds/page"

export default function AdminLoading() {
  return (
    <CsPage>
      <CsLoading label="Chargement" variant="page" bird />
    </CsPage>
  )
}
