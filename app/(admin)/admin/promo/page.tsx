import { PromoAdminPanel } from "@/components/admin/promo-admin-panel"
import { AdminProtected } from "@/components/auth/admin-protected"

export default async function AdminPromoPage() {
  return (
    <AdminProtected>
      <PromoAdminPanel />
    </AdminProtected>
  )
}
