import Link from "next/link"
import { ArrowUpRight, type LucideIcon } from "lucide-react"

import { BroadcastDesk } from "@/components/broadcast-desk"
import { DeskIdentity } from "@/components/desk-identity"
import { CsPage, CsPageHeader } from "@/components/ds/page"

type Tool = { title: string; description: string; href?: string; icon: LucideIcon; soon?: boolean }

export function WorkspaceHub({ eyebrow, title, description, tools, broadcast = false }: {
  eyebrow: string; title: string; description: string; tools: Tool[]; broadcast?: boolean
}) {
  return (
    <CsPage>
      <CsPageHeader kicker={eyebrow} title={title} description={description} />
      <DeskIdentity />
      {broadcast ? <BroadcastDesk /> : null}
      <section aria-label="Les outils de cet espace" className="cs-hub-list">
        {tools.map((tool) => {
          const Icon = tool.icon
          const row = (
            <>
              <span className="cs-hub-icon">
                <Icon className="size-4" strokeWidth={1.5} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="cs-title" style={{ display: "block", fontSize: 18 }}>{tool.title}</span>
                <span className="cs-mute" style={{ display: "block", marginTop: 4 }}>{tool.description}</span>
              </span>
              {tool.soon ? (
                <span className="cs-badge cs-badge-off">À venir</span>
              ) : (
                <ArrowUpRight className="size-4 shrink-0" strokeWidth={1.5} />
              )}
            </>
          )
          return tool.href ? (
            <Link key={tool.title} href={tool.href} className="cs-hub-row">
              {row}
            </Link>
          ) : (
            <article key={tool.title} className="cs-hub-row">{row}</article>
          )
        })}
      </section>
    </CsPage>
  )
}
