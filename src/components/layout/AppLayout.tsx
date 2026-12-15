import { useEffect } from 'react'
import { Outlet, ScrollRestoration } from 'react-router'
import { precaricaPagine } from '../../app/pagine'
import { useAuth } from '../../features/auth/useAuth'
import { BannerOffline } from './BannerOffline'
import { MenuPc } from './MenuPc'
import { TabBar } from './TabBar'
import { Transizione } from './Transizione'

/** Struttura comune delle pagine dopo il login: contenuto + barra in basso
 *  (telefono) o menu a sinistra (schermi grandi) */
export function AppLayout() {
  const { admin } = useAuth()
  // dopo il primo disegno: le altre schede in sottofondo
  useEffect(() => precaricaPagine(admin), [admin])

  return (
    <div className="min-h-dvh lg:pl-64">
      <MenuPc />
      <BannerOffline />
      {/* spazio in fondo per non finire sotto la barra di navigazione */}
      <main className="mx-auto max-w-3xl pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:max-w-4xl lg:pb-12">
        <Transizione>
          <Outlet />
        </Transizione>
      </main>
      <TabBar />
      {/* pagina aperta da un indirizzo: la posizione è la sua, non quella dell'ultima aperta così */}
      <ScrollRestoration getKey={(l) => (l.key === 'default' ? l.pathname : l.key)} />
    </div>
  )
}
