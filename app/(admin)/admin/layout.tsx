import { LegacyLiveRedirect } from "@/components/admin/legacy-live-redirect"
import { AdminProtected } from "@/components/auth/admin-protected"

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <>
      <LegacyLiveRedirect />
      <AdminProtected>{children}</AdminProtected>
    </>
  )
}
