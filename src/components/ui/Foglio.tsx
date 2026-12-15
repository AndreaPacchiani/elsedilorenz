import { X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Draggable, gsap, useGSAP } from '../../lib/animazioni'

type Props = {
  /** Nome della finestra per i lettori di schermo */
  etichetta: string
  /** Chiamata a chiusura finita (dopo l'animazione) */
  chiudi: () => void
  /** Contenuto; se è una funzione riceve "esci" per chiudere con l'animazione */
  children: ReactNode | ((esci: () => void) => ReactNode)
}

/**
 * Foglio che sale dal basso, come su iOS: sfondo scurito, maniglia in alto,
 * si chiude toccando fuori, con Esc o trascinandolo verso il basso.
 * Sugli schermi grandi sta al centro e ha il pulsante «Chiudi».
 */
export function Foglio({ etichetta, chiudi, children }: Props) {
  const fondo = useRef<HTMLDivElement>(null)
  const pannello = useRef<HTMLDivElement>(null)
  const maniglia = useRef<HTMLDivElement>(null)
  const chiudiRif = useRef(chiudi)
  const esciRif = useRef<() => void>(() => chiudi())
  /** Chiusura chiesta dal contenuto o dallo sfondo: l'animazione parte in un effetto */
  const [daChiudere, setDaChiudere] = useState(false)

  useEffect(() => {
    chiudiRif.current = chiudi
  })

  useGSAP((_contesto, contextSafe) => {
    // Entrata, trascinamento e uscita usano tutti "y" in pixel. Prima
    // l'entrata usava yPercent: Draggable, creato a metà animazione,
    // convertiva quello spostamento in pixel e lo lasciava lì, e il foglio
    // restava sotto il bordo dello schermo (si vedeva solo lo sfondo scuro).
    const fuori = () => (pannello.current?.offsetHeight ?? window.innerHeight) + 40

    let inUscita = false
    const esci = contextSafe!(() => {
      if (inUscita) return
      inUscita = true
      gsap
        .timeline({ onComplete: () => chiudiRif.current() })
        .to(pannello.current, { y: fuori(), duration: 0.32, ease: 'power2.in', overwrite: 'auto' })
        .to(fondo.current, { opacity: 0, duration: 0.28, ease: 'power1.in' }, '<0.04')
    })
    esciRif.current = esci

    // Prima il trascinamento (con il foglio al suo posto), poi l'entrata
    Draggable.create(pannello.current, {
      type: 'y',
      trigger: maniglia.current,
      bounds: { minY: 0, maxY: 2000 },
      edgeResistance: 0.85,
      onDragEnd() {
        const alto = pannello.current?.offsetHeight ?? 400
        if (this.y > Math.min(140, alto * 0.3)) esci()
        else gsap.to(this.target, { y: 0, duration: 0.4, ease: 'ios-molla' })
      },
    })

    gsap.from(fondo.current, { opacity: 0, duration: 0.3, ease: 'power1.out' })
    gsap.from(pannello.current, { y: fuori(), duration: 0.55, ease: 'ios' })
    // Il focus va nel foglio (se un campo non l'ha già preso con autoFocus)
    if (!pannello.current?.contains(document.activeElement)) pannello.current?.focus({ preventScroll: true })

    const tasto = (e: KeyboardEvent) => e.key === 'Escape' && esci()
    document.addEventListener('keydown', tasto)
    return () => document.removeEventListener('keydown', tasto)
  })

  useEffect(() => {
    if (daChiudere) esciRif.current()
  }, [daChiudere])

  const esci = () => setDaChiudere(true)

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center lg:items-center lg:p-6">
      <div ref={fondo} className="absolute inset-0 bg-black/45" onClick={esci} aria-hidden />
      <div
        ref={pannello}
        role="dialog"
        aria-modal="true"
        aria-label={etichetta}
        tabIndex={-1}
        className="pb-safe relative max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-t-[2rem] bg-superficie lg:max-h-full lg:max-w-2xl lg:rounded-[2rem] shadow-[0_-10px_40px_-10px_var(--c-ombra)] outline-none"
      >
        <div
          ref={maniglia}
          className="sticky top-0 z-10 flex h-6 cursor-grab touch-none items-center justify-center bg-superficie active:cursor-grabbing lg:hidden"
          aria-hidden
        >
          <span className="h-1.5 w-10 rounded-full bg-testo-tenue/35" />
        </div>
        {/* col mouse: un pulsante vero, trascinare il foglio non è naturale */}
        <div className="sticky top-0 z-10 hidden justify-end bg-superficie px-3 pt-3 lg:flex">
          <button type="button" onClick={esci} className="flex min-h-10 items-center gap-1.5 rounded-full bg-testo/[0.08] px-4 text-[15px] font-semibold">
            <X className="size-5" /> Chiudi
          </button>
        </div>
        {typeof children === 'function' ? children(esci) : children}
      </div>
    </div>,
    document.body,
  )
}
