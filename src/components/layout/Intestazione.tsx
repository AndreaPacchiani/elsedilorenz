import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'

type Props = {
  titolo: string
  sottotitolo?: ReactNode
  /** Mostra la freccia "indietro" */
  indietro?: boolean
  /** Pulsanti in alto a destra */
  azioni?: ReactNode
}

/** Intestazione delle pagine in stile iOS: titolo grande, resta in alto scorrendo */
export function Intestazione({ titolo, sottotitolo, indietro = false, azioni }: Props) {
  const naviga = useNavigate()

  return (
    <header className="pt-safe sticky top-0 z-20 border-b border-bordo/60 bg-sfondo/85 backdrop-blur-lg">
      <div className="flex min-h-16 items-center gap-2 px-4 py-2">
        {indietro && (
          <button
            type="button"
            onClick={() => naviga(-1)}
            className="-ml-2 flex size-12 items-center justify-center rounded-full text-primario active:bg-superficie-2"
            aria-label="Indietro"
          >
            <ChevronLeft className="size-7" />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-bold tracking-tight">{titolo}</h1>
          {sottotitolo && <p className="truncate text-sm text-testo-tenue">{sottotitolo}</p>}
        </div>
        {azioni && <div className="flex items-center gap-1">{azioni}</div>}
      </div>
    </header>
  )
}
