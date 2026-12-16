import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { RouterProvider } from 'react-router/dom'
import { Toaster } from 'sonner'
import { AggiornamentoApp } from '../components/layout/AggiornamentoApp'
import { AuthProvider } from '../features/auth/AuthProvider'
import { ConfigurazioneMancante } from '../features/auth/ConfigurazioneMancante'
import { daSalvare, DURATA_CACHE_MS, persister, queryClient } from '../lib/queryClient'
import { supabaseConfigurato } from '../lib/supabase'
import { useTema } from '../lib/tema'
import { router } from './router'

/** Radice dell'app: collega dati, login, navigazione e notifiche */
export function App() {
  const tema = useTema()

  return (
    <>
      {supabaseConfigurato ? (
        // I dati salvati sul telefono vengono ricaricati all'avvio: l'inventario
        // si consulta anche offline. Una nuova versione dell'app li scarta.
        <PersistQueryClientProvider
          client={queryClient}
          persistOptions={{
            persister,
            maxAge: DURATA_CACHE_MS,
            buster: __VERSIONE_APP__,
            dehydrateOptions: { shouldDehydrateQuery: daSalvare },
          }}
        >
          <AuthProvider>
            <RouterProvider router={router} />
          </AuthProvider>
        </PersistQueryClientProvider>
      ) : (
        <ConfigurazioneMancante />
      )}
      <AggiornamentoApp />
      <Toaster
        position="top-center"
        theme={tema === 'chiaro' ? 'light' : 'dark'}
        closeButton
        gap={10}
        offset="calc(env(safe-area-inset-top) + 12px)"
        // sui telefoni conta solo questo: senza, gli avvisi finiscono sotto la fotocamera dell’iPhone
        mobileOffset={{ top: 'calc(env(safe-area-inset-top) + 12px)', left: 16, right: 16 }}
        toastOptions={{ className: 'toast-ios', closeButtonAriaLabel: 'Chiudi avviso' }}
      />
    </>
  )
}
