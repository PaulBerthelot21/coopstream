import { AdminProtected } from "@/components/auth/admin-protected"
import { ProgrammationOutilsPanel } from "@/components/admin/programmation-outils-panel"

export default function AdminProgrammationOutilsPage() {
  return (
    <AdminProtected>
      <ProgrammationOutilsPanel />
    </AdminProtected>
  )
}
