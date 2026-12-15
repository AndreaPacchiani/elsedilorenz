import { WifiOff } from 'lucide-react'
import { useRef } from 'react'
import { gsap, useGSAP } from '../../lib/animazioni'
import { useOnline } from '../../lib/online'

/**
 * Avviso quando il telefono non ha connessione: una capsula che scende
 * con una molla sopra la barra di navigazione, come le notifiche di iOS.
 */
export function BannerOffline() {
  const online = useOnline()
  const rif = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      if (online) return
      gsap.from(rif.current, { y: 24, scale: 0.9, opacity: 0, duration: 0.6, ease: 'ios-molla' })
    },
    { dependencies: [online] },
  )

  if (online) return null

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(5.75rem+max(env(safe-area-inset-bottom),0.75rem))] z-30 flex justify-center px-4 lg:bottom-6 lg:left-64"
    >
      <div ref={rif} className="flex items-center gap-2 rounded-full bg-fuori/90 px-4 py-2 text-[15px] font-semibold text-white shadow-lg shadow-black/20 backdrop-blur-xl">
        <WifiOff className="size-4 shrink-0" aria-hidden />
        Sei offline: puoi solo consultare
      </div>
    </div>
  )
}
