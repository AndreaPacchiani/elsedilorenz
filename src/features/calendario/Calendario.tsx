import { CalendarDays, ChevronLeft, ChevronRight, MapPin, UsersRound } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Intestazione } from '../../components/layout/Intestazione'
import { BadgeStato } from '../../components/ui/BadgeStato'
import { Selezione } from '../../components/ui/Selezione'
import { aInputData, chiaveMese, inizioGiorno, nomeMese } from '../../lib/date'
import { formatGiornoEsteso, formatOra } from '../../lib/format'
import { STATI_LAVORO } from '../../lib/stati'
import type { Lavoro, StatoLavoroDb } from '../../types/database'
import { useAuth } from '../auth/useAuth'
import { useAssegnazioni, useProfili } from '../dipendenti/dati'
import { SchermataErrore } from '../inventario/SchermataErrore'
import { useElencoLavori } from '../lavori/dati'

/**
 * Calendario dei lavori, mese per mese. Un lavoro occupa i giorni dalla
 * sua uscita al rientro. Il responsabile vede tutti i lavori (con chi c'è
 * in squadra) e può guardare una persona sola; il dipendente vede i suoi.
 */

const GIORNI_SETTIMANA = ['L', 'M', 'M', 'G', 'V', 'S', 'D']
const NOMI_GIORNI = ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica']

/** Colore della barretta del lavoro nella griglia (come i badge di stato) */
const BARRA: Record<StatoLavoroDb, string> = {
  opzione: 'border border-dashed border-impegnato bg-transparent',
  confermato: 'bg-impegnato',
  fuori: 'bg-fuori',
  rientrato: 'bg-disponibile',
  chiuso: 'bg-dismesso',
  annullato: 'bg-dismesso',
}

const chiaveGiorno = (d: Date) => aInputData(d)

/** Le 6 settimane (da lunedì) che contengono il mese */
function grigliaMese(anno: number, mese: number): Date[] {
  const primo = new Date(anno, mese, 1)
  const spostamento = (primo.getDay() + 6) % 7 // lunedì = 0
  return Array.from({ length: 42 }, (_, i) => new Date(anno, mese, 1 - spostamento + i))
}

/** Giorni (chiavi) occupati da un lavoro, dall'uscita al rientro compresi */
function giorniDelLavoro(l: Pick<Lavoro, 'data_uscita' | 'data_rientro_prevista'>, da: Date, a: Date): string[] {
  const inizio = new Date(Math.max(inizioGiorno(new Date(l.data_uscita)).getTime(), da.getTime()))
  const fine = new Date(Math.min(inizioGiorno(new Date(l.data_rientro_prevista)).getTime(), a.getTime()))
  const giorni: string[] = []
  for (let d = new Date(inizio); d <= fine; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) giorni.push(chiaveGiorno(d))
  return giorni
}

function stessoGiorno(iso: string, giorno: Date): boolean {
  return inizioGiorno(new Date(iso)).getTime() === giorno.getTime()
}

export function Calendario() {
  const { admin, sessione } = useAuth()
  const lavori = useElencoLavori()
  const assegnazioni = useAssegnazioni()
  const profili = useProfili()
  const [oggi] = useState(() => inizioGiorno(new Date()))
  const [mese, setMese] = useState(() => new Date(oggi.getFullYear(), oggi.getMonth(), 1))
  const [scelto, setScelto] = useState<Date>(oggi)
  const [persona, setPersona] = useState('')

  const griglia = useMemo(() => grigliaMese(mese.getFullYear(), mese.getMonth()), [mese])
  const nomi = useMemo(() => new Map((profili.data ?? []).map((p) => [p.id, p.nome])), [profili.data])

  // Squadra di ogni lavoro (per il responsabile: nomi; per il dipendente: la sua mansione)
  const squadra = useMemo(() => {
    const m = new Map<string, { profilo_id: string; mansione: string | null }[]>()
    for (const a of assegnazioni.data ?? []) m.set(a.lavoro_id, [...(m.get(a.lavoro_id) ?? []), { profilo_id: a.profilo_id, mansione: a.mansione }])
    return m
  }, [assegnazioni.data])

  const visibili = useMemo(
    () =>
      (lavori.data ?? []).filter(
        (l) => l.stato !== 'annullato' && (!persona || (squadra.get(l.id) ?? []).some((s) => s.profilo_id === persona)),
      ),
    [lavori.data, persona, squadra],
  )

  // Lavori per giorno nella griglia visibile
  const perGiorno = useMemo(() => {
    const m = new Map<string, Lavoro[]>()
    const da = griglia[0]
    const a = griglia[griglia.length - 1]
    for (const l of visibili) {
      for (const g of giorniDelLavoro(l, da, a)) m.set(g, [...(m.get(g) ?? []), l])
    }
    for (const lista of m.values()) lista.sort((x, y) => x.data_uscita.localeCompare(y.data_uscita))
    return m
  }, [visibili, griglia])

  if (lavori.isError && !lavori.data) {
    return (
      <>
        <Intestazione titolo="Calendario" />
        <SchermataErrore errore={lavori.error} riprova={() => void lavori.refetch()} />
      </>
    )
  }

  const delGiorno = perGiorno.get(chiaveGiorno(scelto)) ?? []
  const meseCorrente = mese.getMonth()
  const fineMese = new Date(mese.getFullYear(), mese.getMonth() + 1, 0)
  const nelMese = visibili.filter((l) => giorniDelLavoro(l, mese, fineMese).length > 0).length
  const cambiaMese = (delta: number) => {
    const nuovo = new Date(mese.getFullYear(), mese.getMonth() + delta, 1)
    setMese(nuovo)
    setScelto(nuovo.getMonth() === oggi.getMonth() && nuovo.getFullYear() === oggi.getFullYear() ? oggi : nuovo)
  }
  const persone = (profili.data ?? []).filter((p) => p.attivo)
  const titoloGiorno = formatGiornoEsteso(scelto)

  return (
    <>
      <Intestazione
        titolo={admin ? 'Calendario' : 'Le mie date'}
        sottotitolo={lavori.isPending ? 'Caricamento…' : `${nelMese} ${nelMese === 1 ? 'lavoro' : 'lavori'} in ${nomeMese(chiaveMese(mese)).toLowerCase()}`}
        indietro={admin}
      />
      <div className="space-y-4 px-4 pt-2 pb-4">
        {admin && persone.length > 0 && (
          <Selezione etichetta="Di chi" value={persona} onChange={(e) => setPersona(e.target.value)}>
            <option value="">Tutti i lavori</option>
            {persone.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
                {p.id === sessione?.user.id ? ' (tu)' : ''}
              </option>
            ))}
          </Selezione>
        )}

        <section className="rounded-2xl bg-superficie p-3" aria-label="Mese">
          <div className="mb-2 flex items-center justify-between">
            <button type="button" onClick={() => cambiaMese(-1)} aria-label="Mese prima" className="flex size-11 items-center justify-center rounded-full text-primario active:bg-superficie-2">
              <ChevronLeft className="size-6" />
            </button>
            <div className="flex flex-col items-center">
              <h2 className="text-[17px] font-semibold">{nomeMese(chiaveMese(mese))}</h2>
              {(mese.getMonth() !== oggi.getMonth() || mese.getFullYear() !== oggi.getFullYear() || scelto.getTime() !== oggi.getTime()) && (
                <button
                  type="button"
                  onClick={() => {
                    setMese(new Date(oggi.getFullYear(), oggi.getMonth(), 1))
                    setScelto(oggi)
                  }}
                  className="text-sm font-semibold text-primario"
                >
                  Vai a oggi
                </button>
              )}
            </div>
            <button type="button" onClick={() => cambiaMese(1)} aria-label="Mese dopo" className="flex size-11 items-center justify-center rounded-full text-primario active:bg-superficie-2">
              <ChevronRight className="size-6" />
            </button>
          </div>

          <div className="grid grid-cols-7 text-center text-[12px] font-semibold text-testo-tenue" aria-hidden>
            {GIORNI_SETTIMANA.map((g, i) => (
              <span key={i} className="py-1">
                {g}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-y-1">
            {griglia.map((d, i) => {
              const chiave = chiaveGiorno(d)
              const lavoriGiorno = perGiorno.get(chiave) ?? []
              const fuoriMese = d.getMonth() !== meseCorrente
              const eOggi = d.getTime() === oggi.getTime()
              const eScelto = d.getTime() === scelto.getTime()
              return (
                <button
                  key={chiave}
                  type="button"
                  onClick={() => setScelto(d)}
                  aria-pressed={eScelto}
                  aria-label={`${NOMI_GIORNI[i % 7]} ${d.getDate()}: ${lavoriGiorno.length ? `${lavoriGiorno.length} ${lavoriGiorno.length === 1 ? 'lavoro' : 'lavori'}` : 'nessun lavoro'}`}
                  className={[
                    'flex min-h-[3.4rem] flex-col items-center gap-1 rounded-xl pt-1 pb-1.5',
                    eScelto ? 'bg-primario/12' : 'active:bg-superficie-2',
                    fuoriMese ? 'opacity-40' : '',
                  ].join(' ')}
                >
                  <span
                    className={[
                      'flex size-7 items-center justify-center rounded-full text-[15px] tabular-nums',
                      eOggi ? 'bg-primario-pieno font-bold text-su-primario' : eScelto ? 'font-bold text-primario' : '',
                    ].join(' ')}
                  >
                    {d.getDate()}
                  </span>
                  <span className="flex w-full flex-col items-center gap-0.5 px-1.5" aria-hidden>
                    {lavoriGiorno.slice(0, 3).map((l) => (
                      <span key={l.id} className={`h-1.5 w-full max-w-7 rounded-full ${BARRA[l.stato]}`} />
                    ))}
                    {lavoriGiorno.length > 3 && <span className="text-[10px] leading-none font-semibold text-testo-tenue">+{lavoriGiorno.length - 3}</span>}
                  </span>
                </button>
              )
            })}
          </div>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 px-1 text-[12px] text-testo-tenue" aria-label="Legenda">
            {(['opzione', 'confermato', 'fuori', 'rientrato'] as const).map((s) => (
              <li key={s} className="flex items-center gap-1.5">
                <span className={`h-1.5 w-4 rounded-full ${BARRA[s]}`} aria-hidden />
                {STATI_LAVORO[s].etichetta}
              </li>
            ))}
          </ul>
        </section>

        <section aria-live="polite">
          <h2 className="titolo-gruppo first-letter:uppercase">{titoloGiorno}</h2>
          {delGiorno.length === 0 ? (
            <p className="flex items-center gap-2 rounded-2xl bg-superficie px-4 py-3.5 text-testo-tenue">
              <CalendarDays className="size-5" /> {lavori.isPending ? 'Caricamento…' : admin && !persona ? 'Nessun lavoro' : 'Libero'}
            </p>
          ) : (
            <ul className="lista-ios overflow-hidden rounded-2xl bg-superficie">
              {delGiorno.map((l) => {
                const stato = STATI_LAVORO[l.stato]
                const esce = stessoGiorno(l.data_uscita, scelto)
                const rientra = stessoGiorno(l.data_rientro_prevista, scelto)
                const quando = [esce && `esce alle ${formatOra(l.data_uscita)}`, rientra && `rientra alle ${formatOra(l.data_rientro_prevista)}`]
                  .filter(Boolean)
                  .join(', ')
                const membri = squadra.get(l.id) ?? []
                const mia = membri.find((m) => m.profilo_id === sessione?.user.id)
                return (
                  <li key={l.id}>
                    <Link to={`/lavori/${l.id}`} className="flex min-h-16 items-center gap-3 px-4 py-2.5 active:bg-superficie-2">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{l.nome}</span>
                        <span className="block truncate text-sm text-testo-tenue first-letter:uppercase">
                          {quando || 'in corso'}
                          {!admin && mia?.mansione && ` · ${mia.mansione}`}
                        </span>
                        {l.luogo && (
                          <span className="flex items-center gap-1 truncate text-sm text-testo-tenue">
                            <MapPin className="size-3.5 shrink-0" /> <span className="truncate">{l.luogo}</span>
                          </span>
                        )}
                        {admin && (
                          <span className={`flex items-center gap-1 truncate text-sm ${membri.length ? 'text-testo-tenue' : 'text-fuori'}`}>
                            <UsersRound className="size-3.5 shrink-0" />
                            <span className="truncate">
                              {membri.length ? membri.map((m) => nomi.get(m.profilo_id) ?? '?').join(', ') : 'Squadra da fare'}
                            </span>
                          </span>
                        )}
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1">
                        <BadgeStato colore={stato.colore} etichetta={stato.etichetta} tratteggiato={stato.tratteggiato} />
                        <span className="text-[12px] text-testo-tenue">#{l.numero}</span>
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}
