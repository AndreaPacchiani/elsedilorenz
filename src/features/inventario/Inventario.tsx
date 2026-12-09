import { ChevronRight, Package, Plus, SearchX } from 'lucide-react'
import { useDeferredValue, useMemo } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Intestazione } from '../../components/layout/Intestazione'
import { CampoRicerca } from '../../components/ui/CampoRicerca'
import { Chips } from '../../components/ui/Chips'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { Pulsante } from '../../components/ui/Pulsante'
import { Miniatura } from './Miniatura'
import { SchermataErrore } from './SchermataErrore'
import { useUrlFotoElenco } from './foto'
import { useAuth } from '../auth/useAuth'
import {
  conteggio,
  descrizioneArticolo,
  normalizza,
  testoRicerca,
  useElencoInventario,
  type ArticoloConPezzi,
} from './dati'

/** Disponibili / totale, a destra di ogni riga */
function Disponibilita({ articolo }: { articolo: ArticoloConPezzi }) {
  const { disponibili, totale } = conteggio(articolo)
  if (articolo.tipo === 'quantita') {
    return (
      <span className="text-right">
        <span className="block text-lg font-semibold tabular-nums">{totale}</span>
        <span className="block text-xs text-testo-tenue">pezzi</span>
      </span>
    )
  }
  const colore = disponibili === 0 ? 'text-guasto' : disponibili < totale ? 'text-fuori' : 'text-disponibile'
  return (
    <span className="text-right">
      <span className={`block text-lg font-semibold tabular-nums ${colore}`}>
        {disponibili}
        <span className="text-testo-tenue">/{totale}</span>
      </span>
      <span className="block text-xs text-testo-tenue">disponibili</span>
    </span>
  )
}

function RigaArticolo({ articolo, foto }: { articolo: ArticoloConPezzi; foto?: string }) {
  const descrizione = descrizioneArticolo(articolo)
  return (
    <Link
      to={`/inventario/${articolo.id}`}
      className="flex min-h-18 items-center gap-3 px-3 py-2.5 active:bg-superficie-2"
    >
      <Miniatura url={foto} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{articolo.nome}</p>
        <p className="truncate text-sm text-testo-tenue">
          <span className="font-mono">{articolo.codice_interno}</span>
          {descrizione && ` · ${descrizione}`}
        </p>
      </div>
      <Disponibilita articolo={articolo} />
      <ChevronRight className="size-4 shrink-0 text-testo-tenue/50" strokeWidth={2.6} />
    </Link>
  )
}

export function Inventario() {
  const { admin } = useAuth()
  const elenco = useElencoInventario()
  const naviga = useNavigate()
  // Ricerca e categoria restano nell'indirizzo: tornando indietro da una
  // scheda si ritrova la lista come la si era lasciata
  const [parametri, setParametri] = useSearchParams()
  const ricerca = parametri.get('q') ?? ''
  const categoria = parametri.get('cat') ?? ''
  const ricercaDifferita = useDeferredValue(ricerca)
  const urlFoto = useUrlFotoElenco(
    useMemo(() => (elenco.data ?? []).flatMap((a) => (a.foto_path ? [a.foto_path] : [])), [elenco.data]),
  )

  function aggiorna(chiave: 'q' | 'cat', valore: string) {
    setParametri(
      (p) => {
        const nuovi = new URLSearchParams(p)
        if (valore) nuovi.set(chiave, valore)
        else nuovi.delete(chiave)
        return nuovi
      },
      { replace: true },
    )
  }

  const indice = useMemo(
    () => (elenco.data ?? []).map((a) => ({ articolo: a, testo: testoRicerca(a) })),
    [elenco.data],
  )

  // Categorie presenti, nell'ordine scelto, con il numero di articoli
  const categorie = useMemo(() => {
    const mappa = new Map<string, { id: string; nome: string; ordine: number; n: number }>()
    for (const { articolo } of indice) {
      const c = articolo.categoria
      const voce = mappa.get(c.id) ?? { id: c.id, nome: c.nome, ordine: c.ordine, n: 0 }
      voce.n++
      mappa.set(c.id, voce)
    }
    return [...mappa.values()].sort((a, b) => a.ordine - b.ordine || a.nome.localeCompare(b.nome))
  }, [indice])

  // Filtro: tutte le parole cercate devono comparire (in qualsiasi ordine)
  const gruppi = useMemo(() => {
    const parole = normalizza(ricercaDifferita).split(/\s+/).filter(Boolean)
    const trovati = indice
      .filter(({ articolo, testo }) => {
        if (categoria && articolo.categoria.id !== categoria) return false
        return parole.every((p) => testo.includes(p))
      })
      .map(({ articolo }) => articolo)

    const perCategoria = new Map<string, ArticoloConPezzi[]>()
    for (const a of trovati) {
      const lista = perCategoria.get(a.categoria.id) ?? []
      lista.push(a)
      perCategoria.set(a.categoria.id, lista)
    }
    return categorie
      .filter((c) => perCategoria.has(c.id))
      .map((c) => ({ categoria: c, articoli: perCategoria.get(c.id)! }))
  }, [indice, categorie, ricercaDifferita, categoria])

  const nTrovati = gruppi.reduce((n, g) => n + g.articoli.length, 0)
  const nuovoArticolo = admin && (
    <Link
      to="/inventario/nuovo"
      aria-label="Nuovo articolo"
      className="flex size-12 items-center justify-center rounded-full text-primario active:bg-superficie-2"
    >
      <Plus className="size-7" />
    </Link>
  )

  if (elenco.isError && !elenco.data) {
    return (
      <>
        <Intestazione titolo="Inventario" azioni={nuovoArticolo || undefined} />
        <SchermataErrore errore={elenco.error} riprova={() => void elenco.refetch()} />
      </>
    )
  }

  return (
    <>
      <Intestazione
        titolo="Inventario"
        sottotitolo={elenco.data ? `${elenco.data.length} articoli` : 'Caricamento…'}
        azioni={nuovoArticolo || undefined}
      />

      <div className="space-y-3 px-4 pt-3">
        <CampoRicerca
          valore={ricerca}
          cambia={(v) => aggiorna('q', v)}
          segnaposto="Cerca nome, marca, codice, seriale…"
          etichetta="Cerca nell'inventario"
        />

        {categorie.length > 1 && (
          <Chips
            etichetta="Categoria"
            valore={categoria}
            cambia={(v) => aggiorna('cat', v)}
            opzioni={[{ id: '', nome: 'Tutto', n: indice.length }, ...categorie].map((c) => ({
              valore: c.id,
              etichetta: c.nome,
              n: c.n,
            }))}
          />
        )}
      </div>

      {elenco.isPending ? (
        <div className="space-y-2 p-4" aria-label="Caricamento" role="status">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="h-18 animate-pulse rounded-2xl bg-superficie" />
          ))}
        </div>
      ) : indice.length === 0 ? (
        <StatoVuoto
          icona={<Package />}
          titolo="Inventario vuoto"
          testo={admin ? 'Aggiungi il primo articolo, oppure carica il magazzino di prova (istruzioni nel README).' : 'Il responsabile non ha ancora inserito il materiale.'}
          azione={
            admin && (
              <Pulsante icona={<Plus className="size-5" />} onClick={() => naviga('/inventario/nuovo')}>
                Nuovo articolo
              </Pulsante>
            )
          }
        />
      ) : nTrovati === 0 ? (
        <StatoVuoto
          icona={<SearchX />}
          titolo="Nessun risultato"
          testo={ricerca ? `Niente corrisponde a “${ricerca}”.` : 'Nessun articolo in questa categoria.'}
        />
      ) : (
        <div className="space-y-5 p-4">
          {gruppi.map(({ categoria: c, articoli }) => (
            <section key={c.id}>
              <h2 className="titolo-gruppo">
                {c.nome} <span className="font-normal">· {articoli.length}</span>
              </h2>
              <div className="lista-ios overflow-hidden rounded-2xl bg-superficie [--rientro:5.25rem]">
                {articoli.map((a) => (
                  <RigaArticolo key={a.id} articolo={a} foto={urlFoto(a.foto_path)} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  )
}
