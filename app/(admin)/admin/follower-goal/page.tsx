import { FollowerGoalAdminPanel } from "@/components/admin/follower-goal-admin-panel"
import { CsPage, CsPageHeader } from "@/components/ds/page"

export default function AdminFollowerGoalPage() {
  return (
    <CsPage>
      <CsPageHeader
        kicker="Live"
        title="Objectifs"
        description="Objectif followers affiché sur l’overlay, avec l’aperçu du preset actif."
      />
      <FollowerGoalAdminPanel />
    </CsPage>
  )
}
