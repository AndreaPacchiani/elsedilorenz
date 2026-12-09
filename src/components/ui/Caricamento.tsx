import { useRef } from 'react'
import { gsap, useGSAP } from '../../lib/animazioni'

/** Rotellina di attesa di iOS (8 lineette). La dimensione segue il testo. */
export function Attivita({ className = '' }: { className?: string }) {
  return (
    <span className={`attivita-ios ${className}`} aria-hidden>
      {Array.from({ length: 8 }, (_, i) => (
        <i key={i} style={{ transform: `rotate(${i * 45}deg)`, animationDelay: `${(i - 8) * 0.1}s` }} />
      ))}
    </span>
  )
}

/** Schermata di attesa a tutto schermo (es. mentre si verifica il login) */
export function SchermataCaricamento({ testo = 'Caricamento…' }: { testo?: string }) {
  const rif = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      gsap
        .timeline()
        .from('img', { scale: 0.8, opacity: 0, duration: 0.7, ease: 'ios-molla' })
        .from('[data-resto]', { opacity: 0, y: 8, duration: 0.4, stagger: 0.08 }, '-=0.35')
    },
    { scope: rif },
  )

  return (
    <div ref={rif} className="flex min-h-dvh flex-col items-center justify-center gap-5 text-testo-tenue" role="status">
      <img src="/logo.svg" alt="" className="size-20 rounded-[1.4rem] shadow-xl shadow-primario/25" />
      <span data-resto className="flex">
        <Attivita className="text-2xl" />
      </span>
      <span data-resto className="text-[15px]">
        {testo}
      </span>
    </div>
  )
}
