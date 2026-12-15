import { Minus, Plus, RotateCcw } from 'lucide-react'
import { conMouse } from '../../lib/mouse'
import { toast } from 'sonner'
import { pezziPer, testoTorre, type Torre } from './allestimento'
import { Azione } from './Campi'
import { formatta, type Voce } from './modello'

/**
 * Com'è fatta una torre in americana, pezzo per pezzo: un disegno dal basso
 * (base, 3 m, 3 m…) con i pulsanti per aggiungere o togliere pezzi. Serve sia
 * per le torri di una struttura sia per una torre in piedi da sola.
 */
export function PezziTorre({
  torre,
  t,
  titolo,
  americana = null,
  minima = 0,
  modificabile,
  cambia,
}: {
  torre: Voce
  t: Torre
  titolo: string
  /** l'americana che regge: presta i pezzi se la torre non ne ha di suoi */
  americana?: Voce | null
  /** la torre deve arrivare almeno qui */
  minima?: number
  modificabile: boolean
  /** lunghezze dal basso; null = si ricompone da sola */
  cambia: (pezzi: number[] | null) => void
}) {
  const disponibili = [...new Set(pezziPer(t.prestati && americana ? americana : torre, 0).map((p) => p.lunghezza))].sort((a, b) => b - a)
  const lunghezze = t.pezzi.map((p) => p.lunghezza)
  const togli = (i: number) => {
    const dopo = lunghezze.filter((_, j) => j !== i)
    const alta = dopo.reduce((n, x) => n + x, 0)
    if (!dopo.length) return toast.error('Una torre ha almeno un pezzo')
    if (alta < minima - 0.005) return toast.error(`Così la torre è alta ${formatta(alta)} m e non arriva all’americana (${formatta(minima)} m): aggiungi prima un altro pezzo`)
    cambia(dopo)
  }
  return (
    <div className="mt-2 rounded-xl bg-superficie-2 p-3">
      <p className="flex items-baseline gap-2">
        <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{titolo}</span>
        <span className="shrink-0 text-[14px] font-semibold tabular-nums">{t.pezzi.length ? `alta ${formatta(t.alta)} m` : ''}</span>
      </p>
      <p className="text-nota text-testo-tenue tabular-nums">
        {t.pezzi.length ? testoTorre(t, torre) : 'Scegli i pezzi verticali nel tipo: qui compariranno uno per uno.'}
        {t.pezzi.length > 0 && !torre.base ? ' + base da scegliere' : ''}
      </p>
      {t.pezzi.length > 0 && (
        <ol className="mt-2 flex flex-wrap items-stretch gap-1" aria-label="Pezzi dal basso verso l’alto">
          <li className={`flex min-h-11 shrink-0 items-center rounded-lg px-2.5 text-[13px] font-semibold ${torre.base ? 'bg-testo/15' : 'border border-dashed border-fuori text-fuori'}`}>Base</li>
          {lunghezze.map((l, i) => (
            <li key={i} className="flex min-w-16 flex-1 basis-0" style={{ flexGrow: l }}>
              <button
                type="button"
                disabled={!modificabile}
                onClick={() => togli(i)}
                aria-label={`Togli il pezzo ${i + 1} da ${formatta(l)} m`}
                className="flex min-h-11 w-full items-center justify-center gap-1 rounded-lg px-1.5 text-[13px] font-semibold whitespace-nowrap text-white tabular-nums active:opacity-70"
                style={{ background: torre.colore }}
              >
                {formatta(l)} m{modificabile && <Minus className="size-3.5 opacity-80" />}
              </button>
            </li>
          ))}
        </ol>
      )}
      {modificabile && disponibili.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {disponibili.map((l) => (
            <Azione key={l} icona={<Plus className="size-4" />} onClick={() => cambia([...lunghezze, l])} disabled={lunghezze.length >= 40}>
              {formatta(l)} m
            </Azione>
          ))}
          {t.scelta && minima > 0 && (
            <Azione icona={<RotateCcw className="size-4" />} onClick={() => cambia(null)}>
              Componi da sola
            </Azione>
          )}
        </div>
      )}
      {modificabile && t.pezzi.length > 0 && <p className="mt-1.5 text-nota text-testo-tenue">{conMouse('Dal basso verso l’alto: tocca un pezzo per toglierlo.')}</p>}
    </div>
  )
}
