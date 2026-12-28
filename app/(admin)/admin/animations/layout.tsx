import { AdminProtected } from "@/components/auth/admin-protected"
import { AnimationsEntry } from "@/components/admin/animations-entry"
import { AnimationsShell } from "@/components/admin/animations-shell"

export default function AnimationsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <AnimationsEntry>
      <AdminProtected>
        <AnimationsShell>{children}</AnimationsShell>
      </AdminProtected>
    </AnimationsEntry>
  )
}
