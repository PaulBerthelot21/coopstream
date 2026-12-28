import { AnimationsShell } from "@/components/admin/animations-shell"

export default function AnimationsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <AnimationsShell>{children}</AnimationsShell>
}
