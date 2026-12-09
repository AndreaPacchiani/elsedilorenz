import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { BadgeStato } from '../../components/ui/BadgeStato'
import { STATI_LAVORO } from '../../lib/stati'
import type { Lavoro } from '../../types/database'
import { periodoLavoro } from './dati'

const fmtGiorno = new Intl.DateTimeFormat('it-IT', { day: 'numeric', timeZone: 'Europe/Rome' })
const fmtMese = new Intl.DateTimeFormat('it-IT', { month: 'short', timeZone: 'Europe/Rome' })
/** Riga di un lavoro negli elenchi: data di uscita in evidenza, nome, cliente, stato */
export function RigaLavoro({ lavoro: l, senzaCliente = false, nota }: { lavoro: Lavoro; senzaCliente?: boolean; /** riga in più (es. "doveva rientrare ieri") */ nota?: ReactNode }) {
  const uscita = new Date(l.data_uscita)
  const stato = STATI_LAVORO[l.stato]
  const spento = l.stato === 'annullato'
  return (
    <Link to={`/lavori/${l.id}`} className="flex min-h-18 items-center gap-3 px-3 py-2.5 active:bg-superficie-2">
      <span className={`flex w-12 shrink-0 flex-col items-center rounded-xl bg-superficie-2 py-1.5 ${spento ? 'opacity-50' : ''}`}>
        <span className="text-lg leading-tight font-bold tabular-nums">{fmtGiorno.format(uscita)}</span>
        <span className="text-xs uppercase text-testo-tenue">{fmtMese.format(uscita).replace('.', '')}</span>
      </span>
      <div className="min-w-0 flex-1">
        <p className={`truncate font-semibold ${spento ? 'text-testo-tenue line-through' : ''}`}>{l.nome}</p>
        <p className="truncate text-sm text-testo-tenue">
          #{l.numero}
          {!senzaCliente && l.cliente && ` · ${l.cliente.ragione_sociale}`}
          {l.luogo && ` · ${l.luogo}`}
        </p>
        <p className="truncate text-xs text-testo-tenue">{periodoLavoro(l)}</p>
        {nota && <div className="mt-0.5 text-sm">{nota}</div>}
      </div>
      <BadgeStato colore={stato.colore} etichetta={stato.etichetta} tratteggiato={stato.tratteggiato} />
      <ChevronRight className="size-4 shrink-0 text-testo-tenue/50" strokeWidth={2.6} />
    </Link>
  )
}
