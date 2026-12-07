import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router/dom'
import { Toaster } from 'sonner'
import { AggiornamentoApp } from '../components/layout/AggiornamentoApp'
import { AuthProvider } from '../features/auth/AuthProvider'
import { ConfigurazioneMancante } from '../features/auth/ConfigurazioneMancante'
import { queryClient } from '../lib/queryClient'
import { supabaseConfigurato } from '../lib/supabase'
import { useTema } from '../lib/tema'
import { router } from './router'

/** Radice dell'app: collega dati, login, navigazione e notifiche */
export function App() {
  const tema = useTema()

  return (
    <>
      {supabaseConfigurato ? (
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <RouterProvider router={router} />
          </AuthProvider>
        </QueryClientProvider>
      ) : (
        <ConfigurazioneMancante />
      )}
      <AggiornamentoApp />
      <Toaster
        position="top-center"
        theme={tema === 'chiaro' ? 'light' : 'dark'}
        richColors
        closeButton
        offset="calc(env(safe-area-inset-top) + 12px)"
        toastOptions={{ className: 'text-base' }}
      />
    </>
  )
}
