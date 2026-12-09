import { useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import type { TipoArticolo } from '../../types/database'
import { chiaviInventario } from './dati'

/**
 * Modifiche all'inventario. Dopo ogni modifica si ricaricano i dati
 * dell'inventario, così elenco e schede restano allineati.
 * Stati e quantità passano dalle funzioni del database (0002_inventario.sql),
 * che scrivono anche nello storico.
 */

function useAggiornaInventario() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: chiaviInventario.tutto })
}

/** Testo leggibile di un errore di Supabase */
export function messaggioErrore(e: unknown): string {
  if (e && typeof e === 'object' && 'message' in e) return String((e as { message: unknown }).message)
  return 'Errore sconosciuto'
}

export type DatiArticolo = {
  nome: string
  categoria_id: string
  marca: string | null
  modello: string | null
  codice_interno: string | null
  ubicazione_id: string | null
  peso_kg: number | null
  valore_eur: number | null
  prezzo_giorno_eur: number | null
  note: string | null
}

/** Valore e prezzo stanno in una tabella a parte (solo responsabili, 0009) */
async function salvaPrezzi(articoloId: string, dati: Pick<DatiArticolo, 'valore_eur' | 'prezzo_giorno_eur'>) {
  const { error } = await supabase.from('articoli_prezzi').upsert({
    articolo_id: articoloId,
    valore_eur: dati.valore_eur,
    prezzo_giorno_eur: dati.prezzo_giorno_eur,
  })
  if (error) throw error
}

/** Nuovo articolo; per i serializzati crea anche i pezzi (codici automatici) */
export function useCreaArticolo() {
  const aggiorna = useAggiornaInventario()
  return useMutation({
    mutationFn: async ({ dati, tipo, quantita }: { dati: DatiArticolo; tipo: TipoArticolo; quantita: number }) => {
      const { valore_eur, prezzo_giorno_eur, ...campi } = dati
      const { data, error } = await supabase
        .from('articoli')
        .insert({ ...campi, tipo, quantita_totale: tipo === 'quantita' ? quantita : 0 })
        .select('id')
        .single()
      if (error) throw error
      if (valore_eur !== null || prezzo_giorno_eur !== null) await salvaPrezzi(data.id, { valore_eur, prezzo_giorno_eur })
      if (tipo === 'serializzato' && quantita > 0) {
        const { error: e2 } = await supabase
          .from('pezzi')
          .insert(Array.from({ length: quantita }, () => ({ articolo_id: data.id })))
        if (e2) throw e2
      }
      return data.id as string
    },
    onSuccess: aggiorna,
  })
}

export function useModificaArticolo(id: string) {
  const aggiorna = useAggiornaInventario()
  return useMutation({
    mutationFn: async (dati: DatiArticolo) => {
      // codice vuoto = lascia quello attuale (il database lo genera solo per i nuovi)
      const { codice_interno, valore_eur, prezzo_giorno_eur, ...resto } = dati
      const { error } = await supabase
        .from('articoli')
        .update(codice_interno ? { ...resto, codice_interno } : resto)
        .eq('id', id)
      if (error) throw error
      await salvaPrezzi(id, { valore_eur, prezzo_giorno_eur })
    },
    onSuccess: aggiorna,
  })
}

/** Archiviare = togliere dall'elenco senza perdere lo storico */
export function useArchiviaArticolo(id: string) {
  const aggiorna = useAggiornaInventario()
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from('articoli')
        .update({ archiviato_at: new Date().toISOString() })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: aggiorna,
  })
}

export function useAggiungiPezzi(articoloId: string) {
  const aggiorna = useAggiornaInventario()
  return useMutation({
    mutationFn: async (quanti: number) => {
      const { error } = await supabase
        .from('pezzi')
        .insert(Array.from({ length: quanti }, () => ({ articolo_id: articoloId })))
      if (error) throw error
    },
    onSuccess: aggiorna,
  })
}

export function useRettificaQuantita(articoloId: string) {
  const aggiorna = useAggiornaInventario()
  return useMutation({
    mutationFn: async ({ quantita, nota }: { quantita: number; nota: string }) => {
      const { error } = await supabase.rpc('rettifica_quantita', {
        p_articolo_id: articoloId,
        p_nuova_quantita: quantita,
        p_nota: nota || null,
      })
      if (error) throw error
    },
    onSuccess: aggiorna,
  })
}

export type DatiPezzo = {
  codice: string
  numero_serie: string | null
  data_acquisto: string | null
  ubicazione_id: string | null
  note: string | null
}

export function useModificaPezzo(id: string) {
  const aggiorna = useAggiornaInventario()
  return useMutation({
    mutationFn: async (dati: DatiPezzo) => {
      const { error } = await supabase.from('pezzi').update(dati).eq('id', id)
      if (error) throw error
    },
    onSuccess: aggiorna,
  })
}

export function useCambiaServizioPezzo(id: string) {
  const aggiorna = useAggiornaInventario()
  return useMutation({
    mutationFn: async ({ azione, nota }: { azione: 'dismetti' | 'ripristina'; nota: string }) => {
      const { error } = await supabase.rpc(azione === 'dismetti' ? 'dismetti_pezzo' : 'ripristina_pezzo', {
        p_pezzo_id: id,
        p_nota: nota || null,
      })
      if (error) throw error
    },
    onSuccess: aggiorna,
  })
}
