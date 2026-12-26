import Link from "next/link"
import { ArrowUpRight, type LucideIcon } from "lucide-react"
import { DeskIdentity } from "@/components/desk-identity"

type Tool = { title: string; description: string; href?: string; icon: LucideIcon; soon?: boolean }

export function WorkspaceHub({ eyebrow, title, description, tools }: {
  eyebrow: string; title: string; description: string; tools: Tool[]
}) {
  return (
    <main className="mx-auto w-full max-w-[1440px] px-6 py-8">
      <header className="max-w-2xl">
        <p className="text-xs text-muted-foreground">{eyebrow}</p>
        <h1 className="mt-2 text-[32px] font-medium leading-[1.15] tracking-tight">{title}</h1>
        <p className="mt-3 max-w-xl text-sm leading-5 text-muted-foreground">{description}</p>
        <DeskIdentity className="mt-4" />
      </header>
      <section aria-label="Les outils de cet espace" className="mt-8 overflow-hidden rounded-xl border border-border bg-card">
        {tools.map((tool, index) => {
          const Icon = tool.icon
          const row = (
            <>
              <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                <Icon className="size-4" strokeWidth={1.5} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-foreground">{tool.title}</span>
                <span className="mt-1 block text-sm leading-5 text-muted-foreground">{tool.description}</span>
              </span>
              {tool.soon ? (
                <span className="shrink-0 text-xs text-muted-foreground">À venir</span>
              ) : (
                <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.5} />
              )}
            </>
          )
          const className = `flex items-start gap-3 px-4 py-4 transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${index > 0 ? "border-t border-border" : ""}`
          return tool.href ? (
            <Link key={tool.title} href={tool.href} className={`${className} hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary`}>
              {row}
            </Link>
          ) : (
            <article key={tool.title} className={className}>{row}</article>
          )
        })}
      </section>
    </main>
  )
}
