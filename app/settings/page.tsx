import { redirect } from "next/navigation"

export default function SettingsPage() {
  redirect("/espace?section=preferences")
}
