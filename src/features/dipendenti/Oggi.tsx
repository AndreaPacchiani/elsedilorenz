import { CalendarDays, ChevronRight, ClipboardCheck, MapPin, PackageX, Truck, Wallet } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Intestazione } from '../../components/layout/Intestazione'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { inizioGiorno } from '../../lib/date'
import { formatData, formatEuro, formatGiornoEsteso, formatOra } from '../../lib/format'
import { useAuth } from '../auth/useAuth'
import { Agenda } from '../dashboard/Agenda'
import { calcolaAgenda, useMaterialeFuori } from '../dashboard/dati'
import { SchermataErrore } from '../inventario/SchermataErrore'
import { useElencoLavori } from '../lavori/dati'
import { useMancanti } from '../uscite/dati'
import { daPagare, lavoroSvolto, totale, useMieAssegnazioni } from './dati'

function saluto(ora: number): string {
  const h = new Date(ora).getHours()
  if (h < 5) return 'Buonanotte'
  if (h < 13) return 'Buongiorno'
  if (h < 18) return 'Buon pomeriggio'
  return 'Buonasera'
}

/** "ven 12 → dom 14 dic" o "ven 12 dic" */
function periodo(da: string, a: string): string {
  const g = new Intl.DateTimeFormat('it-IT', { weekday: 'short', day: 'numeric' })
  const gm = new Intl.DateTimeFormat('it-IT', { weekday: 'short', day: 'numeric', month: 'short' })
  const x = new Date(da)
  const y = new Date(a)
  if (inizioGiorno(x).getTime() === inizioGiorno(y).getTime()) return gm.format(x)
  return `${x.getMonth() === y.getMonth() ? g.format(x) : gm.format(x)} → ${gm.format(y)}`
}

/**
 * Pagina iniziale del dipendente: cosa fa oggi e domani, il materiale
 * partito che deve tornare, i mancanti da cercare e i prossimi lavori.
 * Vede solo i lavori in cui è in squadra (lo decide il database).
 */
export function Oggi() {
  const { profilo } = useAuth()
  const [ora] = useState(() => Date.now())
  const [titoloGiorno] = useState(() => formatGiornoEsteso(new Date()))
  const lavori = useElencoLavori()
  const mie = useMieAssegnazioni()
  const fuori = useMaterialeFuori()
  const mancanti = useMancanti()

  if (lavori.isError && !lavori.data) {
    return (
      <>
        <Intestazione titolo="Oggi" />
        <SchermataErrore errore={lavori.error} riprova={() => void lavori.refetch()} />
      </>
    )
  }

  const elenco = lavori.data ?? []
  const pronto = !lavori.isPending
  const adesso = new Date(ora)
  const oggi = inizioGiorno(adesso).getTime()
  const domani = new Date(adesso.getFullYear(), adesso.getMonth(), adesso.getDate() + 1).getTime()
  const dopodomani = new Date(adesso.getFullYear(), adesso.getMonth(), adesso.getDate() + 2).getTime()
  const eventiOggi = calcolaAgenda(elenco, oggi, domani, ora, true)
  const eventiDomani = calcolaAgenda(elenco, domani, dopodomani, ora, false)

  // Materiale partito che deve tornare
  const pezziPerLavoro = new Map((fuori.data ?? []).map((r) => [r.lavoro_id, r.pezzi]))
  const lavoriFuori = elenco
    .filter((l) => l.stato === 'fuori')
    .sort((a, b) => a.data_rientro_prevista.localeCompare(b.data_rientro_prevista))

  // Mancanti, per lavoro
  const perLavoro = new Map<string, { lavoro: { id: string; numero: number; nome: string }; pezzi: number }>()
  for (const m of mancanti.data ?? []) {
    const x = perLavoro.get(m.lavoro.id) ?? { lavoro: m.lavoro, pezzi: 0 }
    x.pezzi += m.quantita
    perLavoro.set(m.lavoro.id, x)
  }

  // Prossimi lavori (dopo domani), con la mansione
  const mansione = new Map((mie.data ?? []).map((a) => [a.lavoro_id, a.mansione]))
  const prossimi = elenco
    .filter((l) => (l.stato === 'confermato' || l.stato === 'opzione') && new Date(l.data_uscita).getTime() >= dopodomani)
    .sort((a, b) => a.data_uscita.localeCompare(b.data_uscita))
    .slice(0, 8)

  const daRicevere = totale((mie.data ?? []).filter((a) => daPagare(a) && lavoroSvolto(a.lavoro, adesso)))
  const nessunLavoro = pronto && elenco.length === 0

  return (
    <>
      <Intestazione titolo="Oggi" sottotitolo={titoloGiorno.charAt(0).toUpperCase() + titoloGiorno.slice(1)} />
      <div className="space-y-6 p-4">
        <p className="text-[22px] leading-tight font-bold">
          {saluto(ora)}
          {profilo?.nome ? `, ${profilo.nome}` : ''}
        </p>

        {nessunLavoro ? (
          <StatoVuoto
            icona={<CalendarDays />}
            titolo="Nessun lavoro assegnato"
            testo="Quando il responsabile ti mette nella squadra di un lavoro, lo trovi qui con date, materiale, carico e rientro."
          />
        ) : (
          <>
            <Agenda titolo="Oggi" eventi={eventiOggi} ora={ora} vuoto={pronto ? 'Nessuna uscita o rientro oggi' : 'Caricamento…'} />
            <Agenda titolo="Domani" eventi={eventiDomani} ora={ora} vuoto={pronto ? 'Nessuna uscita o rientro domani' : 'Caricamento…'} />

            {perLavoro.size > 0 && (
              <section aria-label="Mancanti">
                <h2 className="titolo-gruppo text-guasto">Da ritrovare</h2>
                <ul className="lista-ios overflow-hidden rounded-2xl bg-guasto/8 ring-1 ring-guasto/30">
                  {[...perLavoro.values()].map(({ lavoro, pezzi }) => (
                    <li key={lavoro.id}>
                      <Link to={`/lavori/${lavoro.id}`} className="flex min-h-14 items-center gap-3 px-4 py-2 active:opacity-70">
                        <PackageX className="size-6 shrink-0 text-guasto" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold">{lavoro.nome}</span>
                          <span className="block text-sm text-guasto">
                            {pezzi === 1 ? 'Manca 1 pezzo' : `Mancano ${pezzi} pezzi`}: se li trovi, scansionali
                          </span>
                        </span>
                        <ChevronRight className="size-4 shrink-0 text-testo-tenue/50" strokeWidth={2.6} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {lavoriFuori.length > 0 && (
              <section>
                <h2 className="titolo-gruppo">Materiale fuori</h2>
                <ul className="lista-ios overflow-hidden rounded-2xl bg-superficie [--rientro:4.25rem]">
                  {lavoriFuori.map((l) => {
                    const pezzi = pezziPerLavoro.get(l.id)
                    const ritardo = new Date(l.data_rientro_prevista).getTime() < ora
                    return (
                      <li key={l.id} className="flex items-center gap-1 pr-3">
                        <Link to={`/lavori/${l.id}`} className="flex min-w-0 flex-1 items-center gap-3 py-2.5 pl-4 active:opacity-70">
                          <span className={`flex size-9 shrink-0 items-center justify-center rounded-full text-white ${ritardo ? 'bg-guasto' : 'bg-fuori'}`}>
                            <Truck className="size-[18px]" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-semibold">{l.nome}</span>
                            <span className={`block truncate text-sm ${ritardo ? 'font-semibold text-guasto' : 'text-testo-tenue'}`}>
                              {pezzi !== undefined && `${pezzi} ${pezzi === 1 ? 'pezzo deve' : 'pezzi devono'} tornare · `}
                              {ritardo ? 'doveva rientrare' : 'rientro'} {formatData(l.data_rientro_prevista)} {formatOra(l.data_rientro_prevista)}
                            </span>
                          </span>
                        </Link>
                        <Link
                          to={`/lavori/${l.id}/rientro`}
                          className="flex h-8 shrink-0 items-center gap-1 rounded-full bg-testo/[0.08] px-3 text-[13px] font-semibold text-primario"
                          data-tocco
                        >
                          <ClipboardCheck className="size-4" /> Rientro
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              </section>
            )}

            <section>
              <h2 className="titolo-gruppo flex justify-between">
                <span>Prossimi lavori</span>
                <Link to="/calendario" className="font-semibold normal-case text-primario">
                  Calendario
                </Link>
              </h2>
              {prossimi.length === 0 ? (
                <p className="rounded-2xl bg-superficie px-4 py-3.5 text-testo-tenue">{pronto ? 'Nessun altro lavoro in programma' : 'Caricamento…'}</p>
              ) : (
                <ul className="lista-ios overflow-hidden rounded-2xl bg-superficie">
                  {prossimi.map((l) => (
                    <li key={l.id}>
                      <Link to={`/lavori/${l.id}`} className="flex min-h-16 items-center gap-3 px-4 py-2 active:bg-superficie-2">
                        <span className="min-w-0 flex-1">
                          <span className="block text-[13px] font-semibold text-primario first-letter:uppercase">{periodo(l.data_uscita, l.data_rientro_prevista)}</span>
                          <span className="block truncate font-semibold">{l.nome}</span>
                          <span className="block truncate text-sm text-testo-tenue">
                            {[mansione.get(l.id), l.stato === 'opzione' ? 'da confermare' : null].filter(Boolean).join(' · ')}
                            {l.luogo && (
                              <>
                                {(mansione.get(l.id) || l.stato === 'opzione') && ' · '}
                                <MapPin className="inline size-3.5 -translate-y-px" /> {l.luogo}
                              </>
                            )}
                          </span>
                        </span>
                        <ChevronRight className="size-4 shrink-0 text-testo-tenue/50" strokeWidth={2.6} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}

        {daRicevere > 0 && (
          <Link to="/compensi" className="flex items-center gap-3 rounded-2xl bg-superficie px-4 py-3 active:bg-superficie-2">
            <span className="flex size-9 items-center justify-center rounded-full bg-disponibile text-white">
              <Wallet className="size-[18px]" />
            </span>
            <span className="flex-1">
              <span className="block font-semibold">{formatEuro(daRicevere)} da ricevere</span>
              <span className="block text-sm text-testo-tenue">Compensi dei lavori fatti</span>
            </span>
            <ChevronRight className="size-4 text-testo-tenue/50" strokeWidth={2.6} />
          </Link>
        )}
      </div>
    </>
  )
}
