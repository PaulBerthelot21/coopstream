import { Radio, Palette, MonitorPlay } from "lucide-react"
import { WorkspaceHub } from "@/components/workspace-hub"

export default function HomePage() {
  return <WorkspaceHub eyebrow="CoopStream" title="Poste de contrôle du stream" description="Live, studio et sources OBS au même endroit" tools={[
    { title: "Live", description: "Régie, objectifs, roue, défis et commandes rapides", href: "/admin", icon: Radio },
    { title: "Studio", description: "Miniatures, plannings, bannières, photo de profil et musique", href: "/studio", icon: Palette },
    { title: "Overlays", description: "Habillages, test des alertes et liens des sources OBS", href: "/overlay", icon: MonitorPlay },
  ]} />
}
