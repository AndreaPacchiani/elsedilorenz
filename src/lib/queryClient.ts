import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'
import { QueryClient, type Query } from '@tanstack/react-query'
import { del, get, set } from 'idb-keyval'

/**
 * Gestione dei dati letti dal database (cache, ricaricamento, tentativi)
 * e loro salvataggio sul telefono, per consultarli anche senza rete.
 */

/** Per quanto tempo i dati salvati sul telefono restano validi */
export const DURATA_CACHE_MS = 7 * 24 * 60 * 60 * 1000

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000, // i dati letti negli ultimi 30 secondi sono considerati freschi
      gcTime: DURATA_CACHE_MS, // devono restare in memoria almeno quanto sul telefono
      retry: 1,
      refetchOnWindowFocus: true, // quando torni sull'app, aggiorna i dati
      networkMode: 'offlineFirst', // senza rete mostra quello che c'è già in memoria
    },
    mutations: {
      networkMode: 'online',
    },
  },
})

/** Salvataggio in IndexedDB (la memoria del browser per i dati grandi) */
export const persister = createAsyncStoragePersister({
  storage: { getItem: get, setItem: set, removeItem: del },
  key: 'magazzino-cache',
  throttleTime: 2000,
})

// Si salvano sul telefono solo i dati utili offline: inventario, categorie,
// ubicazioni, profilo, i link delle foto (il service worker conserva le
// immagini stesse), lavori, rubrica, preventivi, dati azienda e planimetrie
const DA_SALVARE = new Set([
  'inventario', 'categorie', 'ubicazioni', 'profilo', 'foto', 'foto-elenco',
  'lavori', 'anagrafiche', 'preventivi', 'impostazioni', 'manutenzioni', 'planimetrie',
])

export function daSalvare(query: Query): boolean {
  return query.state.status === 'success' && DA_SALVARE.has(String(query.queryKey[0]))
}

/** Cancella tutti i dati, in memoria e sul telefono (all'uscita) */
export async function svuotaCache() {
  queryClient.clear()
  await persister.removeClient()
}
