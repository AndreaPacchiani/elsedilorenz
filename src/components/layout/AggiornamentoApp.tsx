import { Download } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { gsap, useGSAP } from '../../lib/animazioni'

const OGNI_ORA = 60 * 60 * 1000

/**
 * Registra il service worker (ciò che rende l'app installabile e usabile
 * offline) e, quando è pubblicata una nuova versione, chiede se aggiornare:
 * un riquadro grande in basso, vicino al pollice e lontano dalla fotocamera
 * dell'iPhone. «Più tardi» lo nasconde finché non si riapre l'app.
 */
export function AggiornamentoApp() {
  const rif = useRef<HTMLDivElement>(null)
  const registrazione = useRef<ServiceWorkerRegistration | undefined>(undefined)
  const [rimandato, setRimandato] = useState(false)
  const [inCorso, setInCorso] = useState(false)
  const {
    needRefresh: [daAggiornare],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, r) {
      registrazione.current = r
    },
  })

  // Controlla ogni ora e ogni volta che si torna nell'app: sul telefono
  // resta sospesa in secondo piano e il controllo a tempo si ferma
  useEffect(() => {
    const controlla = () => void registrazione.current?.update().catch(() => {})
    const ritorno = () => {
      if (document.visibilityState !== 'visible') return
      setRimandato(false)
      controlla()
    }
    const ogni = setInterval(controlla, OGNI_ORA)
    document.addEventListener('visibilitychange', ritorno)
    return () => {
      clearInterval(ogni)
      document.removeEventListener('visibilitychange', ritorno)
    }
  }, [])

  const visibile = daAggiornare && !rimandato

  useGSAP(
    () => {
      if (visibile) gsap.from(rif.current, { y: 60, opacity: 0, duration: 0.6, ease: 'ios-molla' })
    },
    { dependencies: [visibile] },
  )

  if (!visibile) return null

  const aggiorna = () => {
    setInCorso(true)
    void updateServiceWorker(true)
    // di solito si ricarica da sola: se dopo 3 secondi siamo ancora qui, lo facciamo noi
    setTimeout(() => window.location.reload(), 3000)
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5.75rem+max(env(safe-area-inset-bottom),0.75rem))] z-[60] flex justify-center px-4">
      <div
        ref={rif}
        role="alert"
        className="pointer-events-auto w-full max-w-md rounded-3xl bg-primario-pieno p-4 text-white shadow-2xl shadow-black/50 ring-1 ring-white/25"
      >
        <div className="flex items-center gap-3">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-white/20">
            <Download className="size-6" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-[19px] leading-tight font-bold">C’è una nuova versione</p>
            <p className="mt-0.5 text-[15px] leading-snug">Aggiorna l’app per avere le ultime novità.</p>
          </div>
        </div>
        <div className="mt-4 flex gap-2">
          <button type="button" onClick={() => setRimandato(true)} className="min-h-12 rounded-full px-5 text-[16px] font-semibold active:bg-white/15">
            Più tardi
          </button>
          <button
            type="button"
            onClick={aggiorna}
            disabled={inCorso}
            className="min-h-12 flex-1 rounded-full bg-white px-5 text-[17px] font-bold text-[#5b2191] active:bg-white/85 disabled:opacity-80"
          >
            {inCorso ? 'Aggiorno…' : 'Aggiorna ora'}
          </button>
        </div>
      </div>
    </div>
  )
}
