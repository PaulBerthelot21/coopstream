import Link from "next/link"

import { AdminProtected } from "@/components/auth/admin-protected"

export default function OverlaySocialConfigPage() {
  return (
    <AdminProtected>
      <main className="cs-page">
        <header className="cs-page-header">
          <div>
            <p className="cs-kicker">Overlays</p>
            <h1>Infos à l’écran</h1>
            <p className="cs-mute">
              Les comptes YouTube, TikTok, Instagram et le site se règlent dans
              Animations → Réseaux sociaux. Cette page reste le raccourci Overlays.
            </p>
          </div>
        </header>
        <Link className="cs-btn cs-btn-primary cs-btn-sm" href="/admin/animations/reseaux">
          Ouvrir Réseaux sociaux
        </Link>
      </main>
    </AdminProtected>
  )
}
