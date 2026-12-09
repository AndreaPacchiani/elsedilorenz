import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { BadgeStato } from '../../components/ui/BadgeStato'
import { formatEuro } from '../../lib/format'
import { STATI_SUBNOLEGGIO } from '../../lib/stati'
import type { Subnoleggio } from '../../types/database'
import { periodoLavoro, type SubnoleggioLavoro } from '../lavori/dati'
import { descriviRighe, inRitardo } from './dati'

/** Una riga dell'elenco: fornitore, cosa, quando, per quale lavoro */
export function RigaSubnoleggio({ s, senzaLavoro = false }: { s: SubnoleggioLavoro & { lavoro?: Subnoleggio['lavoro'] }; senzaLavoro?: boolean }) {
  const ritardo = inRitardo(s)
  const stato = STATI_SUBNOLEGGIO[s.stato]
  return (
    <Link to={`/subnoleggi/${s.id}`} className="flex min-h-18 items-center gap-3 px-4 py-2.5 active:bg-superficie-2">
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{s.fornitore.ragione_sociale}</p>
        <p className="truncate text-sm">{descriviRighe(s.righe) || 'Materiale da indicare'}</p>
        <p className={`truncate text-xs ${ritardo ? 'font-semibold text-guasto' : 'text-testo-tenue'}`}>
          {periodoLavoro({ data_uscita: s.data_ritiro, data_rientro_prevista: s.data_riconsegna })}
          {ritardo && ' · da riconsegnare!'}
          {!senzaLavoro && s.lavoro && ` · #${s.lavoro.numero} ${s.lavoro.nome}`}
          {s.costo_eur !== null && ` · ${formatEuro(s.costo_eur)}`}
        </p>
      </div>
      {ritardo ? <BadgeStato colore="guasto" etichetta="In ritardo" /> : <BadgeStato colore={stato.colore} etichetta={stato.etichetta} tratteggiato={stato.tratteggiato} />}
      <ChevronRight className="size-4 shrink-0 text-testo-tenue/50" strokeWidth={2.6} />
    </Link>
  )
}
