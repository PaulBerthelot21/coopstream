import type { Metadata } from "next"
import { AdminProtected } from "@/components/auth/admin-protected"
import { BrandingEditor } from "@/components/branding/branding-editor"

export const metadata: Metadata = { title: "Bannières · Studio" }

export default function BannersPage() {
  return <AdminProtected><main className="cs-page cs-page-wide"><BrandingEditor kind="banner" /></main></AdminProtected>
}
