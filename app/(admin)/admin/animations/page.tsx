"use client"

import * as React from "react"
import { useRouter } from "next/navigation"

import { CsLoading } from "@/components/ds/loading"

const HASH_ROUTES: Record<string, string> = {
  objectifs: "/admin/animations/objectifs",
  defis: "/admin/animations/defis",
  roue: "/admin/animations/roue",
  reseaux: "/admin/animations/reseaux",
  social: "/admin/animations/reseaux",
}

export default function AdminAnimationsPage() {
  const router = useRouter()

  React.useEffect(() => {
    const hash = window.location.hash.replace(/^#/, "")
    router.replace(HASH_ROUTES[hash] ?? "/admin/animations/objectifs")
  }, [router])

  return <CsLoading label="Ouverture des animations" variant="page" bird />
}
