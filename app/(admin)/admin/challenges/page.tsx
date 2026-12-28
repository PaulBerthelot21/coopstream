import { AdminPanel } from "@/components/admin/admin-panel"
import { CsPage, CsPageHeader } from "@/components/ds/page"

export default function AdminChallengesPage() {
  return (
    <CsPage>
      <CsPageHeader
        kicker="Live"
        title="Défis"
        description="Création, activation et progression des défis du live."
      />
      <AdminPanel />
    </CsPage>
  )
}
