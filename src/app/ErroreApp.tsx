import { TriangleAlert } from 'lucide-react'
import { useRouteError } from 'react-router'
import { Pulsante } from '../components/ui/Pulsante'
import { StatoVuoto } from '../components/ui/StatoVuoto'

/** Pagina mostrata se qualcosa va storto in modo imprevisto */
export function ErroreApp() {
  const errore = useRouteError()
  console.error(errore)

  return (
    <div className="pt-safe flex min-h-dvh items-center justify-center">
      <StatoVuoto
        icona={<TriangleAlert />}
        titolo="Qualcosa è andato storto"
        testo="Ricarica l'app. Se il problema si ripete, segnati cosa stavi facendo."
        azione={<Pulsante onClick={() => window.location.assign('/')}>Ricarica</Pulsante>}
      />
    </div>
  )
}
