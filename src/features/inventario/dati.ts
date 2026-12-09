import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { tutte } from '../../lib/paginazione'
import { supabase } from '../../lib/supabase'
import type { Articolo, Categoria, Movimento, Pezzo, Ubicazione } from '../../types/database'

/**
 * Lettura dell'inventario dal database.
 * L'elenco completo si scarica tutto in una volta (qualche centinaio di
 * righe): così ricerca e filtri avvengono sul telefono, istantanei.
 */

// Valore e prezzo di noleggio stanno in una tabella a parte, leggibile solo
// dai responsabili: per i dipendenti "prezzi" arriva vuoto (0009)
export const PREZZI_ARTICOLO = `prezzi:articoli_prezzi!articoli_prezzi_articolo_id_fkey (valore_eur, prezzo_giorno_eur)`
type Prezzi = { valore_eur: number | null; prezzo_giorno_eur: number | null }

/** Porta i prezzi (tabella a parte) dentro l'articolo, come campi normali */
export function conPrezzi<T extends object>(a: T & { prezzi?: Partial<Prezzi> | Partial<Prezzi>[] | null }): Omit<T, 'prezzi'> & Prezzi {
  const { prezzi, ...resto } = a
  const p = Array.isArray(prezzi) ? prezzi[0] : prezzi
  return { ...resto, valore_eur: p?.valore_eur ?? null, prezzo_giorno_eur: p?.prezzo_giorno_eur ?? null }
}

const CAMPI_ARTICOLO = `
  id, tipo, nome, marca, modello, codice_interno, peso_kg,
  quantita_totale, foto_path, note, created_at, ${PREZZI_ARTICOLO},
  categoria:categorie!articoli_categoria_id_fkey (id, nome, prefisso, ordine),
  ubicazione:ubicazioni!articoli_ubicazione_id_fkey (id, nome)
`
const CAMPI_PEZZO = `
  id, articolo_id, codice, numero_serie, data_acquisto, stato, note,
  ubicazione:ubicazioni!pezzi_ubicazione_id_fkey (id, nome)
`
// Il nome dopo "!" indica quale collegamento usare: tra queste tabelle
// ce n'è più di uno (es. pezzi collega articoli E ubicazioni)
const PEZZI_DI_ARTICOLO = `pezzi!pezzi_articolo_id_fkey (${CAMPI_PEZZO})`
// Pezzi guasti degli articoli a quantità (solo le riparazioni non chiuse: vedi filtro)
const GUASTI = `guasti:manutenzioni!manutenzioni_articolo_id_fkey (quantita)`

/** Articolo con i suoi pezzi, come serve all'elenco e alla scheda */
export type ArticoloConPezzi = Articolo & { pezzi: Pezzo[]; guasti?: { quantita: number }[] }

export const chiaviInventario = {
  tutto: ['inventario'] as const,
  elenco: ['inventario', 'elenco'] as const,
  articolo: (id: string) => ['inventario', 'articolo', id] as const,
  pezzo: (id: string) => ['inventario', 'pezzo', id] as const,
  storicoArticolo: (id: string) => ['inventario', 'storico-articolo', id] as const,
  storicoPezzo: (id: string) => ['inventario', 'storico-pezzo', id] as const,
  categorie: ['categorie'] as const,
  ubicazioni: ['ubicazioni'] as const,
}

function ordinaPezzi(a: ArticoloConPezzi): ArticoloConPezzi {
  return { ...conPrezzi(a), pezzi: [...a.pezzi].sort((x, y) => x.codice.localeCompare(y.codice, 'it', { numeric: true })) }
}

export function useElencoInventario() {
  return useQuery({
    queryKey: chiaviInventario.elenco,
    queryFn: async () => {
      const data = await tutte<ArticoloConPezzi>((da, a) =>
        supabase
          .from('articoli')
          .select(`${CAMPI_ARTICOLO}, ${PEZZI_DI_ARTICOLO}, ${GUASTI}`)
          .neq('guasti.stato', 'chiusa')
          .is('archiviato_at', null)
          .order('nome')
          .order('id')
          .range(da, a),
      )
      return data.map(ordinaPezzi)
    },
  })
}

export function useArticolo(id: string) {
  const queryClient = useQueryClient()
  return useQuery({
    queryKey: chiaviInventario.articolo(id),
    // Intanto mostra i dati già presenti nell'elenco: la scheda si apre subito, anche offline
    placeholderData: () => articoloDaElenco(queryClient, id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('articoli')
        .select(`${CAMPI_ARTICOLO}, ${PEZZI_DI_ARTICOLO}, ${GUASTI}`)
        .neq('guasti.stato', 'chiusa')
        .eq('id', id)
        .maybeSingle()
      if (error) throw error
      return data ? ordinaPezzi(data as unknown as ArticoloConPezzi) : null
    },
  })
}

export type PezzoConArticolo = Pezzo & { articolo: Articolo }

export function usePezzo(id: string) {
  const queryClient = useQueryClient()
  return useQuery({
    queryKey: chiaviInventario.pezzo(id),
    placeholderData: () => pezzoDaElenco(queryClient, id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('pezzi')
        .select(`${CAMPI_PEZZO}, articolo:articoli!pezzi_articolo_id_fkey (${CAMPI_ARTICOLO})`)
        .eq('id', id)
        .maybeSingle()
      if (error) throw error
      if (!data) return null
      const p = data as unknown as PezzoConArticolo
      return { ...p, articolo: conPrezzi(p.articolo) }
    },
  })
}

const CAMPI_MOVIMENTO = `id, tipo, quantita, note, created_at, pezzo:pezzi!movimenti_pezzo_id_fkey (id, codice), utente:profili!movimenti_utente_id_fkey (nome)`

/** Ultimi movimenti di un articolo (di tutti i suoi pezzi) o di un singolo pezzo */
export function useStorico(tipo: 'articolo' | 'pezzo', id: string) {
  return useQuery({
    queryKey: tipo === 'articolo' ? chiaviInventario.storicoArticolo(id) : chiaviInventario.storicoPezzo(id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('movimenti')
        .select(CAMPI_MOVIMENTO)
        .eq(tipo === 'articolo' ? 'articolo_id' : 'pezzo_id', id)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(50)
      if (error) throw error
      return data as unknown as Movimento[]
    },
  })
}

export function useCategorie() {
  return useQuery({
    queryKey: chiaviInventario.categorie,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('categorie')
        .select('id, nome, prefisso, ordine')
        .is('archiviato_at', null)
        .order('ordine')
        .order('nome')
      if (error) throw error
      return data as Categoria[]
    },
  })
}

export function useUbicazioni() {
  return useQuery({
    queryKey: chiaviInventario.ubicazioni,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ubicazioni')
        .select('id, nome, ordine')
        .is('archiviato_at', null)
        .order('ordine')
        .order('nome')
      if (error) throw error
      return data as Ubicazione[]
    },
  })
}

// ---------------------------------------------------------------------
// Conteggi e ricerca
// ---------------------------------------------------------------------

/** Articoli a quantità: quanti sono in manutenzione (riparazioni non chiuse) */
export function pezziGuasti(a: Pick<ArticoloConPezzi, 'guasti'>): number {
  return (a.guasti ?? []).reduce((n, g) => n + g.quantita, 0)
}

/** Quanti pezzi ci sono e quanti sono disponibili ora in magazzino */
export function conteggio(a: ArticoloConPezzi): { disponibili: number; totale: number } {
  if (a.tipo === 'quantita') return { disponibili: a.quantita_totale - pezziGuasti(a), totale: a.quantita_totale }
  const attivi = a.pezzi.filter((p) => p.stato !== 'dismesso')
  return { disponibili: attivi.filter((p) => p.stato === 'disponibile').length, totale: attivi.length }
}

/** minuscolo e senza accenti: "Città" e "citta" si trovano a vicenda */
export function normalizza(testo: string): string {
  return testo.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

/** Testo in cui cercare: nome, marca, modello, codici e seriali dei pezzi */
export function testoRicerca(a: ArticoloConPezzi): string {
  return normalizza(
    [
      a.nome,
      a.marca,
      a.modello,
      a.codice_interno,
      a.categoria?.nome,
      a.ubicazione?.nome,
      ...a.pezzi.flatMap((p) => [p.codice, p.numero_serie]),
    ]
      .filter(Boolean)
      .join(' '),
  )
}

export function descrizioneArticolo(a: Pick<Articolo, 'marca' | 'modello'>): string {
  return [a.marca, a.modello].filter(Boolean).join(' ')
}

// ---------------------------------------------------------------------
// Dati già in memoria (elenco completo): schede istantanee e offline
// ---------------------------------------------------------------------

function elencoInMemoria(queryClient: QueryClient): ArticoloConPezzi[] {
  return queryClient.getQueryData<ArticoloConPezzi[]>(chiaviInventario.elenco) ?? []
}

function articoloDaElenco(queryClient: QueryClient, id: string): ArticoloConPezzi | undefined {
  return elencoInMemoria(queryClient).find((a) => a.id === id)
}

function pezzoDaElenco(queryClient: QueryClient, id: string): PezzoConArticolo | undefined {
  for (const a of elencoInMemoria(queryClient)) {
    const p = a.pezzi.find((x) => x.id === id)
    if (p) {
      const { pezzi: _pezzi, ...articolo } = a
      return { ...p, articolo }
    }
  }
  return undefined
}

// ---------------------------------------------------------------------
// Ricerca di un codice letto dallo scanner (o scritto a mano)
// ---------------------------------------------------------------------

export type RisultatoCodice =
  | { tipo: 'pezzo'; id: string }
  | { tipo: 'articolo'; id: string }
  | null

/**
 * Cerca prima nei dati in memoria (istantaneo, funziona offline), poi nel
 * database. Riconosce: codice del pezzo (QR), codice dell'articolo,
 * numero di serie del produttore.
 */
export async function risolviCodice(queryClient: QueryClient, letto: string): Promise<RisultatoCodice> {
  const codice = letto.trim().toUpperCase()
  if (!codice) return null

  const elenco = elencoInMemoria(queryClient)
  for (const a of elenco) {
    const p = a.pezzi.find((x) => x.codice === codice)
    if (p) return { tipo: 'pezzo', id: p.id }
  }
  const articolo = elenco.find((a) => a.codice_interno === codice)
  if (articolo) return { tipo: 'articolo', id: articolo.id }
  for (const a of elenco) {
    const p = a.pezzi.find((x) => x.numero_serie?.toUpperCase() === codice)
    if (p) return { tipo: 'pezzo', id: p.id }
  }

  if (!navigator.onLine) return null

  // Nel database: anche articoli archiviati e pezzi non ancora in memoria
  const { data: pezzo } = await supabase.from('pezzi').select('id').eq('codice', codice).maybeSingle()
  if (pezzo) return { tipo: 'pezzo', id: pezzo.id }
  const { data: art } = await supabase.from('articoli').select('id').eq('codice_interno', codice).maybeSingle()
  if (art) return { tipo: 'articolo', id: art.id }
  // ilike = uguale ignorando maiuscole; % e _ sarebbero jolly: si neutralizzano
  const seriale = letto.trim().replace(/[\\%_]/g, (c) => '\\' + c)
  const { data: perSeriale } = await supabase.from('pezzi').select('id').ilike('numero_serie', seriale).limit(1)
  if (perSeriale?.[0]) return { tipo: 'pezzo', id: perSeriale[0].id }
  return null
}
