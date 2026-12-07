import { CheckCircle2, Circle } from 'lucide-react'
import { useState } from 'react'
import { Intestazione } from '../../components/layout/Intestazione'
import { Scheda } from '../../components/ui/Scheda'
import { formatGiornoEsteso } from '../../lib/format'
import { useAuth } from '../auth/useAuth'

// Avanzamento del progetto: questa scheda sparirà quando arriverà la
// dashboard vera (step 8).
const STEP = [
  { n: 1, nome: 'Accesso, navigazione, app installabile', fatto: true },
  { n: 2, nome: 'Inventario e scanner', fatto: false },
  { n: 3, nome: 'Clienti, fornitori e lavori', fatto: false },
  { n: 4, nome: 'Disponibilità per date', fatto: false },
  { n: 5, nome: 'Manutenzione', fatto: false },
  { n: 6, nome: 'Uscita e rientro', fatto: false },
  { n: 7, nome: 'Sub-noleggi', fatto: false },
  { n: 8, nome: 'Dashboard', fatto: false },
]

export function Dashboard() {
  const { profilo } = useAuth()
  const [oggi] = useState(() => formatGiornoEsteso(new Date()))

  return (
    <>
      <Intestazione titolo="Dashboard" sottotitolo={oggi.charAt(0).toUpperCase() + oggi.slice(1)} />
      <div className="space-y-4 p-4">
        <Scheda>
          <p className="text-lg font-semibold">Ciao{profilo?.nome ? `, ${profilo.nome}` : ''}!</p>
          <p className="mt-1 text-testo-tenue">
            Qui vedrai uscite e rientri del giorno, i ritardi in rosso, il materiale fuori e quello da
            riparare.
          </p>
        </Scheda>

        <Scheda titolo="Avanzamento dell'app">
          <ol className="space-y-2.5">
            {STEP.map((s) => (
              <li key={s.n} className="flex items-center gap-3">
                {s.fatto ? (
                  <CheckCircle2 className="size-5 shrink-0 text-disponibile" aria-label="Fatto" />
                ) : (
                  <Circle className="size-5 shrink-0 text-testo-tenue/60" aria-label="Da fare" />
                )}
                <span className={s.fatto ? '' : 'text-testo-tenue'}>
                  {s.n}. {s.nome}
                </span>
              </li>
            ))}
          </ol>
        </Scheda>
      </div>
    </>
  )
}
