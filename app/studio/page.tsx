import { ImageIcon, CalendarDays, PanelsTopLeft, ScanFace, Music2 } from "lucide-react"
import { WorkspaceHub } from "@/components/workspace-hub"

export default function StudioPage() {
  return <WorkspaceHub eyebrow="Studio" title="Visuels du stream" description="Miniatures, plannings, bannières, photo de profil et musique" tools={[
    { title: "Musique", description: "Playlist et titre en cours dans Streamlabs", href: "/studio/music", icon: Music2 },
    { title: "Miniatures YouTube", description: "Fond, visage, titre, export PNG 1280 × 720", href: "/studio/thumbnails", icon: ImageIcon },
    { title: "Plannings de stream", description: "Semaine ou journée, export PNG ou JPG", href: "/studio/planning", icon: CalendarDays },
    { title: "Bannières", description: "Chaîne et réseaux, visuel, pseudo, export", href: "/studio/banners", icon: PanelsTopLeft },
    { title: "Photo de profil", description: "Portrait ou monogramme, cadrage, export PNG", href: "/studio/avatar", icon: ScanFace },
  ]} />
}
