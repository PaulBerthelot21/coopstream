import { SocialLinksAdminPanel } from "@/components/admin/social-links-admin-panel"
import { CsPage, CsPageHeader } from "@/components/ds/page"

export default function AdminSocialPage() {
  return (
    <CsPage>
      <CsPageHeader
        kicker="Live"
        title="Réseaux sociaux"
        description="Cartes YouTube, TikTok, Instagram et site, avec l’aperçu overlay du preset actif."
      />
      <SocialLinksAdminPanel />
    </CsPage>
  )
}
