import { useEffect, useRef, type ReactNode } from 'react'
import { gsap, useGSAP } from '../../lib/animazioni'

type Opzione<T extends string> = { valore: T; etichetta: string; n?: number; icona?: ReactNode }

type Props<T extends string> = {
  opzioni: Opzione<T>[]
  valore: T
  cambia: (v: T) => void
  etichetta: string
}

/**
 * Scelta tra poche opzioni con "pillole" scorrevoli in orizzontale
 * (sugli schermi grandi vanno a capo: col mouse non si capiva che scorrono).
 * La pillola colorata scivola sotto l'opzione scelta con una molla (GSAP).
 */
export function Chips<T extends string>({ opzioni, valore, cambia, etichetta }: Props<T>) {
  const contenitore = useRef<HTMLDivElement>(null)
  const pillola = useRef<HTMLSpanElement>(null)
  const prima = useRef(true)

  useGSAP(
    () => {
      const scelta = contenitore.current?.querySelector<HTMLElement>('[aria-checked="true"]')
      if (!scelta || !pillola.current) {
        gsap.set(pillola.current, { autoAlpha: 0 })
        return
      }
      const dove = { x: scelta.offsetLeft, y: scelta.offsetTop, width: scelta.offsetWidth, autoAlpha: 1 }
      if (prima.current) gsap.set(pillola.current, dove)
      else gsap.to(pillola.current, { ...dove, duration: 0.5, ease: 'ios-molla' })
      prima.current = false
      // Tiene l'opzione scelta in vista se la fila scorre (solo in orizzontale)
      const c = contenitore.current!
      if (scelta.offsetLeft < c.scrollLeft || scelta.offsetLeft + scelta.offsetWidth > c.scrollLeft + c.clientWidth) {
        c.scrollTo({ left: scelta.offsetLeft - 16, behavior: 'smooth' })
      }
    },
    { scope: contenitore, dependencies: [valore, opzioni.length, opzioni.map((o) => o.etichetta + (o.n ?? '')).join('|')] },
  )

  // se la fila cambia misura (pannello appena comparso, finestra allargata) la pillola
  // va rimisurata: montata dentro un pannello ancora nascosto restava larga zero
  useEffect(() => {
    const c = contenitore.current
    if (!c) return
    const ro = new ResizeObserver(() => {
      const s = c.querySelector<HTMLElement>('[aria-checked="true"]')
      if (s && s.offsetWidth) gsap.set(pillola.current, { x: s.offsetLeft, y: s.offsetTop, width: s.offsetWidth, autoAlpha: 1, overwrite: true })
    })
    ro.observe(c)
    return () => ro.disconnect()
  }, [])

  return (
    <div
      ref={contenitore}
      className="relative -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:flex-wrap"
      role="radiogroup"
      aria-label={etichetta}
    >
      <span
        ref={pillola}
        aria-hidden
        className="invisible absolute left-0 top-0 h-9 rounded-full bg-primario-pieno opacity-0 shadow-sm shadow-primario/30"
      />
      {opzioni.map((o) => {
        const attiva = valore === o.valore
        return (
          <button
            key={o.valore || 'tutto'}
            type="button"
            role="radio"
            aria-checked={attiva}
            onClick={() => cambia(o.valore)}
            className={[
              'relative flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-[15px] font-semibold transition-colors duration-300',
              attiva ? 'text-su-primario' : 'bg-testo/[0.07] text-testo active:bg-testo/[0.12]',
            ].join(' ')}
          >
            {o.icona}
            {o.etichetta}
            {o.n !== undefined && <span className={attiva ? 'opacity-80' : 'text-testo-tenue'}>{o.n}</span>}
          </button>
        )
      })}
    </div>
  )
}
