import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { formatta, leggiNumero } from './modello'

// ---------------------------------------------------------------------
// Campi numerici (virgola o punto, si conferma uscendo dal campo o con Invio)
// ---------------------------------------------------------------------


export function CampoNumero({
  etichetta,
  valore,
  cambia,
  unita,
  min = -Infinity,
  max = Infinity,
  cifre = 2,
  disabilitato = false,
}: {
  etichetta: string
  valore: number
  cambia: (n: number) => void
  unita: string
  min?: number
  max?: number
  cifre?: number
  disabilitato?: boolean
}) {
  const [testo, setTesto] = useState<string | null>(null)
  function conferma() {
    if (testo === null) return
    const n = leggiNumero(testo)
    setTesto(null)
    if (n === null) return
    if (n < min || n > max) {
      toast.error(`${etichetta}: valore tra ${formatta(min)} e ${formatta(max)} ${unita}`)
      return
    }
    if (Math.abs(n - valore) > 1e-9) cambia(n)
  }
  return (
    <label className="block min-w-0">
      <span className="mb-1 ml-1 block text-[12px] font-medium text-testo-tenue">{etichetta}</span>
      <span className="flex h-11 items-center rounded-xl bg-superficie-2 pr-3 focus-within:ring-4 focus-within:ring-primario/15">
        <input
          inputMode="decimal"
          disabled={disabilitato}
          value={testo ?? formatta(valore, cifre)}
          onFocus={(e) => {
            setTesto(formatta(valore, cifre))
            e.target.select()
          }}
          onChange={(e) => setTesto(e.target.value)}
          onBlur={conferma}
          onKeyDown={(e) => {
            if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
            if (e.key === 'Escape') {
              setTesto(null)
              ;(e.target as HTMLInputElement).blur()
            }
          }}
          className="h-full w-full min-w-0 bg-transparent px-3 text-[16px] tabular-nums outline-none"
        />
        <span className="text-sm text-testo-tenue">{unita}</span>
      </span>
    </label>
  )
}

export function CampoTesto({ etichetta, valore, cambia, segnaposto, max = 80 }: { etichetta: string; valore: string; cambia: (t: string) => void; segnaposto?: string; max?: number }) {
  const [testo, setTesto] = useState<string | null>(null)
  return (
    <label className="block min-w-0">
      <span className="mb-1 ml-1 block text-[12px] font-medium text-testo-tenue">{etichetta}</span>
      <input
        value={testo ?? valore}
        maxLength={max}
        placeholder={segnaposto}
        onFocus={() => setTesto(valore)}
        onChange={(e) => setTesto(e.target.value)}
        onBlur={() => {
          if (testo !== null && testo.trim() !== valore) cambia(testo.trim())
          setTesto(null)
        }}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        className="h-11 w-full rounded-xl bg-superficie-2 px-3 text-[16px] outline-none placeholder:text-testo-tenue/70 focus:ring-4 focus:ring-primario/15"
      />
    </label>
  )
}

export function Azione({ icona, children, onClick, pericolo = false, disabled = false }: { icona: ReactNode; children: ReactNode; onClick: () => void; pericolo?: boolean; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-semibold disabled:opacity-40 ${pericolo ? 'bg-guasto/12 text-guasto active:bg-guasto/22' : 'bg-testo/[0.08] text-primario active:bg-testo/[0.14]'}`}
    >
      {icona}
      {children}
    </button>
  )
}
