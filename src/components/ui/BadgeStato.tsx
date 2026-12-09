import { CLASSI_BADGE, type ColoreStato } from '../../lib/stati'

type Props = {
  colore: ColoreStato
  etichetta: string
  /** Bordo tratteggiato: usato per le prenotazioni provvisorie (opzioni) */
  tratteggiato?: boolean
}

/** Etichetta colorata di stato (Disponibile, Fuori, Guasto…) */
export function BadgeStato({ colore, etichetta, tratteggiato = false }: Props) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-semibold leading-5',
        tratteggiato ? 'bg-transparent outline-1 -outline-offset-1 outline-dashed outline-current' : '',
        CLASSI_BADGE[colore],
      ].join(' ')}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {etichetta}
    </span>
  )
}
