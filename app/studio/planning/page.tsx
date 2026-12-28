import type { Metadata } from "next"
import { PlanningEditor } from "@/components/planning/planning-editor"
import { AdminProtected } from "@/components/auth/admin-protected"

export const metadata: Metadata = { title: "Planning · Studio" }

export default function PlanningPage() {
  return <AdminProtected><main className="cs-page cs-page-wide"><PlanningEditor /></main></AdminProtected>
}
