import { AdminProtected } from "@/components/auth/admin-protected"
import { MusicStudio } from "@/components/music/music-studio"

export const metadata = { title: "Musique · Studio" }
export default function MusicPage() {
  return <AdminProtected><main className="cs-page"><MusicStudio /></main></AdminProtected>
}
