import { useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase, tabellaDbMancante } from '../../../lib/supabase'
import type { ArticoloRif, Voce } from '../modello'

/**
 * Collegamenti tra i pezzi del catalogo e gli articoli del magazzino: si
 * confermano una volta e valgono per tutte le planimetrie (migrazione 0016). Il
 * disegno ne tiene comunque la sua copia: senza tabella o senza rete funziona.
 */

type Collegamenti = Record<string, Record<string, ArticoloRif>>
const CHIAVE = ['planimetrie', 'collegamenti-americane'] as const

type Riga = { serie: string; pezzo: string; articoli: { id: string; nome: string; codice_interno: string } | null }

/** serie → pezzo → articolo. null = la tabella non c'è ancora */
export function useCollegamenti() {
  return useQuery({
    queryKey: CHIAVE,
    queryFn: async (): Promise<Collegamenti | null> => {
      const { data, error } = await supabase.from('americane_articoli').select('serie, pezzo, articoli(id, nome, codice_interno)')
      if (error) {
        if (tabellaDbMancante(error)) return null
        throw error
      }
      const r: Collegamenti = {}
      for (const x of (data ?? []) as unknown as Riga[]) {
        if (x.articoli) (r[x.serie] ??= {})[x.pezzo] = { id: x.articoli.id, nome: x.articoli.nome, codice: x.articoli.codice_interno }
      }
      return r
    },
  })
}

/** Ricorda i collegamenti di un tipo per la prossima volta (i pezzi fuori catalogo restano solo nel disegno) */
export function useRicordaCollegamenti() {
  const queryClient = useQueryClient()
  return async (voce: Voce) => {
    const s = voce.serie
    const saputi = queryClient.getQueryData<Collegamenti | null>(CHIAVE)
    if (!s || !saputi) return
    const righe = Object.entries(s.articoli)
      .filter(([pezzo, a]) => !pezzo.startsWith('mio-') && saputi[s.id]?.[pezzo]?.id !== a.id)
      .map(([pezzo, a]) => ({ serie: s.id, pezzo, articolo_id: a.id }))
    if (!righe.length) return
    const { error } = await supabase.from('americane_articoli').upsert(righe, { onConflict: 'serie,pezzo' })
    if (error) throw error
    await queryClient.invalidateQueries({ queryKey: CHIAVE })
  }
}
