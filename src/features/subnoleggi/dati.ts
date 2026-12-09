import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { tutte } from '../../lib/paginazione'
import { supabase } from '../../lib/supabase'
import type { StatoSubnoleggio, Subnoleggio, SubnoleggioRiga } from '../../types/database'
import { useAggiornaLavori } from '../lavori/chiavi'
import type { Conflitto } from '../lavori/disponibilita'

/**
 * Sub-noleggi: materiale preso a noleggio da altri service (0007_subnoleggi.sql).
 *
 * Regola della disponibilità:
 * - collegato a un lavoro → è riservato a quel lavoro: ne riduce l'impegno e
 *   ciò che si carica dal magazzino (non ha i nostri codici, non si scansiona);
 * - senza lavoro → aggiunge pezzi liberi a tutti, tra ritiro e riconsegna.
 * Le chiavi stanno sotto "lavori": cambiano disponibilità, carico e statistiche.
 */
export const chiaviSubnoleggi = {
  tutti: ['lavori', 'subnoleggi'] as const,
  elenco: ['lavori', 'subnoleggi', 'elenco'] as const,
  dettaglio: (id: string) => ['lavori', 'subnoleggi', 'dettaglio', id] as const,
}

export const CAMPI_SUBNOLEGGIO = `
  id, fornitore_id, lavoro_id, data_ritiro, data_riconsegna, stato, costo_eur, ritirato_at, riconsegnato_at, note, created_at,
  fornitore:anagrafiche!subnoleggi_fornitore_id_fkey (id, ragione_sociale, telefono),
  lavoro:lavori!subnoleggi_lavoro_id_fkey (id, numero, nome, stato, data_uscita, data_rientro_prevista),
  righe:subnoleggio_righe!subnoleggio_righe_subnoleggio_id_fkey (
    id, articolo_id, descrizione, quantita, note,
    articolo:articoli!subnoleggio_righe_articolo_id_fkey (id, nome, codice_interno, tipo)
  )
`

/** Il costo arriva dal database come testo (numeric): lo rendiamo numero */
function normalizza(s: Subnoleggio): Subnoleggio {
  return { ...s, costo_eur: s.costo_eur === null ? null : Number(s.costo_eur) }
}

export function useSubnoleggi() {
  return useQuery({
    queryKey: chiaviSubnoleggi.elenco,
    queryFn: async () => {
      const data = await tutte<Subnoleggio>((da, a) =>
        supabase.from('subnoleggi').select(CAMPI_SUBNOLEGGIO).order('data_ritiro', { ascending: false }).order('id').range(da, a),
      )
      return data.map(normalizza)
    },
  })
}

export function useSubnoleggio(id: string) {
  const queryClient = useQueryClient()
  return useQuery({
    queryKey: chiaviSubnoleggi.dettaglio(id),
    enabled: !!id,
    placeholderData: () => queryClient.getQueryData<Subnoleggio[]>(chiaviSubnoleggi.elenco)?.find((s) => s.id === id),
    queryFn: async () => {
      const { data, error } = await supabase.from('subnoleggi').select(CAMPI_SUBNOLEGGIO).eq('id', id).maybeSingle()
      if (error) throw error
      return data ? normalizza(data as unknown as Subnoleggio) : null
    },
  })
}

/** Una riga del modulo: dal catalogo (articolo) oppure libera (descrizione) */
export type RigaModulo = {
  /** id della riga già salvata */
  id?: string
  articolo_id: string | null
  /** nome mostrato (articolo) o testo libero */
  descrizione: string
  quantita: number
}

export type DatiSubnoleggio = {
  fornitore_id: string
  lavoro_id: string | null
  data_ritiro: string
  data_riconsegna: string
  costo_eur: number | null
  note: string | null
}

/**
 * Salva testata e righe: crea, oppure aggiorna e confronta le righe con
 * quelle esistenti (aggiunge, modifica o toglie solo ciò che è cambiato).
 */
export function useSalvaSubnoleggio(id?: string) {
  const aggiorna = useAggiornaLavori()
  return useMutation({
    mutationFn: async ({ dati, righe, prima = [] }: { dati: DatiSubnoleggio; righe: RigaModulo[]; prima?: SubnoleggioRiga[] }) => {
      let subId = id
      if (subId) {
        const { error } = await supabase.from('subnoleggi').update(dati).eq('id', subId)
        if (error) throw error
      } else {
        const { data, error } = await supabase.from('subnoleggi').insert(dati).select('id').single()
        if (error) throw error
        subId = data.id as string
      }

      const tenute = new Set(righe.filter((r) => r.id).map((r) => r.id))
      const daTogliere = prima.filter((p) => !tenute.has(p.id)).map((p) => p.id)
      if (daTogliere.length) {
        const { error } = await supabase.from('subnoleggio_righe').delete().in('id', daTogliere)
        if (error) throw error
      }
      for (const r of righe.filter((r) => r.id)) {
        const p = prima.find((x) => x.id === r.id)
        const descrizione = r.articolo_id ? null : r.descrizione.trim()
        if (p && p.quantita === r.quantita && (p.descrizione ?? '') === (descrizione ?? '')) continue
        const { error } = await supabase.from('subnoleggio_righe').update({ quantita: r.quantita, descrizione }).eq('id', r.id!)
        if (error) throw error
      }
      const nuove = righe.filter((r) => !r.id)
      if (nuove.length) {
        const { error } = await supabase.from('subnoleggio_righe').insert(
          nuove.map((r) => ({
            subnoleggio_id: subId,
            articolo_id: r.articolo_id,
            descrizione: r.articolo_id ? null : r.descrizione.trim(),
            quantita: r.quantita,
          })),
        )
        if (error) throw error
      }
      return subId!
    },
    onSuccess: aggiorna,
  })
}

export function useCambiaStatoSubnoleggio(id: string) {
  const aggiorna = useAggiornaLavori()
  return useMutation({
    mutationFn: async (stato: StatoSubnoleggio) => {
      const { error } = await supabase.rpc('cambia_stato_subnoleggio', { p_id: id, p_stato: stato })
      if (error) throw error
    },
    onSuccess: aggiorna,
  })
}

/** Solo costo e note: si possono cambiare anche a sub-noleggio concluso (la fattura arriva dopo) */
export function useSalvaCosto(id: string) {
  const aggiorna = useAggiornaLavori()
  return useMutation({
    mutationFn: async (costo: number | null) => {
      const { error } = await supabase.from('subnoleggi').update({ costo_eur: costo }).eq('id', id)
      if (error) throw error
    },
    onSuccess: aggiorna,
  })
}

/** "2× Testa mobile beam · Ledwall 4×3" */
export function descriviRighe(righe: Pick<SubnoleggioRiga, 'quantita' | 'descrizione' | 'articolo'>[]): string {
  return righe.map((r) => `${r.quantita}× ${r.articolo?.nome ?? r.descrizione ?? ''}`).join(' · ')
}

/** Il sub-noleggio conta (per il lavoro, la disponibilità e i costi)? */
export function subAttivo(stato: StatoSubnoleggio): boolean {
  return stato !== 'annullato'
}

/** In ritardo: ritirato e la data di riconsegna è passata */
export function inRitardo(s: Pick<Subnoleggio, 'stato' | 'data_riconsegna'>, ora = Date.now()): boolean {
  return s.stato === 'ritirato' && new Date(s.data_riconsegna).getTime() < ora
}

/** Sub-noleggiati per articolo, dai sub-noleggi (non annullati) di un lavoro */
export function subnoleggiatiPerArticolo(
  subnoleggi: { stato: StatoSubnoleggio; righe: { articolo_id: string | null; quantita: number }[] }[] | undefined,
): Map<string, number> {
  const m = new Map<string, number>()
  for (const s of subnoleggi ?? []) {
    if (!subAttivo(s.stato)) continue
    for (const r of s.righe) if (r.articolo_id) m.set(r.articolo_id, (m.get(r.articolo_id) ?? 0) + r.quantita)
  }
  return m
}

/** Indirizzo del nuovo sub-noleggio già compilato con lavoro e materiale mancante */
export function linkSubnoleggia(lavoroId: string, conflitti: Conflitto[] = []): string {
  return linkSubnoleggiaRighe(lavoroId, conflitti.map((c) => ({ articolo_id: c.riga.articolo_id, quantita: c.mancano })))
}

/** Come linkSubnoleggia, partendo da articolo e quantità mancante */
export function linkSubnoleggiaRighe(lavoroId: string, mancanti: { articolo_id: string; quantita: number }[]): string {
  const righe = mancanti.filter((m) => m.quantita > 0).map((m) => `${m.articolo_id}:${m.quantita}`)
  return `/subnoleggi/nuovo?lavoro=${lavoroId}${righe.length ? `&righe=${righe.join(',')}` : ''}`
}
