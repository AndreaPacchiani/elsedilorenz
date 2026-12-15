import { ChevronRight, HardHat, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Intestazione } from '../../components/layout/Intestazione'
import { Pulsante } from '../../components/ui/Pulsante'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { formatData, formatEuro } from '../../lib/format'
import { useAuth } from '../auth/useAuth'
import { SchermataErrore } from '../inventario/SchermataErrore'
import { daPagare, lavoroSvolto, RUOLI, totale, useAssegnazioni, useProfili } from './dati'
import { Iniziali } from './SquadraLavoro'

/** Elenco di dipendenti e responsabili, con il prossimo lavoro e quanto c'è da pagare */
export function Dipendenti() {
  const { sessione } = useAuth()
  const naviga = useNavigate()
  const profili = useProfili()
  const assegnazioni = useAssegnazioni()
  const [ora] = useState(() => new Date())

  const nuovo = (
    <Link to="/dipendenti/nuovo" aria-label="Nuovo dipendente" className="flex size-12 items-center justify-center rounded-full text-primario active:bg-superficie-2">
      <UserPlus className="size-6" />
    </Link>
  )

  if (profili.isError && !profili.data) {
    return (
      <>
        <Intestazione titolo="Dipendenti" indietro azioni={nuovo} />
        <SchermataErrore errore={profili.error} riprova={() => void profili.refetch()} />
      </>
    )
  }

  const elenco = profili.data ?? []
  const tutte = assegnazioni.data ?? []
  const attivi = elenco.filter((p) => p.attivo)
  const disattivati = elenco.filter((p) => !p.attivo)
  const daPagareTot = totale(tutte.filter((a) => daPagare(a) && lavoroSvolto(a.lavoro, ora)))

  const riga = (p: (typeof elenco)[number]) => {
    const sue = tutte.filter((a) => a.profilo_id === p.id)
    const dovuto = totale(sue.filter((a) => daPagare(a) && lavoroSvolto(a.lavoro, ora)))
    const prossimo = sue
      .map((a) => a.lavoro)
      .filter((l) => (l.stato === 'confermato' || l.stato === 'opzione' || l.stato === 'fuori') && new Date(l.data_rientro_prevista) >= ora)
      .sort((x, y) => x.data_uscita.localeCompare(y.data_uscita))[0]
    return (
      <li key={p.id}>
        <Link to={`/dipendenti/${p.id}`} className="flex min-h-16 items-center gap-3 px-4 py-2 active:bg-superficie-2">
          <Iniziali nome={p.nome} className={p.attivo ? '' : 'opacity-50'} />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">
              {p.nome || 'Senza nome'}
              {p.id === sessione?.user.id && <span className="font-normal text-testo-tenue"> (tu)</span>}
            </span>
            <span className="block truncate text-sm text-testo-tenue">
              {p.ruolo === 'admin' ? RUOLI.admin.etichetta : p.username ? `@${p.username}` : 'Accesso con email'}
              {prossimo && ` · ${prossimo.stato === 'fuori' ? 'ora' : formatData(prossimo.data_uscita)}: ${prossimo.nome}`}
            </span>
          </span>
          {dovuto > 0 && <span className="shrink-0 text-sm font-semibold text-fuori tabular-nums">{formatEuro(dovuto)}</span>}
          <ChevronRight className="size-4 shrink-0 text-testo-tenue/50" strokeWidth={2.6} />
        </Link>
      </li>
    )
  }

  return (
    <>
      <Intestazione
        titolo="Dipendenti"
        sottotitolo={profili.isPending ? 'Caricamento…' : `${attivi.length} ${attivi.length === 1 ? 'attivo' : 'attivi'}${daPagareTot > 0 ? ` · ${formatEuro(daPagareTot)} da pagare` : ''}`}
        indietro
        azioni={nuovo}
      />
      <div className="space-y-6 p-4">
        {profili.isPending ? (
          <div className="h-40 animate-pulse rounded-2xl bg-superficie" />
        ) : attivi.length <= 1 && disattivati.length === 0 ? (
          <StatoVuoto
            icona={<HardHat />}
            titolo="Nessun dipendente"
            testo="Crea un accesso per ogni dipendente: con il suo nome utente vede solo i lavori in cui lo metti in squadra, le sue date e i suoi compensi."
            azione={
              <Pulsante icona={<UserPlus className="size-5" />} onClick={() => naviga('/dipendenti/nuovo')}>
                Nuovo dipendente
              </Pulsante>
            }
          />
        ) : (
          <>
            <section>
              <ul className="lista-ios overflow-hidden rounded-2xl bg-superficie [--rientro:4.25rem]">
                {attivi.map(riga)}
              </ul>
              {daPagareTot > 0 && (
                <p className="mt-2 px-1 text-sm text-testo-tenue">In arancione: compensi di lavori già fatti, ancora da pagare.</p>
              )}
            </section>
            {disattivati.length > 0 && (
              <section>
                <h2 className="titolo-gruppo">Disattivati</h2>
                <ul className="lista-ios overflow-hidden rounded-2xl bg-superficie [--rientro:4.25rem]">
                  {disattivati.map(riga)}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </>
  )
}
