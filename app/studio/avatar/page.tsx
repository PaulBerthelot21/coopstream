import type { Metadata } from "next"
import { AdminProtected } from "@/components/auth/admin-protected"
import { BrandingEditor } from "@/components/branding/branding-editor"

export const metadata: Metadata = { title: "Photo de profil · Studio" }

export default function AvatarPage() {
  return <AdminProtected><main className="cs-page cs-page-wide"><BrandingEditor kind="avatar" /></main></AdminProtected>
}
