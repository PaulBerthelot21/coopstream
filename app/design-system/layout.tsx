import type { Metadata } from "next"
import { Fraunces } from "next/font/google"

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--cs-font-fraunces",
  display: "swap",
})

export const metadata: Metadata = {
  title: "Design system · CoopStream",
  description: "Atelier graphique privé CoopStream",
}

export default function DesignSystemLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <div className={fraunces.variable}>{children}</div>
}
