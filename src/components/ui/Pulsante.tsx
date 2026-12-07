import { LoaderCircle } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variante = 'primario' | 'secondario' | 'pericolo' | 'fantasma'

const CLASSI_VARIANTE: Record<Variante, string> = {
  primario: 'bg-primario text-su-primario active:bg-primario-forte',
  secondario: 'bg-superficie-2 text-testo border border-bordo active:brightness-110',
  pericolo: 'bg-guasto/15 text-guasto border border-guasto/40 active:bg-guasto/25',
  fantasma: 'bg-transparent text-testo active:bg-superficie-2',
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

/** Pulsante con area di tocco ampia (almeno 48px), usabile anche con i guanti */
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
      className={[
        'inline-flex items-center justify-center gap-2 rounded-2xl px-5 font-semibold',
        'transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario',
        grande ? 'min-h-14 text-lg' : 'min-h-12 text-base',
        pieno ? 'w-full' : '',
        CLASSI_VARIANTE[variante],
        className,
      ].join(' ')}
      {...resto}
    >
      {caricamento ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : icona}
      {children}
    </button>
  )
}
