import { useQueryClient } from '@tanstack/react-query'

/**
 * Chiavi dei dati di clienti, lavori e preventivi.
 * Sono collegati tra loro (il lavoro mostra il cliente e i preventivi, la
 * scheda cliente i suoi lavori, le statistiche tutto): dopo una modifica
 * si ricarica l'intero gruppo, sono poche richieste.
 */
export const chiavi = {
  anagrafiche: ['anagrafiche'] as const,
  anagrafica: (id: string) => ['anagrafiche', 'dettaglio', id] as const,
  lavori: ['lavori'] as const,
  elencoLavori: ['lavori', 'elenco'] as const,
  lavoro: (id: string) => ['lavori', 'dettaglio', id] as const,
  noleggiArticolo: (id: string) => ['lavori', 'articolo', id] as const,
  preventivi: ['preventivi'] as const,
  preventivo: (id: string) => ['preventivi', 'dettaglio', id] as const,
  impostazioni: ['impostazioni'] as const,
  statistiche: ['statistiche'] as const,
}

export function useAggiornaLavori() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all(
      [chiavi.lavori, chiavi.preventivi, chiavi.anagrafiche, chiavi.statistiche].map((queryKey) =>
        queryClient.invalidateQueries({ queryKey }),
      ),
    )
}
