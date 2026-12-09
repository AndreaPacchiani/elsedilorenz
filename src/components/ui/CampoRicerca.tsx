import { Search, X } from 'lucide-react'
import { useRef } from 'react'
import { gsap, useGSAP } from '../../lib/animazioni'

type Props = {
  valore: string
  cambia: (v: string) => void
  segnaposto: string
  etichetta: string
}

/** Barra di ricerca di iOS: lente, sfondo grigio e "x" che compare scrivendo */
export function CampoRicerca({ valore, cambia, segnaposto, etichetta }: Props) {
  const rif = useRef<HTMLDivElement>(null)
  const pieno = valore !== ''

  // La "x" compare e sparisce con una piccola molla
  useGSAP(
    () => {
      gsap.to('[data-cancella]', {
        autoAlpha: pieno ? 1 : 0,
        scale: pieno ? 1 : 0.6,
        duration: pieno ? 0.35 : 0.2,
        ease: pieno ? 'ios-molla' : 'power1.in',
      })
    },
    { scope: rif, dependencies: [pieno] },
  )

  return (
    <div ref={rif} className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-[18px] -translate-y-1/2 text-testo-tenue" />
      <input
        type="search"
        inputMode="search"
        enterKeyHint="search"
        placeholder={segnaposto}
        aria-label={etichetta}
        value={valore}
        onChange={(e) => cambia(e.target.value)}
        className="h-11 w-full rounded-xl bg-testo/[0.08] pl-10 pr-11 text-testo outline-none transition placeholder:text-testo-tenue focus:bg-testo/[0.11] [&::-webkit-search-cancel-button]:hidden"
      />
      <button
        type="button"
        data-cancella
        onClick={() => cambia('')}
        aria-label="Cancella ricerca"
        tabIndex={pieno ? 0 : -1}
        className="invisible absolute right-1 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center opacity-0"
      >
        <span className="flex size-[18px] items-center justify-center rounded-full bg-testo-tenue/70 text-superficie">
          <X className="size-3" strokeWidth={3.5} />
        </span>
      </button>
    </div>
  )
}
