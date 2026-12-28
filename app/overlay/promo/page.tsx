import { AdminProtected } from "@/components/auth/admin-protected"
import { PromoAdminPanel } from "@/components/admin/promo-admin-panel"

export default function OverlayPromoConfigPage() {
  return (
    <AdminProtected>
      <PromoAdminPanel />
    </AdminProtected>
  )
}
