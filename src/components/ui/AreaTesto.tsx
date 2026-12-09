import { useId, type TextareaHTMLAttributes } from 'react'

type Props = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  etichetta: string
  aiuto?: string
}

/** Testo su più righe con etichetta, stesso aspetto di <Campo> */
export function AreaTesto({ etichetta, aiuto, className = '', id, rows = 3, ...resto }: Props) {
  const idGenerato = useId()
  const idCampo = id ?? idGenerato
  return (
    <div className={className}>
      <label htmlFor={idCampo} className="mb-1.5 ml-1 block text-[13px] font-medium text-testo-tenue">
        {etichetta}
      </label>
      <textarea
        id={idCampo}
        rows={rows}
        className="w-full rounded-xl border border-transparent bg-superficie-2 px-4 py-3 text-testo outline-none transition placeholder:text-testo-tenue/70 focus:border-primario/70 focus:ring-4 focus:ring-primario/15"
        {...resto}
      />
      {aiuto && <p className="mt-1.5 ml-1 text-[13px] text-testo-tenue">{aiuto}</p>}
    </div>
  )
}
