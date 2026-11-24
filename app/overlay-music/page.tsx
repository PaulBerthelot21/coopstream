import { OverlayBodyMode } from "@/components/overlay/overlay-body-mode"
import { OverlayMusic } from "@/components/overlay/overlay-music"

export default async function MusicOverlayPage({ searchParams }: { searchParams: Promise<{ key?: string }> }) {
  const { key } = await searchParams
  return <main className="pointer-events-none w-full bg-transparent p-5"><OverlayBodyMode />{key && /^[a-f0-9-]{36}$/.test(key) && <OverlayMusic musicKey={key} />}</main>
}
