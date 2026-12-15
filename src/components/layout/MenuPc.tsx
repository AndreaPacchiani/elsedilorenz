import { BarChart3, Building2, CalendarDays, ClipboardList, HardHat, LayoutDashboard, LogOut, Package, ScanLine, Settings, Sun, Truck, Users, Van, Wallet, Wrench } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { useAuth } from '../../features/auth/useAuth'
import { scadenzeDaGuardare, useFurgoni } from '../../features/furgoni/dati'
import { useManutenzioniAperte } from '../../features/manutenzione/dati'
import { useSubnoleggi } from '../../features/subnoleggi/dati'

type Voce = { a: string; titolo: string; icona: ReactNode; anche?: string[]; nota?: number; spiega?: string }

/** La voce è quella della pagina aperta (o di una sua sottopagina) */
function eAperta(v: Voce, percorso: string): boolean {
  if (v.a === '/') return percorso === '/' || (v.anche ?? []).some((b) => percorso.startsWith(b + '/'))
  return [v.a, ...(v.anche ?? [])].some((b) => percorso === b || percorso.startsWith(b + '/'))
}

function VoceMenu({ voce }: { voce: Voce }) {
  const { pathname } = useLocation()
  const attiva = eAperta(voce, pathname)
  return (
    <li>
      <Link
        to={voce.a}
        aria-current={attiva ? 'page' : undefined}
        className={[
          'flex min-h-10 items-center gap-3 rounded-xl px-3 text-[16px] font-medium [&>svg]:size-5 [&>svg]:shrink-0',
          attiva ? 'bg-primario-pieno text-su-primario' : 'text-testo',
        ].join(' ')}
      >
        {voce.icona}
        <span className="min-w-0 flex-1 truncate">{voce.titolo}</span>
        {!!voce.nota && (
          <span
            title={voce.spiega}
            className={`min-w-6 rounded-full px-1.5 text-center text-sm leading-6 font-semibold tabular-nums ${attiva ? 'bg-white/20' : 'bg-testo/10'}`}
          >
            {voce.nota}
          </span>
        )}
      </Link>
    </li>
  )
}

function Gruppo({ titolo, voci }: { titolo?: string; voci: Voce[] }) {
  return (
    <div>
      {titolo && <p className="mb-1 px-3 text-sm font-medium text-testo-tenue">{titolo}</p>}
      <ul className="space-y-0.5">
        {voci.map((v) => (
          <VoceMenu key={v.a} voce={v} />
        ))}
      </ul>
    </div>
  )
}

function VociResponsabile() {
  const riparazioni = useManutenzioniAperte().data?.length
  const sub = useSubnoleggi().data?.filter((s) => s.stato === 'prenotato' || s.stato === 'ritirato').length
  const scadenze = scadenzeDaGuardare(useFurgoni().data ?? []).length
  return (
    <>
      <Gruppo
        voci={[
          { a: '/', titolo: 'Dashboard', icona: <LayoutDashboard />, anche: ['/situazione'] },
          { a: '/lavori', titolo: 'Lavori', icona: <ClipboardList />, anche: ['/preventivi'] },
          { a: '/calendario', titolo: 'Calendario', icona: <CalendarDays /> },
          { a: '/inventario', titolo: 'Inventario', icona: <Package /> },
          { a: '/scansiona', titolo: 'Scansiona un codice', icona: <ScanLine /> },
        ]}
      />
      <Gruppo
        titolo="Gestione"
        voci={[
          { a: '/clienti', titolo: 'Clienti e fornitori', icona: <Users /> },
          { a: '/riparazioni', titolo: 'Da riparare', icona: <Wrench />, nota: riparazioni, spiega: 'Riparazioni aperte' },
          { a: '/subnoleggi', titolo: 'Sub-noleggi', icona: <Truck />, nota: sub, spiega: 'Sub-noleggi in corso' },
          { a: '/dipendenti', titolo: 'Dipendenti', icona: <HardHat /> },
          { a: '/furgoni', titolo: 'Furgoni', icona: <Van />, nota: scadenze, spiega: 'Scadenze da guardare' },
          { a: '/statistiche', titolo: 'Statistiche', icona: <BarChart3 /> },
        ]}
      />
    </>
  )
}

const DIPENDENTE: Voce[] = [
  { a: '/', titolo: 'Oggi', icona: <Sun />, anche: ['/lavori'] },
  { a: '/calendario', titolo: 'Le mie date', icona: <CalendarDays /> },
  { a: '/inventario', titolo: 'Inventario', icona: <Package /> },
  { a: '/scansiona', titolo: 'Scansiona un codice', icona: <ScanLine /> },
  { a: '/compensi', titolo: 'I miei compensi', icona: <Wallet /> },
]

/**
 * Menu di sinistra sugli schermi grandi: tutte le pagine scritte per esteso e
 * sempre in vista, al posto della barra in basso del telefono (che sul
 * computer copriva il contenuto e nascondeva metà delle pagine sotto «Altro»).
 */
export function MenuPc() {
  const { admin, profilo, esci } = useAuth()

  function confermaUscita() {
    if (window.confirm("Vuoi davvero uscire dall'app?")) void esci()
  }

  return (
    <nav
      data-menu-pc
      aria-label="Menu principale"
      className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col gap-4 overflow-y-auto border-r border-bordo bg-superficie px-3 py-4 lg:flex"
    >
      <Link to="/altro/impostazioni" className="block truncate rounded-xl px-3 py-1.5 text-[17px] font-semibold" title="Il mio profilo">
        {profilo?.nome || 'Magazzino'}
      </Link>
      {admin ? <VociResponsabile /> : <Gruppo voci={DIPENDENTE} />}
      <div className="mt-auto border-t border-bordo pt-3">
        <Gruppo
          voci={[
            ...(admin ? [{ a: '/altro/azienda', titolo: 'Dati azienda', icona: <Building2 /> }] : []),
            { a: '/altro/impostazioni', titolo: 'Impostazioni', icona: <Settings /> },
          ]}
        />
        <button
          type="button"
          onClick={confermaUscita}
          className="mt-0.5 flex min-h-10 w-full items-center gap-3 rounded-xl px-3 text-[16px] font-medium text-guasto"
        >
          <LogOut className="size-5" /> Esci
        </button>
      </div>
    </nav>
  )
}
