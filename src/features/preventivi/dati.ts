import { useMutation, useQuery } from '@tanstack/react-query'
import { aInputData, giorniNoleggio } from '../../lib/date'
import { supabase } from '../../lib/supabase'
import type { Anagrafica, Impostazioni, Lavoro, Preventivo, PreventivoRiga } from '../../types/database'
import { descrizioneArticolo } from '../inventario/dati'
import { chiavi, useAggiornaLavori } from '../lavori/chiavi'
import { CAMPI_PREVENTIVO, type LavoroCompleto, type RigaConArticolo } from '../lavori/dati'
import { coefficientePer, normalizzaPreventivo } from './calcolo'

/** Preventivi e dati dell'azienda */

const CAMPI_IMPOSTAZIONI = `ragione_sociale, indirizzo, partita_iva, codice_fiscale, telefono, email, sito, iban,
  logo_path, iva_percentuale, validita_giorni, condizioni, coefficienti, coeff_giorno_extra`

/** I numeri del database (numeric) arrivano come numeri o testo: sempre numeri */
function normalizzaImpostazioni(i: Impostazioni): Impostazioni {
  return {
    ...i,
    iva_percentuale: Number(i.iva_percentuale),
    coefficienti: i.coefficienti.map(Number),
    coeff_giorno_extra: Number(i.coeff_giorno_extra),
  }
}

export function useImpostazioni() {
  return useQuery({
    queryKey: chiavi.impostazioni,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from('impostazioni').select(CAMPI_IMPOSTAZIONI).eq('id', 1).maybeSingle()
      if (error) throw error
      return data ? normalizzaImpostazioni(data as Impostazioni) : null
    },
  })
}

export function useSalvaImpostazioni() {
  const aggiorna = useAggiornaLavori()
  return useMutation({
    mutationFn: async (dati: Partial<Impostazioni>) => {
      const { error } = await supabase.from('impostazioni').update(dati).eq('id', 1)
      if (error) throw error
    },
    onSuccess: aggiorna,
  })
}

export type LavoroDelPreventivo = Pick<
  Lavoro,
  'id' | 'numero' | 'nome' | 'luogo' | 'stato' | 'data_uscita' | 'data_rientro_prevista' | 'data_evento' | 'data_evento_fine'
>
export type PreventivoCompleto = Preventivo & {
  lavoro: LavoroDelPreventivo
  cliente: Anagrafica | null
}

export function usePreventivo(id: string) {
  return useQuery({
    queryKey: chiavi.preventivo(id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('preventivi')
        .select(
          `${CAMPI_PREVENTIVO},
           lavoro:lavori!preventivi_lavoro_id_fkey (id, numero, nome, luogo, stato, data_uscita, data_rientro_prevista, data_evento, data_evento_fine),
           cliente:anagrafiche!preventivi_cliente_id_fkey (id, ragione_sociale, is_cliente, is_fornitore, referente, telefono, email, partita_iva, codice_fiscale, indirizzo, note, created_at)`,
        )
        .eq('id', id)
        .maybeSingle()
      if (error) throw error
      return data ? normalizzaPreventivo(data as unknown as PreventivoCompleto) : null
    },
  })
}

/** "Testa mobile spot – Cameo Auro Spot Z300" */
export function descrizioneRiga(r: RigaConArticolo): string {
  const d = descrizioneArticolo(r.articolo)
  return d ? `${r.articolo.nome} – ${d}` : r.articolo.nome
}

/** Righe del preventivo a partire dal materiale del lavoro, con i prezzi di listino */
export function righeDaLavoro(righe: RigaConArticolo[]): Omit<PreventivoRiga, 'id'>[] {
  return righe.map((r, i) => ({
    articolo_id: r.articolo_id,
    descrizione: descrizioneRiga(r),
    quantita: r.quantita,
    prezzo_giorno: Number(r.articolo.prezzo_giorno_eur ?? 0),
    ordine: i,
  }))
}

/** Nuovo preventivo: copia il materiale del lavoro con i prezzi di listino */
export function useCreaPreventivo() {
  const aggiorna = useAggiornaLavori()
  return useMutation({
    mutationFn: async ({ lavoro, impostazioni }: { lavoro: LavoroCompleto; impostazioni: Impostazioni | null | undefined }) => {
      const giorni = giorniNoleggio(lavoro.data_uscita, lavoro.data_rientro_prevista)
      const { data, error } = await supabase
        .from('preventivi')
        .insert({
          lavoro_id: lavoro.id,
          cliente_id: lavoro.cliente?.id ?? null,
          data: aInputData(new Date()),
          giorni,
          coefficiente: coefficientePer(giorni, impostazioni ?? undefined),
          iva_percentuale: impostazioni?.iva_percentuale ?? 22,
        })
        .select('id')
        .single()
      if (error) throw error
      const righe = righeDaLavoro(lavoro.righe)
      if (righe.length) {
        const { error: e2 } = await supabase
          .from('preventivo_righe')
          .insert(righe.map((r) => ({ ...r, preventivo_id: data.id })))
        if (e2) {
          // niente preventivi vuoti a metà
          await supabase.from('preventivi').delete().eq('id', data.id)
          throw e2
        }
      }
      return data.id as string
    },
    onSuccess: aggiorna,
  })
}

export type ModifichePreventivo = {
  dati: Pick<
    Preventivo,
    'cliente_id' | 'valido_fino' | 'giorni' | 'coefficiente' | 'sconto_percentuale' | 'prezzo_finale' | 'iva_percentuale' | 'stato' | 'note' | 'condizioni'
  >
  /** righe come sono ora nell'editor (id assente = nuova) */
  righe: (Omit<PreventivoRiga, 'id'> & { id?: string })[]
  /** righe di partenza, per sapere cosa togliere */
  righeIniziali: PreventivoRiga[]
}

export function useSalvaPreventivo(id: string) {
  const aggiorna = useAggiornaLavori()
  return useMutation({
    mutationFn: async ({ dati, righe, righeIniziali }: ModifichePreventivo) => {
      const { error } = await supabase.from('preventivi').update(dati).eq('id', id)
      if (error) throw error

      const restano = new Set(righe.flatMap((r) => (r.id ? [r.id] : [])))
      const daTogliere = righeIniziali.filter((r) => !restano.has(r.id)).map((r) => r.id)
      if (daTogliere.length) {
        const { error: e } = await supabase.from('preventivo_righe').delete().in('id', daTogliere)
        if (e) throw e
      }
      const iniziali = new Map(righeIniziali.map((r) => [r.id, r]))
      const risultati = await Promise.all(
        righe.map((r, ordine) => {
          if (!r.id) {
            const { id: _nuova, ...campi } = r
            return supabase.from('preventivo_righe').insert({ ...campi, ordine, preventivo_id: id })
          }
          const prima = iniziali.get(r.id)
          if (
            prima &&
            prima.quantita === r.quantita &&
            Number(prima.prezzo_giorno) === r.prezzo_giorno &&
            prima.descrizione === r.descrizione &&
            prima.ordine === ordine
          ) {
            return null
          }
          return supabase
            .from('preventivo_righe')
            .update({ quantita: r.quantita, prezzo_giorno: r.prezzo_giorno, descrizione: r.descrizione, ordine })
            .eq('id', r.id)
        }),
      )
      const errore = risultati.find((x) => x?.error)?.error
      if (errore) throw errore
    },
    onSuccess: aggiorna,
  })
}

export function useEliminaPreventivo(id: string) {
  const aggiorna = useAggiornaLavori()
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('preventivi').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: aggiorna,
  })
}
