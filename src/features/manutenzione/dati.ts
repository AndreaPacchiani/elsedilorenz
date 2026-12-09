import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { tutte } from '../../lib/paginazione'
import { supabase } from '../../lib/supabase'
import type { Anagrafica, EsitoManutenzione, Manutenzione, TipoRiparatore } from '../../types/database'
import { chiaviInventario } from '../inventario/dati'
import { chiavi } from '../lavori/chiavi'

/**
 * Guasti e riparazioni. Apertura, avanzamento e chiusura passano dalle
 * funzioni del database (0005_manutenzione.sql), che cambiano lo stato del
 * materiale e scrivono nello storico; i dettagli (chi ripara, costo, note)
 * si salvano direttamente.
 */

export const chiaviManutenzione = {
  tutto: ['manutenzioni'] as const,
  aperte: ['manutenzioni', 'aperte'] as const,
  chiuse: ['manutenzioni', 'chiuse'] as const,
  dettaglio: (id: string) => ['manutenzioni', 'dettaglio', id] as const,
}

const CAMPI = `
  id, articolo_id, pezzo_id, quantita, lavoro_id, problema, segnalato_at, stato,
  riparatore_tipo, riparatore_nome, laboratorio_id, costo_eur, esito, chiuso_at, note,
  articolo:articoli!manutenzioni_articolo_id_fkey (id, nome, codice_interno, tipo, marca, modello, foto_path),
  pezzo:pezzi!manutenzioni_pezzo_fk (id, codice),
  lavoro:lavori!manutenzioni_lavoro_id_fkey (id, numero, nome),
  laboratorio:anagrafiche!manutenzioni_laboratorio_id_fkey (id, ragione_sociale, telefono),
  segnalatore:profili!manutenzioni_segnalato_da_fkey (nome)
`

/** Quanti giorni chiuse restano nella vista "Chiuse" */
export const GIORNI_CHIUSE = 365

/** Tutte le riparazioni non chiuse (sono poche: si scaricano tutte) */
export function useManutenzioniAperte() {
  return useQuery({
    queryKey: chiaviManutenzione.aperte,
    queryFn: async () => {
      return tutte<Manutenzione>((da, a) =>
        supabase.from('manutenzioni').select(CAMPI).neq('stato', 'chiusa').order('segnalato_at').order('id').range(da, a),
      )
    },
  })
}

/** Le riparazioni chiuse nell'ultimo anno, dalla più recente */
export function useManutenzioniChiuse(attiva = true) {
  return useQuery({
    queryKey: chiaviManutenzione.chiuse,
    enabled: attiva,
    queryFn: async () => {
      const dal = new Date(Date.now() - GIORNI_CHIUSE * 86_400_000).toISOString()
      return tutte<Manutenzione>((da, a) =>
        supabase
          .from('manutenzioni')
          .select(CAMPI)
          .eq('stato', 'chiusa')
          .gte('chiuso_at', dal)
          .order('chiuso_at', { ascending: false })
          .order('id')
          .range(da, a),
      )
    },
  })
}

export function useManutenzione(id: string) {
  const queryClient = useQueryClient()
  return useQuery({
    queryKey: chiaviManutenzione.dettaglio(id),
    // la scheda si apre subito con i dati della lista, se ci sono
    placeholderData: () =>
      [chiaviManutenzione.aperte, chiaviManutenzione.chiuse]
        .flatMap((k) => queryClient.getQueryData<Manutenzione[]>(k) ?? [])
        .find((m) => m.id === id),
    queryFn: async () => {
      const { data, error } = await supabase.from('manutenzioni').select(CAMPI).eq('id', id).maybeSingle()
      if (error) throw error
      return (data as unknown as Manutenzione | null) ?? null
    },
  })
}

/** Riparazioni aperte di un articolo (anche dei suoi pezzi), dalla lista aperte */
export function useManutenzioniArticolo(articoloId: string) {
  const aperte = useManutenzioniAperte()
  return { ...aperte, data: aperte.data?.filter((m) => m.articolo_id === articoloId) }
}

/** Fornitori in anagrafica: tra loro si sceglie il laboratorio esterno */
export function useFornitori() {
  return useQuery({
    queryKey: [...chiavi.anagrafiche, 'fornitori'],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('anagrafiche')
        .select('id, ragione_sociale, telefono')
        .eq('is_fornitore', true)
        .is('archiviato_at', null)
        .order('ragione_sociale')
        .limit(1000) // i fornitori sono pochi
      if (error) throw error
      return data as Pick<Anagrafica, 'id' | 'ragione_sociale' | 'telefono'>[]
    },
  })
}

/** Dopo ogni cambio: riparazioni, inventario (stati e quantità) e disponibilità dei lavori */
function useAggiornaManutenzioni() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all(
      [chiaviManutenzione.tutto, chiaviInventario.tutto, chiavi.lavori].map((queryKey) =>
        queryClient.invalidateQueries({ queryKey }),
      ),
    )
}

export type DatiRiparatore = {
  riparatore_tipo: TipoRiparatore | null
  riparatore_nome: string | null
  laboratorio_id: string | null
}

/** Prima di salvare: spazi tolti, nome vuoto = nessun nome */
export function pulisciRiparatore(v: DatiRiparatore): DatiRiparatore {
  return {
    riparatore_tipo: v.riparatore_tipo,
    riparatore_nome: v.laboratorio_id ? null : v.riparatore_nome?.trim() || null,
    laboratorio_id: v.riparatore_tipo === 'esterno' ? v.laboratorio_id : null,
  }
}

export type NuovaManutenzione = DatiRiparatore & {
  articolo_id: string
  pezzo_id: string | null
  quantita: number
  lavoro_id: string | null
  problema: string
  note: string | null
}

export function useApriManutenzione() {
  const aggiorna = useAggiornaManutenzioni()
  return useMutation({
    mutationFn: async (m: NuovaManutenzione) => {
      const { data, error } = await supabase.rpc('apri_manutenzione', {
        p_articolo_id: m.articolo_id,
        p_problema: m.problema,
        p_pezzo_id: m.pezzo_id,
        p_quantita: m.quantita,
        p_lavoro_id: m.lavoro_id,
        p_riparatore_tipo: m.riparatore_tipo,
        p_riparatore_nome: m.riparatore_nome,
        p_laboratorio_id: m.laboratorio_id,
        p_note: m.note,
      })
      if (error) throw error
      return data as string
    },
    onSuccess: aggiorna,
  })
}

export type DettagliManutenzione = DatiRiparatore & {
  problema: string
  costo_eur: number | null
  note: string | null
}

export function useModificaManutenzione(id: string) {
  const aggiorna = useAggiornaManutenzioni()
  return useMutation({
    mutationFn: async (dati: DettagliManutenzione) => {
      const { error } = await supabase.from('manutenzioni').update(dati).eq('id', id)
      if (error) throw error
    },
    onSuccess: aggiorna,
  })
}

export function useSegnaInRiparazione(id: string) {
  const aggiorna = useAggiornaManutenzioni()
  return useMutation({
    mutationFn: async (inRiparazione: boolean) => {
      const { error } = await supabase.rpc('segna_in_riparazione', {
        p_manutenzione_id: id,
        p_in_riparazione: inRiparazione,
      })
      if (error) throw error
    },
    onSuccess: aggiorna,
  })
}

export function useChiudiManutenzione(id: string) {
  const aggiorna = useAggiornaManutenzioni()
  return useMutation({
    mutationFn: async ({ esito, costo, note }: { esito: EsitoManutenzione; costo: number | null; note: string | null }) => {
      const { error } = await supabase.rpc('chiudi_manutenzione', {
        p_manutenzione_id: id,
        p_esito: esito,
        p_costo_eur: costo,
        p_note: note,
      })
      if (error) throw error
    },
    onSuccess: aggiorna,
  })
}

/** "AUD-0004-07" per un pezzo, "3 pezzi" per gli articoli a quantità */
export function cosaGuasto(m: Pick<Manutenzione, 'pezzo' | 'quantita'>): string {
  return m.pezzo ? m.pezzo.codice : m.quantita === 1 ? '1 pezzo' : `${m.quantita} pezzi`
}

/** Chi ripara, in breve: "Interno · Gino", "Laboratorio Rossi", "Da assegnare" */
export function chiRipara(m: Pick<Manutenzione, 'riparatore_tipo' | 'riparatore_nome' | 'laboratorio'>): string {
  const nome = m.laboratorio?.ragione_sociale ?? m.riparatore_nome
  if (!m.riparatore_tipo) return nome ?? 'Da assegnare'
  const tipo = m.riparatore_tipo === 'interno' ? 'Interno' : 'Esterno'
  return nome ? `${tipo} · ${nome}` : tipo
}

/** Giorni da quando è stato segnalato il guasto */
export function giorniDa(data: string): number {
  return Math.max(0, Math.floor((Date.now() - new Date(data).getTime()) / 86_400_000))
}
