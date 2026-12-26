import { AdminProtected } from "@/components/auth/admin-protected"
import { SocialLinksAdminPanel } from "@/components/admin/social-links-admin-panel"

export default function AdminSocialPage() {
  return (
    <AdminProtected>
      <main className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-6 py-8">
        <section className="max-w-2xl space-y-1">
          <p className="text-xs text-muted-foreground">Live</p>
          <h1 className="text-[32px] font-medium tracking-tight">Infos à l’écran</h1>
          <p className="text-sm text-muted-foreground">
            Comptes YouTube, TikTok et Instagram affichés sur l’intro
          </p>
        </section>
        <SocialLinksAdminPanel />
      </main>
    </AdminProtected>
  )
}
