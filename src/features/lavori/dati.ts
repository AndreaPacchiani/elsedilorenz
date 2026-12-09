import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { formatOra } from '../../lib/format'
import { tutte } from '../../lib/paginazione'
import { supabase } from '../../lib/supabase'
import type { Articolo, Categoria, Lavoro, LavoroRiga, Preventivo, StatoLavoroDb, Subnoleggio } from '../../types/database'
import { conPrezzi, normalizza } from '../inventario/dati'
import { normalizzaPreventivo } from '../preventivi/calcolo'
import { chiavi, useAggiornaLavori } from './chiavi'

/** Lavori (eventi e noleggi) con il loro materiale */

export const CAMPI_LAVORO = `
  id, numero, nome, luogo, referente, referente_telefono, data_uscita, data_evento,
  data_evento_fine, data_rientro_prevista, stato, note, created_at,
  cliente:anagrafiche!lavori_cliente_id_fkey (id, ragione_sociale)
`
export const CAMPI_PREVENTIVO = `
  id, anno, numero, lavoro_id, cliente_id, data, valido_fino, giorni, coefficiente,
  sconto_percentuale, prezzo_finale, iva_percentuale, stato, note, condizioni, created_at,
  righe:preventivo_righe!preventivo_righe_preventivo_id_fkey (id, articolo_id, descrizione, quantita, prezzo_giorno, ordine)
`
const CAMPI_RIGA = `
  id, articolo_id, quantita, qta_caricata, forzata, note, ordine,
  articolo:articoli!lavoro_righe_articolo_id_fkey (
    id, tipo, nome, marca, modello, codice_interno, peso_kg, foto_path, quantita_totale,
    prezzi:articoli_prezzi!articoli_prezzi_articolo_id_fkey (valore_eur, prezzo_giorno_eur),
    categoria:categorie!articoli_categoria_id_fkey (id, nome, prefisso, ordine)
  )
`

/** Sub-noleggi collegati al lavoro (step 7) */
const CAMPI_SUB_LAVORO = `
  id, stato, data_ritiro, data_riconsegna, costo_eur,
  fornitore:anagrafiche!subnoleggi_fornitore_id_fkey (id, ragione_sociale, telefono),
  righe:subnoleggio_righe!subnoleggio_righe_subnoleggio_id_fkey (
    id, articolo_id, descrizione, quantita, note,
    articolo:articoli!subnoleggio_righe_articolo_id_fkey (id, nome, codice_interno, tipo)
  )
`

export type SubnoleggioLavoro = Pick<Subnoleggio, 'id' | 'stato' | 'data_ritiro' | 'data_riconsegna' | 'costo_eur' | 'fornitore' | 'righe'>

export type ArticoloRiga = Pick<
  Articolo,
  'id' | 'tipo' | 'nome' | 'marca' | 'modello' | 'codice_interno' | 'prezzo_giorno_eur' | 'peso_kg' | 'foto_path' | 'quantita_totale'
> & { categoria: Categoria }

export type RigaConArticolo = LavoroRiga & { articolo: ArticoloRiga }

export type LavoroCompleto = Lavoro & {
  righe: RigaConArticolo[]
  preventivi: Preventivo[]
  /** sub-noleggi collegati, anche annullati (step 7) */
  subnoleggi: SubnoleggioLavoro[]
  /** true = dati presi dall'elenco, materiale e preventivi in arrivo */
  parziale: boolean
}

function ordinaRighe(righe: RigaConArticolo[]): RigaConArticolo[] {
  return [...righe].sort(
    (a, b) =>
      a.articolo.categoria.ordine - b.articolo.categoria.ordine ||
      a.articolo.nome.localeCompare(b.articolo.nome, 'it') ||
      a.articolo.codice_interno.localeCompare(b.articolo.codice_interno, 'it', { numeric: true }),
  )
}

export function ordinaPreventivi<T extends Pick<Preventivo, 'anno' | 'numero'>>(p: T[]): T[] {
  return [...p].sort((a, b) => b.anno - a.anno || b.numero - a.numero)
}

export function useElencoLavori() {
  return useQuery({
    queryKey: chiavi.elencoLavori,
    queryFn: async () => {
      return tutte<Lavoro>((da, a) =>
        supabase.from('lavori').select(CAMPI_LAVORO).order('data_uscita', { ascending: false }).order('id').range(da, a),
      )
    },
  })
}

export function useLavoro(id: string) {
  const queryClient = useQueryClient()
  return useQuery({
    queryKey: chiavi.lavoro(id),
    // Dall'elenco: intestazione e date si vedono subito (il materiale arriva dopo)
    placeholderData: () => {
      const l = queryClient.getQueryData<Lavoro[]>(chiavi.elencoLavori)?.find((x) => x.id === id)
      return l ? { ...l, righe: [], preventivi: [], subnoleggi: [], parziale: true } : undefined
    },
    queryFn: async (): Promise<LavoroCompleto | null> => {
      const { data, error } = await supabase
        .from('lavori')
        .select(
          `${CAMPI_LAVORO},
           righe:lavoro_righe!lavoro_righe_lavoro_id_fkey (${CAMPI_RIGA}),
           preventivi:preventivi!preventivi_lavoro_id_fkey (${CAMPI_PREVENTIVO}),
           subnoleggi:subnoleggi!subnoleggi_lavoro_id_fkey (${CAMPI_SUB_LAVORO})`,
        )
        .eq('id', id)
        .maybeSingle()
      if (error) throw error
      if (!data) return null
      const l = data as unknown as LavoroCompleto
      const righe = l.righe.map((r) => ({ ...r, articolo: conPrezzi(r.articolo) }))
      return { ...l, righe: ordinaRighe(righe), preventivi: ordinaPreventivi(l.preventivi.map(normalizzaPreventivo)), parziale: false }
    },
  })
}

/** Lavori in cui compare un articolo (per la sua scheda in inventario) */
export function useNoleggiArticolo(articoloId: string) {
  return useQuery({
    queryKey: chiavi.noleggiArticolo(articoloId),
    queryFn: async () => {
      type R = { quantita: number; lavoro: Pick<Lavoro, 'id' | 'numero' | 'nome' | 'stato' | 'data_uscita' | 'data_rientro_prevista'> }
      const data = await tutte<R>((da, a) =>
        supabase
          .from('lavoro_righe')
          .select(`quantita, lavoro:lavori!lavoro_righe_lavoro_id_fkey (id, numero, nome, stato, data_uscita, data_rientro_prevista)`)
          .eq('articolo_id', articoloId)
          .order('id')
          .range(da, a),
      )
      return data.sort((a, b) => b.lavoro.data_uscita.localeCompare(a.lavoro.data_uscita))
    },
  })
}

export function testoRicercaLavoro(l: Lavoro): string {
  return normalizza([`#${l.numero}`, l.nome, l.luogo, l.referente, l.cliente?.ragione_sociale, l.note].filter(Boolean).join(' '))
}

/** Il materiale si può cambiare finché il lavoro non è uscito, chiuso o annullato */
export function materialeModificabile(stato: StatoLavoroDb): boolean {
  return stato === 'opzione' || stato === 'confermato'
}

// ---------------------------------------------------------------------
// Modifiche
// ---------------------------------------------------------------------

export type DatiLavoro = {
  nome: string
  cliente_id: string | null
  luogo: string | null
  referente: string | null
  referente_telefono: string | null
  data_uscita: string
  data_rientro_prevista: string
  data_evento: string | null
  data_evento_fine: string | null
  note: string | null
}

export function useSalvaLavoro(id?: string) {
  const aggiorna = useAggiornaLavori()
  return useMutation({
    mutationFn: async ({ dati, stato }: { dati: DatiLavoro; stato?: 'opzione' | 'confermato' }) => {
      if (id) {
        const { error } = await supabase.from('lavori').update(dati).eq('id', id)
        if (error) throw error
        return id
      }
      const { data, error } = await supabase
        .from('lavori')
        .insert({ ...dati, stato: stato ?? 'opzione' })
        .select('id')
        .single()
      if (error) throw error
      return data.id as string
    },
    onSuccess: aggiorna,
  })
}

export function useCambiaStatoLavoro(id: string) {
  const aggiorna = useAggiornaLavori()
  return useMutation({
    mutationFn: async (stato: StatoLavoroDb) => {
      const { error } = await supabase.rpc('cambia_stato_lavoro', { p_lavoro_id: id, p_stato: stato })
      if (error) throw error
    },
    onSuccess: aggiorna,
  })
}

/**
 * Salva il materiale del lavoro: confronta le quantità scelte con le righe
 * esistenti e aggiunge, modifica o toglie solo ciò che è cambiato.
 */
export function useSalvaMateriale(lavoroId: string) {
  const aggiorna = useAggiornaLavori()
  return useMutation({
    mutationFn: async ({
      righe,
      scelte,
      forzate = new Set<string>(),
    }: {
      righe: LavoroRiga[]
      scelte: Map<string, number>
      /** articoli aggiunti anche se nelle date non bastano */
      forzate?: Set<string>
    }) => {
      const perArticolo = new Map(righe.map((r) => [r.articolo_id, r]))
      const daTogliere = righe.filter((r) => !(scelte.get(r.articolo_id)! > 0)).map((r) => r.id)
      const daCambiare = righe.filter((r) => {
        const q = scelte.get(r.articolo_id)
        return q !== undefined && q > 0 && (q !== r.quantita || forzate.has(r.articolo_id) !== r.forzata)
      })
      const daAggiungere = [...scelte].filter(([art, q]) => q > 0 && !perArticolo.has(art))

      if (daTogliere.length) {
        const { error } = await supabase.from('lavoro_righe').delete().in('id', daTogliere)
        if (error) throw error
      }
      for (const r of daCambiare) {
        const { error } = await supabase
          .from('lavoro_righe')
          .update({ quantita: scelte.get(r.articolo_id)!, forzata: forzate.has(r.articolo_id) })
          .eq('id', r.id)
        if (error) throw error
      }
      if (daAggiungere.length) {
        const { error } = await supabase
          .from('lavoro_righe')
          .insert(
            daAggiungere.map(([articolo_id, quantita]) => ({ lavoro_id: lavoroId, articolo_id, quantita, forzata: forzate.has(articolo_id) })),
          )
        if (error) throw error
      }
      return daTogliere.length + daCambiare.length + daAggiungere.length
    },
    onSuccess: aggiorna,
  })
}

const fmtBreve = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', timeZone: 'Europe/Rome' })

/** "12 dic 08:30 → 14 dic" */
export function periodoLavoro(l: Pick<Lavoro, 'data_uscita' | 'data_rientro_prevista'>): string {
  return `${fmtBreve.format(new Date(l.data_uscita))} ${formatOra(l.data_uscita)} → ${fmtBreve.format(new Date(l.data_rientro_prevista))}`
}
