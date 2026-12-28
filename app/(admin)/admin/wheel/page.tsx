import { WheelAdminPanel } from "@/components/admin/wheel-admin-panel"
import { CsPage, CsPageHeader } from "@/components/ds/page"

export default function AdminWheelPage() {
  return (
    <CsPage>
      <CsPageHeader
        kicker="Live"
        title="Roue"
        description="Gages, tirage sur OBS et suivi du gage en cours."
      />
      <WheelAdminPanel />
    </CsPage>
  )
}
