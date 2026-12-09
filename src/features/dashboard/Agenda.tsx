import { ArrowDownLeft, ArrowUpRight, Check, ClipboardCheck, Truck } from 'lucide-react'
import { Link } from 'react-router'
import { formatOra } from '../../lib/format'
import { distanzaGiorni, type Evento } from './dati'

/**
 * Agenda di un giorno: uscite e rientri, con l'azione del momento
 * (Carico, Rientro). Usata dalla dashboard e dalla pagina "Oggi" dei dipendenti.
 */

/** Una riga dell'agenda: uscita o rientro, con l'azione del momento */
function RigaEvento({ e, ora }: { e: Evento; ora: number }) {
  const l = e.lavoro
  const uscita = e.tipo === 'uscita'
  const colore = e.inRitardo ? 'bg-guasto' : e.fatto ? 'bg-disponibile' : uscita ? 'bg-fuori' : 'bg-impegnato'
  const Icona = e.fatto ? Check : uscita ? ArrowUpRight : ArrowDownLeft

  let stato: string
  if (e.fatto) stato = uscita ? 'Uscito' : 'Rientrato'
  else if (e.inRitardo) {
    const quando = distanzaGiorni(e.quando, ora)
    stato = uscita
      ? `Doveva uscire ${quando === 'oggi' ? 'alle ' + formatOra(e.quando) : quando}`
      : `In ritardo ${quando === 'oggi' ? 'dalle ' + formatOra(e.quando) : quando === 'ieri' ? 'da ieri' : 'da ' + quando.replace(' fa', '')}`
  } else stato = `${uscita ? 'Esce' : 'Rientra'} alle ${formatOra(e.quando)}`
  if (l.stato === 'opzione') stato += ' · opzione da confermare'

  const azione =
    !e.fatto && uscita && l.stato === 'confermato'
      ? { a: `/lavori/${l.id}/carico`, testo: 'Carico', icona: <Truck className="size-4" /> }
      : !e.fatto && !uscita && l.stato === 'fuori'
        ? { a: `/lavori/${l.id}/rientro`, testo: 'Rientro', icona: <ClipboardCheck className="size-4" /> }
        : null

  return (
    <li className="flex items-center gap-1 pr-3">
      <Link to={`/lavori/${l.id}`} className="flex min-w-0 flex-1 items-center gap-3 py-2.5 pl-4 active:opacity-70">
        <span className={`flex size-9 shrink-0 items-center justify-center rounded-full text-white ${colore}`}>
          <Icona className="size-[18px]" strokeWidth={2.4} />
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block truncate font-semibold ${e.fatto ? 'text-testo-tenue' : ''}`}>{l.nome}</span>
          <span className="block truncate text-sm text-testo-tenue">
            #{l.numero}
            {l.cliente && ` · ${l.cliente.ragione_sociale}`}
            {l.luogo && ` · ${l.luogo}`}
          </span>
          <span className={`block truncate text-[13px] ${e.inRitardo ? 'font-semibold text-guasto' : 'text-testo-tenue'}`}>{stato}</span>
        </span>
      </Link>
      {azione && (
        <Link
          to={azione.a}
          className="flex h-8 shrink-0 items-center gap-1 rounded-full bg-testo/[0.08] px-3 text-[13px] font-semibold text-primario"
          data-tocco
        >
          {azione.icona}
          {azione.testo}
        </Link>
      )}
    </li>
  )
}

export function Agenda({ titolo, eventi, ora, vuoto }: { titolo: string; eventi: Evento[]; ora: number; vuoto: string }) {
  const uscite = eventi.filter((e) => e.tipo === 'uscita').length
  const rientri = eventi.length - uscite
  return (
    <section>
      <h2 className="titolo-gruppo flex justify-between">
        <span>{titolo}</span>
        {eventi.length > 0 && (
          <span className="font-normal normal-case">
            {[uscite && (uscite === 1 ? '1 uscita' : `${uscite} uscite`), rientri && (rientri === 1 ? '1 rientro' : `${rientri} rientri`)].filter(Boolean).join(' · ')}
          </span>
        )}
      </h2>
      {eventi.length === 0 ? (
        <p className="rounded-2xl bg-superficie px-4 py-3.5 text-testo-tenue">{vuoto}</p>
      ) : (
        <ul className="lista-ios overflow-hidden rounded-2xl bg-superficie [--rientro:4.25rem]">
          {eventi.map((e) => (
            <RigaEvento key={e.tipo + e.lavoro.id} e={e} ora={ora} />
          ))}
        </ul>
      )}
    </section>
  )
}

