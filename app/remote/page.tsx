import type { Metadata } from "next"

import { RemotePanel } from "@/components/remote/remote-panel"

export const metadata: Metadata = {
  title: "Télécommande potes",
  description: "Déclenche toasts, sons et gages pendant le live",
}

export default async function RemotePage({
  searchParams,
}: {
  searchParams?: Promise<{ coopstreamKey?: string }>
}) {
  const sp = searchParams ? await searchParams : undefined
  const initialKey =
    typeof sp?.coopstreamKey === "string" ? sp.coopstreamKey.trim() : ""

  return (
    <main className="min-h-dvh bg-background">
      <RemotePanel initialKey={initialKey} />
    </main>
  )
}
