import { AdminProtected } from "@/components/auth/admin-protected"
import { RegieLiveAdminPanel } from "@/components/admin/regie-live-admin-panel"

export default async function AdminRegiePage() {
  return (
    <AdminProtected>
      <RegieLiveAdminPanel />
    </AdminProtected>
  )
}
