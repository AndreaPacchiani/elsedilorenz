import { useRef, type ReactNode } from 'react'
import { gsap, useGSAP } from '../../lib/animazioni'

type Props = {
  icona: ReactNode
  titolo: string
  testo?: ReactNode
  azione?: ReactNode
}

/** Messaggio centrato per liste vuote o sezioni non ancora disponibili */
export function StatoVuoto({ icona, titolo, testo, azione }: Props) {
  const rif = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      gsap
        .timeline()
        .from('[data-icona]', { scale: 0.6, opacity: 0, duration: 0.7, ease: 'ios-molla' })
        .from('[data-testo]', { y: 10, opacity: 0, duration: 0.45, stagger: 0.06 }, '-=0.45')
    },
    { scope: rif },
  )

  return (
    <div ref={rif} className="flex flex-col items-center px-6 py-16 text-center">
      <div data-icona className="mb-5 flex size-18 items-center justify-center rounded-[1.4rem] bg-testo/[0.07] text-testo-tenue [&>svg]:size-9 [&>svg]:stroke-[1.6]">
        {icona}
      </div>
      <h2 data-testo className="text-[22px] font-bold tracking-tight">
        {titolo}
      </h2>
      {testo && (
        <p data-testo className="mt-2 max-w-sm text-[15px] leading-snug text-testo-tenue">
          {testo}
        </p>
      )}
      {azione && (
        <div data-testo className="mt-6">
          {azione}
        </div>
      )}
    </div>
  )
}
