import { Plus, Truck } from 'lucide-react'
import { Link } from 'react-router'
import { Scheda } from '../../components/ui/Scheda'
import { formatEuro } from '../../lib/format'
import type { LavoroCompleto } from '../lavori/dati'
import { linkSubnoleggia, subAttivo, useSubnoleggi } from './dati'
import { RigaSubnoleggio } from './RigaSubnoleggio'

/** Si può ancora prendere materiale a noleggio per il lavoro? */
function aperto(l: LavoroCompleto): boolean {
  return l.stato === 'opzione' || l.stato === 'confermato' || l.stato === 'fuori'
}

/** Sub-noleggi del lavoro, sulla sua scheda */
export function SubnoleggiLavoro({ lavoro }: { lavoro: LavoroCompleto }) {
  if (lavoro.parziale) return null
  const sub = lavoro.subnoleggi
  if (!sub.length && !aperto(lavoro)) return null
  const attivi = sub.filter((s) => subAttivo(s.stato))
  const costo = attivi.reduce((t, s) => t + Number(s.costo_eur ?? 0), 0)

  const azione = aperto(lavoro) && (
    <Link to={linkSubnoleggia(lavoro.id)} className="-my-2 flex min-h-10 items-center gap-1 rounded-full px-2 text-sm font-semibold text-primario">
      <Truck className="size-4" /> Sub-noleggia
    </Link>
  )

  return (
    <Scheda titolo={`Sub-noleggi${attivi.length ? ` · ${attivi.length}` : ''}`} azione={azione}>
      {sub.length === 0 ? (
        <p className="text-sm text-testo-tenue">Materiale preso da altri service per questo lavoro: non ce n'è.</p>
      ) : (
        <>
          <div className="-mx-4 lista-ios border-y border-bordo">
            {sub.map((s) => (
              <RigaSubnoleggio key={s.id} s={s} senzaLavoro />
            ))}
          </div>
          {costo > 0 && (
            <p className="mt-3 text-sm text-testo-tenue">
              Costo dei sub-noleggi: <span className="font-semibold text-testo">{formatEuro(costo)}</span> (solo per te, non va nel preventivo)
            </p>
          )}
        </>
      )}
    </Scheda>
  )
}

/** Sub-noleggi presi da un fornitore, sulla sua scheda in rubrica */
export function SubnoleggiFornitore({ fornitoreId }: { fornitoreId: string }) {
  const elenco = useSubnoleggi()
  const suoi = (elenco.data ?? []).filter((s) => s.fornitore_id === fornitoreId)
  const spesa = suoi.filter((s) => subAttivo(s.stato)).reduce((t, s) => t + (s.costo_eur ?? 0), 0)

  return (
    <section>
      <div className="mb-2 flex items-center justify-between px-1">
        <h2 className="titolo-gruppo mb-0! px-0!">Sub-noleggi · {suoi.length}</h2>
        <Link to={`/subnoleggi/nuovo?fornitore=${fornitoreId}`} className="-my-2 flex min-h-10 items-center gap-1 rounded-full px-2 text-sm font-semibold text-primario">
          <Plus className="size-4" /> Nuovo
        </Link>
      </div>
      {suoi.length ? (
        <>
          <div className="lista-ios overflow-hidden rounded-2xl bg-superficie">
            {suoi.slice(0, 20).map((s) => (
              <RigaSubnoleggio key={s.id} s={s} />
            ))}
          </div>
          {spesa > 0 && (
            <p className="mt-2 px-4 text-sm text-testo-tenue">
              Spesa totale: <span className="font-semibold text-testo">{formatEuro(spesa)}</span>
            </p>
          )}
        </>
      ) : (
        <Scheda>
          <p className="text-testo-tenue">{elenco.isPending ? 'Caricamento…' : 'Ancora nessun sub-noleggio da questo fornitore.'}</p>
        </Scheda>
      )}
    </section>
  )
}
