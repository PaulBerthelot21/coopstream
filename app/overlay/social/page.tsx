import { AdminProtected } from "@/components/auth/admin-protected"
import { SocialLinksAdminPanel } from "@/components/admin/social-links-admin-panel"

export default function OverlaySocialConfigPage() {
  return (
    <AdminProtected>
      <main className="cs-page">
        <header className="cs-page-header">
          <div>
            <p className="cs-kicker">Overlays</p>
            <h1>Infos à l’écran</h1>
            <p className="cs-mute">
              Comptes YouTube, TikTok et Instagram affichés sur l’intro
            </p>
          </div>
        </header>
        <SocialLinksAdminPanel />
      </main>
    </AdminProtected>
  )
}
