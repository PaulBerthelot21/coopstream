import { ControlesPanel } from "@/components/admin/controles-panel"
import { CsPage, CsPageHeader } from "@/components/ds/page"

export default function AdminControlesPage() {
  return (
    <CsPage className="cs-controles-page">
      <CsPageHeader
        kicker="Live"
        title="Contrôles"
        description="Tests d’alertes, messages et actions ponctuelles pendant le stream."
      />
      <ControlesPanel />
    </CsPage>
  )
}
