import type { ReactNode } from 'react'

type Props = {
  icona: ReactNode
  titolo: string
  testo?: ReactNode
  azione?: ReactNode
}

/** Messaggio centrato per liste vuote o sezioni non ancora disponibili */
export function StatoVuoto({ icona, titolo, testo, azione }: Props) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <div className="mb-4 flex size-16 items-center justify-center rounded-2xl bg-superficie-2 text-testo-tenue [&>svg]:size-8">
        {icona}
      </div>
      <h2 className="text-lg font-semibold">{titolo}</h2>
      {testo && <p className="mt-2 max-w-sm text-testo-tenue">{testo}</p>}
      {azione && <div className="mt-6">{azione}</div>}
    </div>
  )
}
