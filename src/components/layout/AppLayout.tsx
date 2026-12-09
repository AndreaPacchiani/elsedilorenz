import { useEffect } from 'react'
import { Outlet, ScrollRestoration } from 'react-router'
import { precaricaPagine } from '../../app/pagine'
import { BannerOffline } from './BannerOffline'
import { TabBar } from './TabBar'
import { Transizione } from './Transizione'

/** Struttura comune delle pagine dopo il login: contenuto + barra in basso */
export function AppLayout() {
  // dopo il primo disegno: le altre schede in sottofondo
  useEffect(() => precaricaPagine(), [])

  return (
    <div className="min-h-dvh">
      <BannerOffline />
      {/* spazio in fondo per non finire sotto la barra di navigazione */}
      <main className="mx-auto max-w-3xl pb-[calc(6.5rem+env(safe-area-inset-bottom))]">
        <Transizione>
          <Outlet />
        </Transizione>
      </main>
      <TabBar />
      <ScrollRestoration />
    </div>
  )
}
