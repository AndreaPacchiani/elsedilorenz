import { RefreshCw, TriangleAlert } from 'lucide-react'
import { useEffect } from 'react'
import { useRouteError } from 'react-router'
import { Pulsante } from '../components/ui/Pulsante'
import { StatoVuoto } from '../components/ui/StatoVuoto'

/**
 * Le pagine si scaricano quando servono: se nel frattempo è uscita una nuova
 * versione, il pezzo vecchio può non esistere più. In quel caso basta
 * ricaricare (una volta sola, per non girare a vuoto senza rete).
 */
function pezzoMancante(errore: unknown): boolean {
  const testo = errore instanceof Error ? `${errore.name} ${errore.message}` : String(errore)
  return /dynamically imported module|Importing a module script failed|error loading dynamically|ChunkLoadError/i.test(testo)
}

const CHIAVE = 'magazzino-ricaricato'

/** Pagina mostrata se qualcosa va storto in modo imprevisto */
export function ErroreApp() {
  const errore = useRouteError()
  const nuovaVersione = pezzoMancante(errore)

  useEffect(() => {
    console.error(errore)
    if (nuovaVersione && !sessionStorage.getItem(CHIAVE)) {
      sessionStorage.setItem(CHIAVE, '1')
      window.location.reload()
    }
  }, [errore, nuovaVersione])

  if (nuovaVersione) {
    return (
      <div className="pt-safe flex min-h-dvh items-center justify-center">
        <StatoVuoto
          icona={<RefreshCw />}
          titolo="Pagina non scaricata"
          testo="Forse manca la rete, oppure è uscita una versione nuova dell'app. Controlla la connessione e aggiorna."
          azione={
            <Pulsante
              onClick={() => {
                sessionStorage.removeItem(CHIAVE)
                window.location.reload()
              }}
            >
              Aggiorna
            </Pulsante>
          }
        />
      </div>
    )
  }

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
