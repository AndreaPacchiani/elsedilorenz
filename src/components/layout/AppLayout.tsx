import { Outlet, ScrollRestoration } from 'react-router'
import { BannerOffline } from './BannerOffline'
import { TabBar } from './TabBar'

/** Struttura comune delle pagine dopo il login: contenuto + barra in basso */
export function AppLayout() {
  return (
    <div className="min-h-dvh">
      <BannerOffline />
      {/* spazio in fondo per non finire sotto la barra di navigazione */}
      <main className="mx-auto max-w-3xl pb-[calc(6rem+env(safe-area-inset-bottom))]">
        <Outlet />
      </main>
      <TabBar />
      <ScrollRestoration />
    </div>
  )
}
