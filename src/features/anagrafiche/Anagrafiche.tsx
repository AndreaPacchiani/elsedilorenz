import { ChevronRight, Plus, SearchX, Users } from 'lucide-react'
import { useDeferredValue, useMemo } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Intestazione } from '../../components/layout/Intestazione'
import { CampoRicerca } from '../../components/ui/CampoRicerca'
import { Chips } from '../../components/ui/Chips'
import { Pulsante } from '../../components/ui/Pulsante'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import type { Anagrafica } from '../../types/database'
import { normalizza } from '../inventario/dati'
import { SchermataErrore } from '../inventario/SchermataErrore'
import { testoRicercaAnagrafica, useAnagrafiche } from './dati'

type Filtro = '' | 'clienti' | 'fornitori'

export function Iniziale({ nome }: { nome: string }) {
  const lettere = nome
    .split(/\s+/)
    .filter((p) => /^[\p{L}\p{N}]/u.test(p))
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('')
  return (
    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primario/15 text-sm font-bold text-primario" aria-hidden>
      {lettere || '?'}
    </span>
  )
}

export function Ruoli({ a }: { a: Pick<Anagrafica, 'is_cliente' | 'is_fornitore'> }) {
  return (
    <span className="flex shrink-0 gap-1">
      {a.is_cliente && <span className="rounded-md bg-impegnato/15 px-1.5 py-0.5 text-xs font-semibold text-impegnato">Cliente</span>}
      {a.is_fornitore && <span className="rounded-md bg-fuori/15 px-1.5 py-0.5 text-xs font-semibold text-fuori">Fornitore</span>}
    </span>
  )
}

export function Anagrafiche() {
  const elenco = useAnagrafiche()
  const naviga = useNavigate()
  const [parametri, setParametri] = useSearchParams()
  const ricerca = parametri.get('q') ?? ''
  const filtro = (parametri.get('tipo') ?? '') as Filtro
  const ricercaDifferita = useDeferredValue(ricerca)

  function aggiorna(chiave: 'q' | 'tipo', valore: string) {
    setParametri(
      (p) => {
        const n = new URLSearchParams(p)
        if (valore) n.set(chiave, valore)
        else n.delete(chiave)
        return n
      },
      { replace: true },
    )
  }

  const indice = useMemo(() => (elenco.data ?? []).map((a) => ({ a, testo: testoRicercaAnagrafica(a) })), [elenco.data])
  const trovati = useMemo(() => {
    const parole = normalizza(ricercaDifferita).split(/\s+/).filter(Boolean)
    return indice
      .filter(({ a, testo }) => {
        if (filtro === 'clienti' && !a.is_cliente) return false
        if (filtro === 'fornitori' && !a.is_fornitore) return false
        return parole.every((p) => testo.includes(p))
      })
      .map(({ a }) => a)
  }, [indice, filtro, ricercaDifferita])

  const nuovo = (
    <Link to="/clienti/nuovo" aria-label="Nuovo cliente o fornitore" className="flex size-12 items-center justify-center rounded-full text-primario active:bg-superficie-2">
      <Plus className="size-7" />
    </Link>
  )

  if (elenco.isError && !elenco.data) {
    return (
      <>
        <Intestazione titolo="Clienti e fornitori" indietro azioni={nuovo} />
        <SchermataErrore errore={elenco.error} riprova={() => void elenco.refetch()} />
      </>
    )
  }

  const tutti = elenco.data ?? []
  return (
    <>
      <Intestazione
        titolo="Clienti e fornitori"
        sottotitolo={elenco.data ? `${tutti.length} in rubrica` : 'Caricamento…'}
        indietro
        azioni={nuovo}
      />
      <div className="space-y-3 px-4 pt-3">
        <CampoRicerca valore={ricerca} cambia={(v) => aggiorna('q', v)} segnaposto="Cerca nome, referente, telefono…" etichetta="Cerca in rubrica" />
        <Chips<Filtro>
          etichetta="Tipo"
          valore={filtro}
          cambia={(v) => aggiorna('tipo', v)}
          opzioni={[
            { valore: '', etichetta: 'Tutti', n: tutti.length },
            { valore: 'clienti', etichetta: 'Clienti', n: tutti.filter((a) => a.is_cliente).length },
            { valore: 'fornitori', etichetta: 'Fornitori', n: tutti.filter((a) => a.is_fornitore).length },
          ]}
        />
      </div>

      {elenco.isPending ? (
        <div className="space-y-2 p-4" role="status" aria-label="Caricamento">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-2xl bg-superficie" />
          ))}
        </div>
      ) : tutti.length === 0 ? (
        <StatoVuoto
          icona={<Users />}
          titolo="Rubrica vuota"
          testo="Aggiungi il primo cliente: servirà per lavori e preventivi."
          azione={
            <Pulsante icona={<Plus className="size-5" />} onClick={() => naviga('/clienti/nuovo')}>
              Nuovo cliente
            </Pulsante>
          }
        />
      ) : trovati.length === 0 ? (
        <StatoVuoto icona={<SearchX />} titolo="Nessun risultato" testo={ricerca ? `Niente corrisponde a “${ricerca}”.` : undefined} />
      ) : (
        <div className="p-4">
          <div className="lista-ios overflow-hidden rounded-2xl bg-superficie">
            {trovati.map((a) => (
              <Link key={a.id} to={`/clienti/${a.id}`} className="flex min-h-16 items-center gap-3 px-3 py-2.5 active:bg-superficie-2">
                <Iniziale nome={a.ragione_sociale} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{a.ragione_sociale}</p>
                  <p className="truncate text-sm text-testo-tenue">{[a.referente, a.telefono].filter(Boolean).join(' · ') || a.email || '—'}</p>
                </div>
                <Ruoli a={a} />
                <ChevronRight className="size-4 shrink-0 text-testo-tenue/50" strokeWidth={2.6} />
              </Link>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
