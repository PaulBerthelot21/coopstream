import { CsLoading } from "@/components/ds/loading"

export default function ProgrammationLoading() {
  return (
    <main className="cs-page">
      <header className="cs-page-header">
        <div>
          <p className="cs-kicker">Live</p>
          <h1 className="cs-display" style={{ fontSize: "clamp(28px, 4vw, 38px)", margin: "8px 0" }}>
            Programmation
          </h1>
        </div>
      </header>
      <CsLoading label="Chargement de la programmation" variant="page" bird />
    </main>
  )
}
