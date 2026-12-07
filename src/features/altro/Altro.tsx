import { ChevronRight, LogOut, Settings, Truck, Users, Wrench } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Intestazione } from '../../components/layout/Intestazione'
import { useAuth } from '../auth/useAuth'

type Voce = { icona: ReactNode; titolo: string; a?: string; nota?: string }

const GESTIONE: Voce[] = [
  { icona: <Truck />, titolo: 'Sub-noleggi', nota: 'Step 7' },
  { icona: <Wrench />, titolo: 'Da riparare', nota: 'Step 5' },
  { icona: <Users />, titolo: 'Clienti e fornitori', nota: 'Step 3' },
]

function RigaMenu({ voce }: { voce: Voce }) {
  const contenuto = (
    <>
      <span className="flex size-10 items-center justify-center rounded-xl bg-superficie-2 text-testo-tenue [&>svg]:size-5">
        {voce.icona}
      </span>
      <span className="flex-1 font-medium">{voce.titolo}</span>
      {voce.nota && <span className="text-sm text-testo-tenue">{voce.nota}</span>}
      {voce.a && <ChevronRight className="size-5 text-testo-tenue" />}
    </>
  )
  const classi = 'flex min-h-16 items-center gap-3 px-4'

  return voce.a ? (
    <Link to={voce.a} className={`${classi} active:bg-superficie-2`}>
      {contenuto}
    </Link>
  ) : (
    <div className={`${classi} opacity-60`} aria-disabled>
      {contenuto}
    </div>
  )
}

function Gruppo({ titolo, children }: { titolo: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 px-1 text-sm font-semibold uppercase tracking-wide text-testo-tenue">{titolo}</h2>
      <div className="divide-y divide-bordo overflow-hidden rounded-2xl border border-bordo bg-superficie">
        {children}
      </div>
    </section>
  )
}

export function Altro() {
  const { esci, profilo, sessione } = useAuth()

  function confermaUscita() {
    if (window.confirm('Vuoi davvero uscire dall\'app?')) void esci()
  }

  return (
    <>
      <Intestazione titolo="Altro" sottotitolo={profilo?.nome || sessione?.user.email} />
      <div className="space-y-6 p-4">
        <Gruppo titolo="Gestione">
          {GESTIONE.map((v) => (
            <RigaMenu key={v.titolo} voce={v} />
          ))}
        </Gruppo>

        <Gruppo titolo="Account">
          <RigaMenu voce={{ icona: <Settings />, titolo: 'Impostazioni', a: '/altro/impostazioni' }} />
          <button type="button" onClick={confermaUscita} className="flex min-h-16 w-full items-center gap-3 px-4 text-guasto active:bg-superficie-2">
            <span className="flex size-10 items-center justify-center rounded-xl bg-guasto/10">
              <LogOut className="size-5" />
            </span>
            <span className="font-medium">Esci</span>
          </button>
        </Gruppo>
      </div>
    </>
  )
}
