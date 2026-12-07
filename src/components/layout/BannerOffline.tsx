import { WifiOff } from 'lucide-react'
import { useOnline } from '../../lib/online'

/**
 * Avviso quando il telefono non ha connessione.
 * Etichetta sopra la barra di navigazione (e sopra il pulsante Scansiona).
 */
export function BannerOffline() {
  const online = useOnline()
  if (online) return null

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-30 flex justify-center px-4"
    >
      <div className="flex items-center gap-2 rounded-full bg-fuori px-4 py-2 text-sm font-semibold text-white shadow-lg">
        <WifiOff className="size-4 shrink-0" aria-hidden />
        Sei offline: puoi solo consultare
      </div>
    </div>
  )
}
