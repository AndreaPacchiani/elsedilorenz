import { CalendarDays, ClipboardList, Plus, SearchX } from 'lucide-react'
import { useDeferredValue, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Intestazione } from '../../components/layout/Intestazione'
import { CampoRicerca } from '../../components/ui/CampoRicerca'
import { Chips } from '../../components/ui/Chips'
import { Pulsante } from '../../components/ui/Pulsante'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { chiaveMese, inizioGiorno, nomeMese } from '../../lib/date'
import type { Lavoro } from '../../types/database'
import { normalizza } from '../inventario/dati'
import { SchermataErrore } from '../inventario/SchermataErrore'
import { testoRicercaLavoro, useElencoLavori } from './dati'
import { RigaLavoro } from './RigaLavoro'

type Vista = 'prossimi' | 'passati' | 'tutti'

/** In programma: non ancora rientrati, oppure con materiale ancora da gestire */
function inProgramma(l: Lavoro, oggi: number): boolean {
  if (l.stato === 'fuori' || l.stato === 'rientrato') return true
  if (l.stato === 'annullato' || l.stato === 'chiuso') return false
  return new Date(l.data_rientro_prevista).getTime() >= oggi
}

export function Lavori() {
  const elenco = useElencoLavori()
  const naviga = useNavigate()
  const [parametri, setParametri] = useSearchParams()
  const ricerca = parametri.get('q') ?? ''
  const vista = (parametri.get('vista') ?? 'prossimi') as Vista
  const ricercaDifferita = useDeferredValue(ricerca)
  const [oggi] = useState(() => inizioGiorno(new Date()).getTime())

  function aggiorna(chiave: 'q' | 'vista', valore: string) {
    setParametri(
      (p) => {
        const n = new URLSearchParams(p)
        if (valore && !(chiave === 'vista' && valore === 'prossimi')) n.set(chiave, valore)
        else n.delete(chiave)
        return n
      },
      { replace: true },
    )
  }

  const indice = useMemo(() => (elenco.data ?? []).map((l) => ({ l, testo: testoRicercaLavoro(l) })), [elenco.data])
  const nProssimi = useMemo(() => indice.filter(({ l }) => inProgramma(l, oggi)).length, [indice, oggi])

  const mesi = useMemo(() => {
    const parole = normalizza(ricercaDifferita).split(/\s+/).filter(Boolean)
    const trovati = indice
      .filter(({ l, testo }) => {
        if (vista === 'prossimi' && !inProgramma(l, oggi)) return false
        if (vista === 'passati' && inProgramma(l, oggi)) return false
        return parole.every((p) => testo.includes(p))
      })
      .map(({ l }) => l)
    // In programma: dal più vicino; passati e tutti: dal più recente
    if (vista === 'prossimi') trovati.reverse()
    const gruppi: { chiave: string; lavori: Lavoro[] }[] = []
    for (const l of trovati) {
      const chiave = chiaveMese(new Date(l.data_uscita))
      const ultimo = gruppi.at(-1)
      if (ultimo?.chiave === chiave) ultimo.lavori.push(l)
      else gruppi.push({ chiave, lavori: [l] })
    }
    return gruppi
  }, [indice, vista, ricercaDifferita, oggi])

  const nuovo = (
    <>
      <Link to="/calendario" aria-label="Calendario" className="flex size-12 items-center justify-center rounded-full text-primario active:bg-superficie-2">
        <CalendarDays className="size-6" />
      </Link>
      <Link to="/lavori/nuovo" aria-label="Nuovo lavoro" className="flex size-12 items-center justify-center rounded-full text-primario active:bg-superficie-2">
        <Plus className="size-7" />
      </Link>
    </>
  )

  if (elenco.isError && !elenco.data) {
    return (
      <>
        <Intestazione titolo="Lavori" azioni={nuovo} />
        <SchermataErrore errore={elenco.error} riprova={() => void elenco.refetch()} />
      </>
    )
  }

  const totale = indice.length
  const nTrovati = mesi.reduce((n, m) => n + m.lavori.length, 0)

  return (
    <>
      <Intestazione titolo="Lavori" sottotitolo={elenco.data ? `${nProssimi} in programma` : 'Caricamento…'} azioni={nuovo} />
      <div className="space-y-3 px-4 pt-3">
        <CampoRicerca valore={ricerca} cambia={(v) => aggiorna('q', v)} segnaposto="Cerca nome, cliente, luogo, #numero…" etichetta="Cerca nei lavori" />
        <Chips<Vista>
          etichetta="Quali lavori"
          valore={vista}
          cambia={(v) => aggiorna('vista', v)}
          opzioni={[
            { valore: 'prossimi', etichetta: 'In programma', n: nProssimi },
            { valore: 'passati', etichetta: 'Passati', n: totale - nProssimi },
            { valore: 'tutti', etichetta: 'Tutti', n: totale },
          ]}
        />
      </div>

      {elenco.isPending ? (
        <div className="space-y-2 p-4" role="status" aria-label="Caricamento">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-18 animate-pulse rounded-2xl bg-superficie" />
          ))}
        </div>
      ) : totale === 0 ? (
        <StatoVuoto
          icona={<ClipboardList />}
          titolo="Nessun lavoro"
          testo="Crea il primo lavoro: date, cliente e materiale. Dal lavoro fai il preventivo."
          azione={
            <Pulsante icona={<Plus className="size-5" />} onClick={() => naviga('/lavori/nuovo')}>
              Nuovo lavoro
            </Pulsante>
          }
        />
      ) : nTrovati === 0 ? (
        <StatoVuoto
          icona={<SearchX />}
          titolo={ricerca ? 'Nessun risultato' : 'Niente in programma'}
          testo={ricerca ? `Niente corrisponde a “${ricerca}”.` : 'Nessun lavoro nei prossimi giorni.'}
        />
      ) : (
        <div className="space-y-5 p-4">
          {mesi.map((m) => (
            <section key={m.chiave}>
              <h2 className="titolo-gruppo">
                {nomeMese(m.chiave)} <span className="font-normal">· {m.lavori.length}</span>
              </h2>
              <div className="lista-ios overflow-hidden rounded-2xl bg-superficie">
                {m.lavori.map((l) => (
                  <RigaLavoro key={l.id} lavoro={l} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  )
}
