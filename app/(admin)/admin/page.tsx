import { Target, Disc3, Share2, ListChecks, MonitorPlay, Megaphone, Gamepad2, Radio } from "lucide-react"
import { WorkspaceHub } from "@/components/workspace-hub"

export default function LivePage() {
  return <WorkspaceHub eyebrow="Live" title="Commandes du live" description="Régie, objectifs, promo, roue, défis, Streamdeck et infos à l’écran" broadcast tools={[
    { title: "Régie live", description: "État Twitch, chrono, overlays et événements programmés", href: "/admin/regie", icon: Radio },
    { title: "Objectifs", description: "Palier de followers et affichage à l’écran", href: "/admin/follower-goal", icon: Target },
    { title: "Promo live", description: "Message, lien et rythme d’apparition", href: "/admin/promo", icon: Megaphone },
    { title: "Roue des défis", description: "Textes du tirage channel points", href: "/admin/wheel", icon: Disc3 },
    { title: "Défis et progression", description: "Créer les défis et faire avancer les compteurs", href: "/admin/challenges", icon: ListChecks },
    { title: "Commandes Streamdeck", description: "Boutons rapides pour mettre à jour les défis", href: "/admin/streamdeck", icon: Gamepad2 },
    { title: "Infos à l’écran", description: "Comptes YouTube, TikTok et Instagram pour l’intro", href: "/admin/social", icon: Share2 },
    { title: "Prêt pour OBS", description: "Aperçus des overlays et liens des sources", href: "/overlay", icon: MonitorPlay },
  ]} />
}
