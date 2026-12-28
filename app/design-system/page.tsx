import { AdminProtected } from "@/components/auth/admin-protected"
import { DesignSystemShowcase } from "@/components/ds/showcase"

export default function DesignSystemPage() {
  return (
    <AdminProtected>
      <DesignSystemShowcase />
    </AdminProtected>
  )
}
