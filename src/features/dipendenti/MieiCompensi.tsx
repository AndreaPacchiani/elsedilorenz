import { ChevronRight, Wallet } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Intestazione } from '../../components/layout/Intestazione'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { formatData, formatEuro } from '../../lib/format'
import { SchermataErrore } from '../inventario/SchermataErrore'
import { daPagare, lavoroSvolto, totale, useMieAssegnazioni, type AssegnazioneConLavoro } from './dati'

/** Riga di un compenso: lavoro, data, mansione e cifra */
export function RigaCompenso({ a, destra }: { a: AssegnazioneConLavoro; destra?: ReactNode }) {
  return (
    <li className="flex items-center gap-2 pr-3">
      <Link to={`/lavori/${a.lavoro.id}`} className="flex min-h-16 min-w-0 flex-1 items-center gap-3 py-2 pl-4 active:opacity-70">
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{a.lavoro.nome}</span>
          <span className="block truncate text-sm text-testo-tenue">
            {formatData(a.lavoro.data_uscita)}
            {a.mansione && ` · ${a.mansione}`}
            {a.pagato_at && ` · pagato il ${formatData(a.pagato_at)}`}
          </span>
        </span>
        <span className="shrink-0 font-semibold tabular-nums">{a.compenso_eur !== null ? formatEuro(Number(a.compenso_eur)) : '—'}</span>
        {!destra && <ChevronRight className="size-4 shrink-0 text-testo-tenue/50" strokeWidth={2.6} />}
      </Link>
      {destra}
    </li>
  )
}

function Gruppo({ titolo, voci, nota }: { titolo: string; voci: AssegnazioneConLavoro[]; nota?: string }) {
  if (voci.length === 0) return null
  return (
    <section>
      <h2 className="titolo-gruppo flex justify-between">
        <span>{titolo}</span>
        <span className="font-normal normal-case tabular-nums">{formatEuro(totale(voci))}</span>
      </h2>
      <ul className="lista-ios overflow-hidden rounded-2xl bg-superficie">
        {voci.map((a) => (
          <RigaCompenso key={a.id} a={a} />
        ))}
      </ul>
      {nota && <p className="mt-2 px-1 text-sm text-testo-tenue">{nota}</p>}
    </section>
  )
}

/** Compensi del dipendente: da ricevere, in programma, già pagati */
export function MieiCompensi() {
  const mie = useMieAssegnazioni()
  const [ora] = useState(() => new Date())

  if (mie.isError && !mie.data) {
    return (
      <>
        <Intestazione titolo="I miei compensi" indietro />
        <SchermataErrore errore={mie.error} riprova={() => void mie.refetch()} />
      </>
    )
  }

  const tutte = (mie.data ?? []).filter((a) => a.lavoro.stato !== 'annullato')
  const perData = (x: AssegnazioneConLavoro, y: AssegnazioneConLavoro) => y.lavoro.data_uscita.localeCompare(x.lavoro.data_uscita)
  const daRicevere = tutte.filter((a) => daPagare(a) && lavoroSvolto(a.lavoro, ora)).sort(perData)
  const inProgramma = tutte.filter((a) => a.pagato_at === null && !lavoroSvolto(a.lavoro, ora)).sort((x, y) => -perData(x, y))
  const pagati = tutte.filter((a) => a.pagato_at !== null).sort((x, y) => (y.pagato_at ?? '').localeCompare(x.pagato_at ?? ''))
  const annoCorrente = ora.getFullYear()
  const pagatiAnno = totale(pagati.filter((a) => new Date(a.pagato_at!).getFullYear() === annoCorrente))

  return (
    <>
      <Intestazione titolo="I miei compensi" indietro />
      <div className="space-y-6 p-4">
        {mie.isPending ? (
          <div className="h-24 animate-pulse rounded-2xl bg-superficie" />
        ) : tutte.length === 0 ? (
          <StatoVuoto icona={<Wallet />} titolo="Nessun compenso" testo="Qui trovi la cifra di ogni lavoro a cui partecipi, quando il responsabile la inserisce." />
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-superficie p-3.5">
                <dt className="text-sm text-testo-tenue">Da ricevere</dt>
                <dd className="mt-1 text-[26px] leading-none font-semibold tabular-nums">{formatEuro(totale(daRicevere))}</dd>
              </div>
              <div className="rounded-2xl bg-superficie p-3.5">
                <dt className="text-sm text-testo-tenue">Ricevuti nel {annoCorrente}</dt>
                <dd className="mt-1 text-[26px] leading-none font-semibold tabular-nums">{formatEuro(pagatiAnno)}</dd>
              </div>
            </dl>
            <Gruppo titolo="Da ricevere" voci={daRicevere} nota="Lavori già fatti e non ancora pagati." />
            <Gruppo titolo="In programma" voci={inProgramma} />
            <Gruppo titolo="Pagati" voci={pagati} />
          </>
        )}
      </div>
    </>
  )
}
