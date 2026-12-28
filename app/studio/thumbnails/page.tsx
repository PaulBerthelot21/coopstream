import type { Metadata } from "next"
import { AdminProtected } from "@/components/auth/admin-protected"
import { ThumbnailEditor } from "@/components/thumbnails/thumbnail-editor"

export const metadata: Metadata = { title: "Miniatures · Studio" }

export default function StudioThumbnailsPage() {
  return <AdminProtected><main className="cs-page cs-page-wide"><ThumbnailEditor /></main></AdminProtected>
}
