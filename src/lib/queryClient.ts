import { QueryClient } from '@tanstack/react-query'

/**
 * Gestione dei dati letti dal database (cache, ricaricamento, tentativi).
 * Nello step 2 aggiungeremo il salvataggio sul telefono per l'uso offline.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000, // i dati letti negli ultimi 30 secondi sono considerati freschi
      retry: 1,
      refetchOnWindowFocus: true, // quando torni sull'app, aggiorna i dati
      networkMode: 'offlineFirst', // senza rete mostra quello che c'è già in memoria
    },
    mutations: {
      networkMode: 'online',
    },
  },
})
