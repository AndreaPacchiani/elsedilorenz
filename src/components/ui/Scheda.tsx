import type { HTMLAttributes, ReactNode } from 'react'

type Props = HTMLAttributes<HTMLDivElement> & {
  titolo?: ReactNode
  /** Elemento a destra del titolo (es. un pulsante o un conteggio) */
  azione?: ReactNode
}

/** Riquadro (card) per raggruppare contenuti, come i gruppi delle Impostazioni di iOS */
export function Scheda({ titolo, azione, className = '', children, ...resto }: Props) {
  return (
    <section className={`rounded-2xl bg-superficie p-4 ${className}`} {...resto}>
      {(titolo || azione) && (
        <header className="mb-3 flex items-center justify-between gap-3">
          {titolo && <h2 className="text-[17px] font-semibold">{titolo}</h2>}
          {azione}
        </header>
      )}
      {children}
    </section>
  )
}
