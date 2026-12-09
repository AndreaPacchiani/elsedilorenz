import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { tutte } from '../../lib/paginazione'
import { supabase } from '../../lib/supabase'
import type { Anagrafica } from '../../types/database'
import { normalizza } from '../inventario/dati'
import { chiavi, useAggiornaLavori } from '../lavori/chiavi'

/** Clienti e fornitori (stessa tabella: una ditta può essere entrambi) */

const CAMPI = `id, ragione_sociale, is_cliente, is_fornitore, referente, telefono, email,
  partita_iva, codice_fiscale, indirizzo, note, created_at`

export function useAnagrafiche() {
  return useQuery({
    queryKey: [...chiavi.anagrafiche, 'elenco'],
    queryFn: async () => {
      return tutte<Anagrafica>((da, a) =>
        supabase.from('anagrafiche').select(CAMPI).is('archiviato_at', null).order('ragione_sociale').order('id').range(da, a),
      )
    },
  })
}

export function useAnagrafica(id: string) {
  const queryClient = useQueryClient()
  return useQuery({
    queryKey: chiavi.anagrafica(id),
    placeholderData: () =>
      queryClient.getQueryData<Anagrafica[]>([...chiavi.anagrafiche, 'elenco'])?.find((a) => a.id === id),
    queryFn: async () => {
      const { data, error } = await supabase.from('anagrafiche').select(CAMPI).eq('id', id).maybeSingle()
      if (error) throw error
      return (data as Anagrafica | null) ?? null
    },
  })
}

export function testoRicercaAnagrafica(a: Anagrafica): string {
  return normalizza([a.ragione_sociale, a.referente, a.telefono, a.email, a.partita_iva, a.indirizzo].filter(Boolean).join(' '))
}

export type DatiAnagrafica = Omit<Anagrafica, 'id' | 'created_at'>

export function useSalvaAnagrafica(id?: string) {
  const aggiorna = useAggiornaLavori()
  return useMutation({
    mutationFn: async (dati: DatiAnagrafica) => {
      if (id) {
        const { error } = await supabase.from('anagrafiche').update(dati).eq('id', id)
        if (error) throw error
        return id
      }
      const { data, error } = await supabase.from('anagrafiche').insert(dati).select('id').single()
      if (error) throw error
      return data.id as string
    },
    onSuccess: aggiorna,
  })
}

/** Archiviare = nasconderla dagli elenchi; lavori e preventivi passati restano */
export function useArchiviaAnagrafica(id: string) {
  const aggiorna = useAggiornaLavori()
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from('anagrafiche')
        .update({ archiviato_at: new Date().toISOString() })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: aggiorna,
  })
}
