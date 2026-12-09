import { useId, type InputHTMLAttributes, type ReactNode } from 'react'

type Props = InputHTMLAttributes<HTMLInputElement> & {
  etichetta: string
  errore?: string
  aiuto?: string
  /** Elemento a destra dentro il campo (es. pulsante "mostra password") */
  destra?: ReactNode
}

/** Campo di testo con etichetta, messaggio di aiuto e di errore */
export function Campo({ etichetta, errore, aiuto, destra, className = '', id, ...resto }: Props) {
  const idGenerato = useId()
  const idCampo = id ?? idGenerato
  const idMessaggio = `${idCampo}-msg`

  return (
    <div className={className}>
      <label htmlFor={idCampo} className="mb-1.5 ml-1 block text-[13px] font-medium text-testo-tenue">
        {etichetta}
      </label>
      <div className="relative">
        <input
          id={idCampo}
          aria-invalid={errore ? true : undefined}
          aria-describedby={errore || aiuto ? idMessaggio : undefined}
          className={[
            'h-12 w-full rounded-xl border bg-superficie-2 px-4 text-testo',
            'placeholder:text-testo-tenue/70 outline-none transition',
            'focus:border-primario/70 focus:ring-4 focus:ring-primario/15',
            errore ? 'border-guasto' : 'border-transparent',
            destra ? 'pr-14' : '',
          ].join(' ')}
          {...resto}
        />
        {destra && <div className="absolute inset-y-0 right-1 flex items-center">{destra}</div>}
      </div>
      {(errore || aiuto) && (
        <p id={idMessaggio} className={`mt-1.5 ml-1 text-[13px] ${errore ? 'text-guasto' : 'text-testo-tenue'}`}>
          {errore ?? aiuto}
        </p>
      )}
    </div>
  )
}
