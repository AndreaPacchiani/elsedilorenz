import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Attivita } from './Caricamento'

type Variante = 'primario' | 'secondario' | 'pericolo' | 'fantasma'

// Stili dei pulsanti di iOS: pieno, grigio con testo colorato, rosso tenue, solo testo
const CLASSI_VARIANTE: Record<Variante, string> = {
  primario: 'bg-primario-pieno text-su-primario shadow-sm shadow-primario/25 active:bg-primario-forte',
  secondario: 'bg-testo/[0.08] text-primario active:bg-testo/[0.14]',
  pericolo: 'bg-guasto/12 text-guasto active:bg-guasto/22',
  fantasma: 'bg-transparent text-primario active:bg-testo/[0.06]',
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: Variante
  /** Più alto: per le azioni principali da fare "di fretta" */
  grande?: boolean
  /** Mostra la rotellina e blocca il pulsante */
  caricamento?: boolean
  icona?: ReactNode
  /** Occupa tutta la larghezza */
  pieno?: boolean
}

/**
 * Pulsante a capsula, come su iOS, con area di tocco ampia (almeno 48px,
 * usabile anche con i guanti). Al tocco si rimpicciolisce con una molla
 * (animazione GSAP comune a tutta l'app, vedi lib/animazioni.ts).
 */
export function Pulsante({
  variante = 'primario',
  grande = false,
  caricamento = false,
  icona,
  pieno = false,
  className = '',
  disabled,
  children,
  type = 'button',
  ...resto
}: Props) {
  return (
    <button
      type={type}
      disabled={disabled || caricamento}
      data-tocco
      className={[
        'inline-flex items-center justify-center gap-2 rounded-full px-5 font-semibold tracking-[-0.01em]',
        'disabled:pointer-events-none disabled:opacity-40',
        grande ? 'min-h-14 text-[17px]' : 'min-h-12 text-[16px]',
        pieno ? 'w-full' : '',
        CLASSI_VARIANTE[variante],
        className,
      ].join(' ')}
      {...resto}
    >
      {caricamento ? <Attivita className="text-xl" /> : icona}
      {children}
    </button>
  )
}
