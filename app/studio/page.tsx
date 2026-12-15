import { ImageIcon, CalendarDays, PanelsTopLeft, ScanFace, Music2 } from "lucide-react"
import { WorkspaceHub } from "@/components/workspace-hub"

export default function StudioPage() {
  return <WorkspaceHub eyebrow="Espace Studio" title="Ton contenu, ta signature." description="Un espace pour créer les visuels de tes réseaux. Pars d’un modèle, personnalise et exporte." tools={[
    { title: "Musique", description: "Ajoute tes morceaux, prépare une playlist et affiche le titre en cours dans Streamlabs.", href: "/studio/music", icon: Music2 },
    { title: "Miniatures YouTube", description: "Des compositions prêtes à personnaliser : ton fond, ton visage, ton titre. Export PNG 1280 × 720.", href: "/studio/thumbnails", icon: ImageIcon },
    { title: "Plannings de stream", description: "Compose ta semaine ou une journée longue (horaires, textes libres), choisis un modèle et exporte en PNG ou JPG.", href: "/studio/planning", icon: CalendarDays },
    { title: "Bannières", description: "Habille ta chaîne et tes réseaux : importe ton visuel, ajoute ton pseudo et exporte une bannière à tes couleurs.", href: "/studio/banners", icon: PanelsTopLeft },
    { title: "Photo de profil", description: "Crée un portrait ou un monogramme, ajuste le cadrage et vérifie le rendu rond avant l’export PNG.", href: "/studio/avatar", icon: ScanFace },
  ]} />
}
