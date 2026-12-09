import { Plus, Truck } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Intestazione } from '../../components/layout/Intestazione'
import { Chips } from '../../components/ui/Chips'
import { Pulsante } from '../../components/ui/Pulsante'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { formatEuro } from '../../lib/format'
import { SchermataErrore } from '../inventario/SchermataErrore'
import { inRitardo, useSubnoleggi } from './dati'
import { RigaSubnoleggio } from './RigaSubnoleggio'

type Vista = 'in_corso' | 'conclusi' | 'annullati'

/** Elenco dei sub-noleggi (Altro → Sub-noleggi) */
export function Subnoleggi() {
  const naviga = useNavigate()
  const [parametri, setParametri] = useSearchParams()
  const vista = (parametri.get('vista') ?? 'in_corso') as Vista
  const elenco = useSubnoleggi()

  const gruppi = useMemo(() => {
    const tutti = elenco.data ?? []
    const inCorso = tutti
      .filter((s) => s.stato === 'prenotato' || s.stato === 'ritirato')
      .sort((a, b) => Number(inRitardo(b)) - Number(inRitardo(a)) || a.data_ritiro.localeCompare(b.data_ritiro))
    return {
      in_corso: inCorso,
      conclusi: tutti.filter((s) => s.stato === 'riconsegnato'),
      annullati: tutti.filter((s) => s.stato === 'annullato'),
    }
  }, [elenco.data])

  const mostrati = gruppi[vista]
  const spesa = mostrati.reduce((t, s) => t + (s.costo_eur ?? 0), 0)
  const nuovo = (
    <Link to="/subnoleggi/nuovo" aria-label="Nuovo sub-noleggio" className="flex size-12 items-center justify-center rounded-full text-primario">
      <Plus className="size-7" />
    </Link>
  )

  if (elenco.isError && !elenco.data) {
    return (
      <>
        <Intestazione titolo="Sub-noleggi" indietro azioni={nuovo} />
        <SchermataErrore errore={elenco.error} riprova={() => void elenco.refetch()} />
      </>
    )
  }

  const nRitardo = gruppi.in_corso.filter((s) => inRitardo(s)).length
  return (
    <>
      <Intestazione
        titolo="Sub-noleggi"
        sottotitolo={elenco.data ? `${gruppi.in_corso.length} in corso${nRitardo ? ` · ${nRitardo} in ritardo` : ''}` : 'Caricamento…'}
        indietro
        azioni={nuovo}
      />
      <div className="space-y-3 px-4 pt-3">
        <Chips
          etichetta="Quali sub-noleggi"
          valore={vista}
          cambia={(v) => setParametri(v === 'in_corso' ? {} : { vista: v }, { replace: true })}
          opzioni={[
            { valore: 'in_corso', etichetta: 'In corso', n: gruppi.in_corso.length },
            { valore: 'conclusi', etichetta: 'Riconsegnati', n: gruppi.conclusi.length },
            { valore: 'annullati', etichetta: 'Annullati', n: gruppi.annullati.length },
          ]}
        />
      </div>

      {elenco.isPending ? (
        <div className="space-y-2 p-4" role="status" aria-label="Caricamento">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-18 animate-pulse rounded-2xl bg-superficie" />
          ))}
        </div>
      ) : mostrati.length === 0 ? (
        <StatoVuoto
          icona={<Truck />}
          titolo={vista === 'in_corso' ? 'Nessun sub-noleggio in corso' : 'Niente qui'}
          testo={
            vista === 'in_corso'
              ? 'Quando ti manca materiale per un lavoro, prendilo da un altro service: dalla scheda del lavoro o da qui.'
              : undefined
          }
          azione={
            vista === 'in_corso' ? (
              <Pulsante icona={<Plus className="size-5" />} onClick={() => naviga('/subnoleggi/nuovo')}>
                Nuovo sub-noleggio
              </Pulsante>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-2 p-4">
          <div className="lista-ios overflow-hidden rounded-2xl bg-superficie">
            {mostrati.map((s) => (
              <RigaSubnoleggio key={s.id} s={s} />
            ))}
          </div>
          {vista !== 'annullati' && spesa > 0 && (
            <p className="px-4 text-sm text-testo-tenue">
              Spesa {vista === 'in_corso' ? 'prevista' : 'totale'}: <span className="font-semibold text-testo">{formatEuro(spesa)}</span>
            </p>
          )}
        </div>
      )}
    </>
  )
}
