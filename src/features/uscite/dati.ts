import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { tutte } from '../../lib/paginazione'
import { supabase } from '../../lib/supabase'
import type { Articolo, ContatoriRiga, ControlloRientro, LavoroPezzo, StatoLavoroDb } from '../../types/database'
import { chiaviInventario } from '../inventario/dati'
import { chiaviManutenzione } from '../manutenzione/dati'
import { chiavi } from '../lavori/chiavi'

/**
 * Carico (uscita) e rientro del materiale di un lavoro.
 * Ogni passaggio è una funzione del database (0006_uscita_rientro.sql) che
 * aggiorna i pezzi, i contatori e lo storico; qui si leggono i dati, si
 * chiamano le funzioni e si ascoltano le modifiche fatte da altri telefoni.
 */

/** Il lavoro può avere materiale caricato o rientrato? */
export function haMovimenti(stato: StatoLavoroDb): boolean {
  return stato === 'confermato' || stato === 'fuori' || stato === 'rientrato' || stato === 'chiuso'
}

export const chiaviUscite = {
  materiale: (id: string) => ['lavori', 'materiale', id] as const,
  verbali: (id: string) => ['lavori', 'verbali', id] as const,
  mancanti: ['lavori', 'mancanti'] as const,
}

type ArticoloMov = Pick<Articolo, 'id' | 'tipo' | 'nome' | 'marca' | 'modello' | 'codice_interno' | 'foto_path'> & {
  categoria: { ordine: number }
}

export type RigaMov = ContatoriRiga & {
  id: string
  articolo_id: string
  quantita: number
  articolo: ArticoloMov
}

const CAMPI_RIGA = `
  id, articolo_id, quantita, qta_caricata, qta_rientrata_ok, qta_danneggiata, qta_mancante, qta_ritrovata, qta_persa,
  articolo:articoli!lavoro_righe_articolo_id_fkey (
    id, tipo, nome, marca, modello, codice_interno, foto_path,
    categoria:categorie!articoli_categoria_id_fkey (ordine)
  )
`
const CAMPI_PEZZO = `
  id, riga_id, articolo_id, pezzo_id, stato, caricato_at, rientrato_at,
  pezzo:pezzi!lavoro_pezzi_pezzo_fk (id, codice, numero_serie)
`

/** Una riga del materiale con i conteggi già fatti, uguali per pezzi e quantità */
export type Voce = {
  riga: RigaMov
  /** solo serializzati: i pezzi assegnati, in ordine di codice */
  pezzi: LavoroPezzo[]
  serializzato: boolean
  /** da caricare dal magazzino: quantità del lavoro meno i sub-noleggiati */
  richiesti: number
  /** arrivano da sub-noleggi collegati al lavoro (non si scansionano) */
  subnoleggiati: number
  usciti: number
  /** rientrati in qualsiasi modo: ok, danneggiati, ritrovati */
  rientrati: number
  danneggiati: number
  mancanti: number
  persi: number
  /** usciti e non ancora rientrati né segnati mancanti o persi */
  fuori: number
}

export type Materiale = {
  voci: Voce[]
  richiesti: number
  usciti: number
  rientrati: number
  fuori: number
  mancanti: number
  daCaricare: number
}

const RIENTRATI = new Set(['rientrato_ok', 'rientrato_danneggiato', 'ritrovato'])

function componi(righe: RigaMov[], pezzi: LavoroPezzo[], sub: Map<string, number>): Materiale {
  const perRiga = new Map<string, LavoroPezzo[]>()
  for (const p of pezzi) perRiga.set(p.riga_id, [...(perRiga.get(p.riga_id) ?? []), p])

  const voci = righe
    .map((riga): Voce => {
      const serializzato = riga.articolo.tipo === 'serializzato'
      const subnoleggiati = Math.min(sub.get(riga.articolo_id) ?? 0, riga.quantita)
      const richiesti = riga.quantita - subnoleggiati
      const lp = (perRiga.get(riga.id) ?? []).sort((a, b) => a.pezzo.codice.localeCompare(b.pezzo.codice, 'it', { numeric: true }))
      if (serializzato) {
        const usciti = lp.filter((p) => p.stato !== 'da_caricare').length
        const rientrati = lp.filter((p) => RIENTRATI.has(p.stato)).length
        const mancanti = lp.filter((p) => p.stato === 'mancante').length
        const persi = lp.filter((p) => p.stato === 'perso').length
        return {
          riga, pezzi: lp, serializzato, richiesti, subnoleggiati, usciti, rientrati,
          danneggiati: lp.filter((p) => p.stato === 'rientrato_danneggiato').length,
          mancanti, persi, fuori: usciti - rientrati - mancanti - persi,
        }
      }
      const rientrati = riga.qta_rientrata_ok + riga.qta_danneggiata + riga.qta_ritrovata
      return {
        riga, pezzi: [], serializzato, richiesti, subnoleggiati, usciti: riga.qta_caricata, rientrati,
        danneggiati: riga.qta_danneggiata, mancanti: riga.qta_mancante, persi: riga.qta_persa,
        fuori: riga.qta_caricata - rientrati - riga.qta_mancante - riga.qta_persa,
      }
    })
    .sort(
      (a, b) =>
        a.riga.articolo.categoria.ordine - b.riga.articolo.categoria.ordine ||
        a.riga.articolo.nome.localeCompare(b.riga.articolo.nome, 'it'),
    )

  const somma = (f: (v: Voce) => number) => voci.reduce((n, v) => n + f(v), 0)
  return {
    voci,
    richiesti: somma((v) => v.richiesti),
    usciti: somma((v) => v.usciti),
    rientrati: somma((v) => v.rientrati),
    fuori: somma((v) => v.fuori),
    mancanti: somma((v) => v.mancanti),
    daCaricare: somma((v) => Math.max(v.richiesti - v.usciti, 0)),
  }
}

/** Materiale del lavoro con lo stato di carico e rientro */
export function useMaterialeLavoro(lavoroId: string, attivo = true) {
  return useQuery({
    queryKey: chiaviUscite.materiale(lavoroId),
    enabled: attivo,
    queryFn: async () => {
      const [righe, pezzi, sub] = await Promise.all([
        supabase.from('lavoro_righe').select(CAMPI_RIGA).eq('lavoro_id', lavoroId).limit(1000),
        // un lavoro grande può avere più di 1000 pezzi: a blocchi
        tutte<LavoroPezzo>((da, a) => supabase.from('lavoro_pezzi').select(CAMPI_PEZZO).eq('lavoro_id', lavoroId).order('id').range(da, a)).then(
          (data) => ({ data, error: null }),
          (error: unknown) => ({ data: null, error }),
        ),
        // sub-noleggi collegati (non annullati): quelli non si caricano dal magazzino
        supabase
          .from('subnoleggio_righe')
          .select('articolo_id, quantita, sub:subnoleggi!subnoleggio_righe_subnoleggio_id_fkey!inner (lavoro_id, stato)')
          .eq('sub.lavoro_id', lavoroId)
          .neq('sub.stato', 'annullato')
          .not('articolo_id', 'is', null)
          .limit(1000),
      ])
      if (righe.error) throw righe.error
      if (pezzi.error) throw pezzi.error
      if (sub.error) throw sub.error
      const perArticolo = new Map<string, number>()
      for (const r of sub.data as unknown as { articolo_id: string; quantita: number }[]) {
        perArticolo.set(r.articolo_id, (perArticolo.get(r.articolo_id) ?? 0) + r.quantita)
      }
      return componi(righe.data as unknown as RigaMov[], pezzi.data as unknown as LavoroPezzo[], perArticolo)
    },
  })
}

/** Verbali dei controlli di rientro, dal più recente */
export function useVerbali(lavoroId: string, attivo = true) {
  return useQuery({
    queryKey: chiaviUscite.verbali(lavoroId),
    enabled: attivo,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('controlli_rientro')
        .select('id, lavoro_id, chiuso_at, esito, rientrati, usciti, mancanti, danni, controllori, chiusore:profili!controlli_rientro_chiuso_da_fkey (nome)')
        .eq('lavoro_id', lavoroId)
        .order('chiuso_at', { ascending: false })
      if (error) throw error
      return data as unknown as ControlloRientro[]
    },
  })
}

export type Mancante = {
  lavoro: { id: string; numero: number; nome: string; stato: StatoLavoroDb }
  articolo: string
  codice: string | null
  quantita: number
}

/** Tutti i mancanti da risolvere, di tutti i lavori (per la dashboard) */
export function useMancanti() {
  return useQuery({
    queryKey: chiaviUscite.mancanti,
    queryFn: async () => {
      // lavoro_pezzi arriva a lavoro e articolo attraverso la sua riga
      const daRiga = 'articolo:articoli!lavoro_righe_articolo_id_fkey (nome), lavoro:lavori!lavoro_righe_lavoro_id_fkey (id, numero, nome, stato)'
      const [pezzi, righe] = await Promise.all([
        supabase
          .from('lavoro_pezzi')
          .select(`pezzo:pezzi!lavoro_pezzi_pezzo_fk (codice), riga:lavoro_righe!lavoro_pezzi_riga_fk (${daRiga})`)
          .eq('stato', 'mancante')
          .limit(1000),
        supabase.from('lavoro_righe').select(`qta_mancante, ${daRiga}`).gt('qta_mancante', 0).limit(1000),
      ])
      if (pezzi.error) throw pezzi.error
      if (righe.error) throw righe.error
      type P = { pezzo: { codice: string }; riga: { articolo: { nome: string }; lavoro: Mancante['lavoro'] } }
      type R = { qta_mancante: number; articolo: { nome: string }; lavoro: Mancante['lavoro'] }
      return [
        ...(pezzi.data as unknown as P[]).map(
          (p): Mancante => ({ lavoro: p.riga.lavoro, articolo: p.riga.articolo.nome, codice: p.pezzo.codice, quantita: 1 }),
        ),
        ...(righe.data as unknown as R[]).map((r): Mancante => ({ lavoro: r.lavoro, articolo: r.articolo.nome, codice: null, quantita: r.qta_mancante })),
      ].sort((a, b) => a.lavoro.numero - b.lavoro.numero || a.articolo.localeCompare(b.articolo, 'it'))
    },
  })
}

// ---------------------------------------------------------------------
// Chiamate alle funzioni del database
// ---------------------------------------------------------------------

type Errore = { code?: string; message?: string }

/** Codice dell'errore del database (es. MS001 = articolo non nel lavoro) */
export function codiceErrore(e: unknown): string | undefined {
  return (e as Errore | null)?.code
}

export async function chiama<T = unknown>(funzione: string, argomenti: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(funzione, argomenti)
  if (error) throw error
  return data as T
}

/** Dopo una modifica: subito il materiale del lavoro, il resto quando serve */
export function useAggiornaUscite(lavoroId: string) {
  const queryClient = useQueryClient()
  return async (conRiparazioni = false) => {
    await queryClient.invalidateQueries({ queryKey: chiaviUscite.materiale(lavoroId) })
    void queryClient.invalidateQueries({ queryKey: chiavi.lavoro(lavoroId) })
    void queryClient.invalidateQueries({ queryKey: chiaviUscite.verbali(lavoroId) })
    void queryClient.invalidateQueries({ queryKey: chiaviUscite.mancanti })
    void queryClient.invalidateQueries({ queryKey: chiavi.elencoLavori })
    void queryClient.invalidateQueries({ queryKey: ['lavori', 'dashboard'] }) // materiale fuori e conflitti
    void queryClient.invalidateQueries({ queryKey: chiaviInventario.tutto, refetchType: 'none' })
    void queryClient.invalidateQueries({ queryKey: ['lavori', 'disponibilita'], refetchType: 'none' })
    if (conRiparazioni) void queryClient.invalidateQueries({ queryKey: chiaviManutenzione.tutto })
  }
}

export type Dove = { lavoro_id: string; numero: number; nome: string; stato_lavoro: StatoLavoroDb; stato: 'caricato' | 'mancante' }

/** In quale lavoro è un pezzo (caricato o mancante); null = in magazzino */
export async function doveEPezzo(pezzoId: string): Promise<Dove | null> {
  const righe = await chiama<Dove[]>('dove_e_pezzo', { p_pezzo_id: pezzoId })
  return righe[0] ?? null
}

/**
 * Tempo reale: le scansioni fatte da un altro telefono sullo stesso lavoro
 * aggiornano subito la lista. Le eliminazioni (pezzo tolto dal carico)
 * arrivano senza filtro per lavoro: Supabase non filtra le DELETE.
 */
export function useTempoReale(lavoroId: string, attivo = true) {
  const queryClient = useQueryClient()
  useEffect(() => {
    if (!attivo) return
    let timer = 0
    const aggiorna = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        void queryClient.invalidateQueries({ queryKey: chiaviUscite.materiale(lavoroId) })
        void queryClient.invalidateQueries({ queryKey: chiavi.lavoro(lavoroId) })
      }, 350)
    }
    const filtro = `lavoro_id=eq.${lavoroId}`
    const canale = supabase
      .channel(`lavoro-${lavoroId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'lavoro_pezzi', filter: filtro }, aggiorna)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'lavoro_pezzi', filter: filtro }, aggiorna)
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'lavoro_pezzi' }, aggiorna)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lavoro_righe', filter: filtro }, aggiorna)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'lavori', filter: `id=eq.${lavoroId}` }, aggiorna)
      .subscribe()
    return () => {
      window.clearTimeout(timer)
      void supabase.removeChannel(canale)
    }
  }, [lavoroId, queryClient, attivo])
}

/** "2× Cavo XLR 10 m, 1× SM58 (AUD-0004-07)" */
export function descriviPezzi(voci: { articolo: string; codice: string | null; quantita: number }[]): string {
  const perArticolo = new Map<string, { n: number; codici: string[] }>()
  for (const v of voci) {
    const x = perArticolo.get(v.articolo) ?? { n: 0, codici: [] }
    x.n += v.quantita
    if (v.codice) x.codici.push(v.codice)
    perArticolo.set(v.articolo, x)
  }
  return [...perArticolo]
    .map(([nome, x]) => `${x.n}× ${nome}${x.codici.length ? ` (${x.codici.join(', ')})` : ''}`)
    .join(', ')
}

export type PezziDescritti = { articolo: string; codice: string | null; quantita: number }

/** Ciò che manca a una voce, nel formato di descriviPezzi */
export function nonRientrati(m: Materiale): PezziDescritti[] {
  return m.voci.flatMap((v): PezziDescritti[] =>
    v.serializzato
      ? v.pezzi.filter((p) => p.stato === 'caricato').map((p) => ({ articolo: v.riga.articolo.nome, codice: p.pezzo.codice, quantita: 1 }))
      : v.fuori > 0
        ? [{ articolo: v.riga.articolo.nome, codice: null, quantita: v.fuori }]
        : [],
  )
}
