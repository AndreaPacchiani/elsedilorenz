import { ChevronsUpDown } from 'lucide-react'
import { useId, type SelectHTMLAttributes } from 'react'

type Props = SelectHTMLAttributes<HTMLSelectElement> & {
  etichetta: string
  aiuto?: string
}

/** Menu a tendina con etichetta, stesso aspetto di <Campo> */
export function Selezione({ etichetta, aiuto, className = '', id, children, ...resto }: Props) {
  const idGenerato = useId()
  const idCampo = id ?? idGenerato

  return (
    <div className={className}>
      <label htmlFor={idCampo} className="mb-1.5 ml-1 block text-[13px] font-medium text-testo-tenue">
        {etichetta}
      </label>
      <div className="relative">
        <select
          id={idCampo}
          className={[
            'h-12 w-full appearance-none rounded-xl border border-transparent bg-superficie-2 pl-4 pr-11 text-testo',
            'outline-none transition focus:border-primario/70 focus:ring-4 focus:ring-primario/15',
          ].join(' ')}
          {...resto}
        >
          {children}
        </select>
        <ChevronsUpDown className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-testo-tenue" />
      </div>
      {aiuto && <p className="mt-1.5 ml-1 text-[13px] text-testo-tenue">{aiuto}</p>}
    </div>
  )
}
