import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { BadgeStato } from '../../components/ui/BadgeStato'
import { Scheda } from '../../components/ui/Scheda'
import { giorniNoleggio } from '../../lib/date'
import { formatData, formatNumero } from '../../lib/format'
import { STATI_LAVORO } from '../../lib/stati'
import { useNoleggiArticolo } from '../lavori/dati'
import { useDisponibilita } from '../lavori/disponibilita'

/** Sulla scheda dell'articolo: quante volte è uscito e i prossimi lavori in cui serve */
export function Noleggi({ articoloId }: { articoloId: string }) {
  const noleggi = useNoleggiArticolo(articoloId)
  const [ora] = useState(() => Date.now())
  // Prossimi 30 giorni: pezzi liberi nel momento peggiore
  const [periodo] = useState(() => ({ da: new Date(ora).toISOString(), a: new Date(ora + 30 * 86_400_000).toISOString() }))
  const disponibilita = useDisponibilita(periodo)
  const d = disponibilita.data?.get(articoloId)
  if (!noleggi.data) return null

  const validi = noleggi.data.filter((n) => n.lavoro.stato !== 'annullato' && n.lavoro.stato !== 'opzione')
  const unAnnoFa = ora - 365 * 86_400_000
  const ultimoAnno = validi.filter((n) => {
    const t = new Date(n.lavoro.data_uscita).getTime()
    return t >= unAnnoFa && t < ora
  })
  const pezziGiorni = ultimoAnno.reduce((s, n) => s + n.quantita * giorniNoleggio(n.lavoro.data_uscita, n.lavoro.data_rientro_prevista), 0)
  const prossimi = noleggi.data
    .filter((n) => n.lavoro.stato !== 'annullato' && new Date(n.lavoro.data_rientro_prevista).getTime() >= ora)
    .reverse()
    .slice(0, 5)

  return (
    <Scheda titolo="Noleggi">
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-superficie-2 p-3">
          <p className="text-xl font-semibold">{formatNumero(ultimoAnno.length)}</p>
          <p className="text-sm text-testo-tenue">lavori negli ultimi 12 mesi</p>
        </div>
        <div className="rounded-xl bg-superficie-2 p-3">
          <p className="text-xl font-semibold">{formatNumero(pezziGiorni)}</p>
          <p className="text-sm text-testo-tenue">pezzi × giorni fuori</p>
        </div>
      </div>
      {d && (
        <p
          className={`mt-2 rounded-xl px-3 py-2.5 text-sm ${d.liberi < 0 ? 'bg-guasto/12 text-guasto' : d.liberi_con_opzioni < 0 ? 'bg-fuori/12 text-fuori' : 'bg-superficie-2'}`}
        >
          Nei prossimi 30 giorni restano liberi almeno <b>{Math.max(0, d.liberi)}</b> su {d.posseduti}
          {d.liberi_con_opzioni < d.liberi && ` (${Math.max(0, d.liberi_con_opzioni)} contando le opzioni)`}
          {d.liberi < 0 && ` · sovrapprenotati di ${-d.liberi}`}
        </p>
      )}
      {prossimi.length > 0 && (
        <>
          <p className="mt-4 mb-1 text-sm font-medium text-testo-tenue">Prossimi lavori</p>
          <ul className="-mx-4 lista-ios border-y border-bordo">
            {prossimi.map((n) => {
              const s = STATI_LAVORO[n.lavoro.stato]
              return (
                <li key={n.lavoro.id}>
                  <Link to={`/lavori/${n.lavoro.id}`} className="flex items-center gap-3 px-4 py-2.5 active:bg-superficie-2">
                    <span className="w-10 shrink-0 text-right font-bold tabular-nums">{n.quantita}×</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{n.lavoro.nome}</span>
                      <span className="block text-sm text-testo-tenue">{formatData(n.lavoro.data_uscita)}</span>
                    </span>
                    <BadgeStato colore={s.colore} etichetta={s.etichetta} tratteggiato={s.tratteggiato} />
                    <ChevronRight className="size-4 shrink-0 text-testo-tenue/50" strokeWidth={2.6} />
                  </Link>
                </li>
              )
            })}
          </ul>
        </>
      )}
      <p className="mt-3 text-xs text-testo-tenue">Volte e pezzi × giorni contano i lavori confermati o svolti; tra i prossimi lavori, le opzioni hanno il bordo tratteggiato.</p>
    </Scheda>
  )
}
