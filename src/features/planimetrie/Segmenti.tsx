import { useEffect, useLayoutEffect, useRef } from 'react'
import { gsap } from '../../lib/animazioni'

type Opzione<T extends string> = { valore: T; etichetta: string }

/**
 * Scelta tra due o tre cose che stanno insieme (Pianta | 3D, Ambiente |
 * Allestimento, Strutture | Legenda | Materiale): la pillola colorata
 * scivola sotto quella scelta con una molla, come le «Chips» dell'app.
 */
export function Segmenti<T extends string>({ opzioni, valore, cambia, etichetta, className = '' }: { opzioni: Opzione<T>[]; valore: T; cambia: (v: T) => void; etichetta: string; className?: string }) {
  const fila = useRef<HTMLDivElement>(null)
  const pillola = useRef<HTMLSpanElement>(null)
  const prima = useRef(true)

  useLayoutEffect(() => {
    const b = fila.current?.querySelector<HTMLElement>('[aria-checked="true"]')
    const p = pillola.current
    if (!p) return
    if (!b) {
      gsap.set(p, { autoAlpha: 0 })
      return
    }
    const dove = { x: b.offsetLeft, width: b.offsetWidth, autoAlpha: 1 }
    if (prima.current) gsap.set(p, dove)
    else gsap.to(p, { ...dove, duration: 0.5, ease: 'ios-molla' })
    prima.current = false
  }, [valore, opzioni.length])

  // comparsa da nascosta o finestra cambiata: si rimisura (vedi Chips)
  useEffect(() => {
    const f = fila.current
    if (!f) return
    const ro = new ResizeObserver(() => {
      const b = f.querySelector<HTMLElement>('[aria-checked="true"]')
      if (b && b.offsetWidth) gsap.set(pillola.current, { x: b.offsetLeft, width: b.offsetWidth, autoAlpha: 1, overwrite: true })
    })
    ro.observe(f)
    return () => ro.disconnect()
  }, [])

  return (
    <div ref={fila} role="radiogroup" aria-label={etichetta} className={`relative flex rounded-full bg-testo/[0.08] p-0.5 ${className}`}>
      <span ref={pillola} aria-hidden className="invisible absolute top-0.5 bottom-0.5 left-0 rounded-full bg-primario-pieno opacity-0 shadow-sm shadow-primario/30" />
      {opzioni.map((o) => {
        const scelta = o.valore === valore
        return (
          <button
            key={o.valore}
            type="button"
            role="radio"
            aria-checked={scelta}
            onClick={() => cambia(o.valore)}
            className={`relative flex-1 rounded-full px-3.5 py-1.5 text-[13px] font-semibold whitespace-nowrap lg:px-5 lg:py-2 lg:text-[16px] transition-colors duration-300 ${scelta ? 'text-su-primario' : 'text-testo/75 hover:text-testo'}`}
          >
            {o.etichetta}
          </button>
        )
      })}
    </div>
  )
}
