import { BarChart3, Building2, ChevronRight, LogOut, Settings, Truck, Users, Wrench } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Intestazione } from '../../components/layout/Intestazione'
import { useAuth } from '../auth/useAuth'
import { useManutenzioniAperte } from '../manutenzione/dati'
import { useSubnoleggi } from '../subnoleggi/dati'

/** Icone colorate come nelle Impostazioni di iOS (colori di sistema Apple) */
type Voce = { icona: ReactNode; titolo: string; a?: string; nota?: string; colore?: string }

const GESTIONE: Voce[] = [
  { icona: <Users />, titolo: 'Clienti e fornitori', a: '/clienti', colore: '#0a84ff' },
  { icona: <BarChart3 />, titolo: 'Statistiche e trend', a: '/statistiche', colore: '#30b0c7' },
  { icona: <Truck />, titolo: 'Sub-noleggi', a: '/subnoleggi', colore: '#ff9f0a' },
  { icona: <Wrench />, titolo: 'Da riparare', a: '/riparazioni', colore: '#ff453a' },
]

function RigaMenu({ voce }: { voce: Voce }) {
  const contenuto = (
    <>
      <span
        className="flex size-8 shrink-0 items-center justify-center rounded-[0.55rem] text-white [&>svg]:size-[18px]"
        style={{ backgroundColor: voce.colore ?? '#8e8e93' }}
      >
        {voce.icona}
      </span>
      <span className="flex-1 font-medium">{voce.titolo}</span>
      {voce.nota && <span className="text-sm text-testo-tenue">{voce.nota}</span>}
      {voce.a && <ChevronRight className="size-4 text-testo-tenue/50" strokeWidth={2.6} />}
    </>
  )
  const classi = 'flex min-h-[3.25rem] items-center gap-3 px-4'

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
      <h2 className="titolo-gruppo">{titolo}</h2>
      <div className="lista-ios overflow-hidden rounded-2xl bg-superficie [--rientro:3.75rem]">
        {children}
      </div>
    </section>
  )
}

export function Altro() {
  const { esci, profilo, sessione } = useAuth()
  const riparazioni = useManutenzioniAperte()
  const nRiparazioni = riparazioni.data?.length
  const subnoleggi = useSubnoleggi()
  const nSub = subnoleggi.data?.filter((s) => s.stato === 'prenotato' || s.stato === 'ritirato').length

  function confermaUscita() {
    if (window.confirm('Vuoi davvero uscire dall\'app?')) void esci()
  }

  return (
    <>
      <Intestazione titolo="Altro" sottotitolo={profilo?.nome || sessione?.user.email} />
      <div className="space-y-6 p-4">
        <Gruppo titolo="Gestione">
          {GESTIONE.map((v) => (
            <RigaMenu key={v.titolo} voce={v.a === '/riparazioni' && nRiparazioni ? { ...v, nota: `${nRiparazioni} aperte` } : v.a === '/subnoleggi' && nSub ? { ...v, nota: `${nSub} in corso` } : v} />
          ))}
        </Gruppo>

        <Gruppo titolo="Account">
          <RigaMenu voce={{ icona: <Building2 />, titolo: 'Dati azienda e listino', a: '/altro/azienda', colore: '#a35ae6' }} />
          <RigaMenu voce={{ icona: <Settings />, titolo: 'Impostazioni', a: '/altro/impostazioni', colore: '#8e8e93' }} />
          <button type="button" onClick={confermaUscita} className="flex min-h-[3.25rem] w-full items-center gap-3 px-4 text-guasto active:bg-superficie-2">
            <span className="flex size-8 items-center justify-center rounded-[0.55rem] bg-guasto text-white [&>svg]:size-[18px]">
              <LogOut />
            </span>
            <span className="font-medium">Esci</span>
          </button>
        </Gruppo>
      </div>
    </>
  )
}
