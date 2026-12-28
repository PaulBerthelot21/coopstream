import { CsLoading } from "@/components/ds/loading"

export default function MessagesLoading() {
  return (
    <main className="cs-page">
      <header className="cs-page-header">
        <div>
          <p className="cs-kicker">Live</p>
          <h1 className="cs-display" style={{ fontSize: "clamp(28px, 4vw, 38px)", margin: "8px 0" }}>
            Messages
          </h1>
        </div>
      </header>
      <CsLoading label="Chargement des messages" variant="page" bird />
    </main>
  )
}
