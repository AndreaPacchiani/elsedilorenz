import { ChevronLeft } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import { gsap, ScrollTrigger, useGSAP } from '../../lib/animazioni'
import { useTorna } from '../../lib/torna'

type Props = {
  titolo: string
  sottotitolo?: ReactNode
  /** Mostra la freccia "indietro" */
  indietro?: boolean
  /** Pulsanti in alto a destra */
  azioni?: ReactNode
}

/**
 * Intestazione delle pagine come su iOS: titolo grande che scorre via con la
 * pagina; quando sparisce sotto la barra, la barra diventa di vetro e mostra
 * il titolo piccolo al centro (animazioni GSAP legate allo scorrimento).
 * Sugli schermi grandi i pulsanti hanno il nome accanto all'icona: è la loro
 * etichetta per i lettori di schermo (aria-label), che quindi va scritta bene.
 */
export function Intestazione({ titolo, sottotitolo, indietro = false, azioni }: Props) {
  const torna = useTorna()
  const barra = useRef<HTMLElement>(null)
  const grande = useRef<HTMLDivElement>(null)

  useGSAP(() => {
    const altezzaBarra = () => barra.current?.offsetHeight ?? 60
    const fondo = barra.current?.querySelector('[data-fondo]')
    const piccolo = barra.current?.querySelector('[data-piccolo]')

    // Il titolo grande sfuma mentre passa sotto la barra
    gsap.to(grande.current, {
      opacity: 0,
      y: -6,
      ease: 'none',
      scrollTrigger: {
        trigger: grande.current,
        start: () => `top top+=${altezzaBarra()}`,
        end: () => `bottom top+=${altezzaBarra()}`,
        scrub: true,
      },
    })

    // Quando è passato: barra di vetro e titolo piccolo
    ScrollTrigger.create({
      trigger: grande.current,
      start: () => `bottom-=8 top+=${altezzaBarra()}`,
      // oltre il fondo: con «max» in fondo alla pagina la barra tornava trasparente sopra al testo
      end: '+=1000000',
      onToggle: ({ isActive }) => {
        gsap.to(fondo ?? [], { autoAlpha: isActive ? 1 : 0, duration: 0.25, ease: 'power1.out', overwrite: true })
        gsap.to(piccolo ?? [], {
          autoAlpha: isActive ? 1 : 0,
          y: isActive ? 0 : 6,
          duration: 0.3,
          ease: isActive ? 'ios' : 'power1.in',
          overwrite: true,
        })
      },
    })
  })

  return (
    <>
      <header ref={barra} className="pt-safe sticky top-0 z-20">
        <div
          data-fondo
          className="invisible absolute inset-0 border-b border-bordo bg-sfondo/75 opacity-0 backdrop-blur-xl backdrop-saturate-150"
          aria-hidden
        />
        <div className="relative flex h-13 items-center gap-2 px-3">
          {indietro && (
            <button
              type="button"
              onClick={torna}
              className="vetro flex size-11 shrink-0 items-center justify-center rounded-full text-testo lg:w-auto lg:gap-1 lg:pr-5 lg:pl-3"
              aria-label="Indietro"
            >
              <ChevronLeft className="size-6 -translate-x-px" strokeWidth={2.4} />
              <span className="hidden text-[16px] font-semibold lg:inline">Indietro</span>
            </button>
          )}
          <p
            data-piccolo
            className="pointer-events-none invisible absolute inset-x-24 truncate text-center text-[17px] font-semibold opacity-0"
            aria-hidden
          >
            {titolo}
          </p>
          {azioni && (
            <div className="vetro ml-auto flex items-center rounded-full px-0.5 text-primario max-lg:[&_:is(a,button)]:size-11 lg:[&_:is(a,button)]:h-11 lg:[&_:is(a,button)]:w-auto lg:[&_:is(a,button)]:gap-2 lg:[&_:is(a,button)]:px-4 lg:[&_:is(a,button)]:text-[16px] lg:[&_:is(a,button)]:font-semibold lg:[&_:is(a,button)]:whitespace-nowrap lg:[&_:is(a,button)]:after:content-[attr(aria-label)] lg:[&_svg]:size-5">
              {azioni}
            </div>
          )}
        </div>
      </header>

      <div ref={grande} className="px-4 pb-2 pt-0.5">
        <h1 className="-mb-1 line-clamp-2 pb-1 text-[34px] font-bold leading-[1.15] tracking-[-0.025em]">{titolo}</h1>
        {sottotitolo && <p className="mt-0.5 truncate text-[15px] text-testo-tenue">{sottotitolo}</p>}
      </div>
    </>
  )
}
