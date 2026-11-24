import { AdminProtected } from "@/components/auth/admin-protected"
import { MusicStudio } from "@/components/music/music-studio"

export const metadata = { title: "Musique · Studio" }
export default function MusicPage() {
  return <AdminProtected><main className="mx-auto max-w-6xl px-4 py-8 sm:px-6"><MusicStudio /></main></AdminProtected>
}
