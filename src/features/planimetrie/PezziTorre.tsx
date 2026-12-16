import { Plus, Replace, RotateCcw, Trash2, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { conMouse } from '../../lib/mouse'
import { toast } from 'sonner'
import { pezziPer, testoTorre, type Torre } from './allestimento'
import { Azione } from './Campi'
import { formatta, type Voce } from './modello'

/**
 * Com'è fatta una torre in americana, pezzo per pezzo: un disegno dal basso
 * (base, 3 m, 3 m…). Si sceglie un pezzo per cambiarlo con uno più corto o più
 * lungo (3 + 3 → 3 + 2) o toglierlo; sotto, i pezzi da aggiungere. Serve sia
 * per le torri di una struttura sia per una torre in piedi da sola.
 */
export function PezziTorre({
  torre,
  t,
  titolo,
  americana = null,
  quota,
  modificabile,
  cambia,
}: {
  torre: Voce
  t: Torre
  titolo: string
  /** l'americana che regge: presta i pezzi se la torre non ne ha di suoi */
  americana?: Voce | null
  /** altezza della struttura che ci poggia sopra, con il cubo (manca = torre in piedi da sola) */
  quota?: number
  modificabile: boolean
  /** lunghezze dal basso; null = si ricompone da sola */
  cambia: (pezzi: number[] | null) => void
}) {
  const disponibili = [...new Set(pezziPer(t.prestati && americana ? americana : torre, 0).map((p) => p.lunghezza))].sort((a, b) => b - a)
  const lunghezze = t.pezzi.map((p) => p.lunghezza)
  const [scelto, setScelto] = useState<number | null>(null)
  const i = modificabile && scelto !== null && scelto < lunghezze.length ? scelto : null
  const prova = (dopo: number[]) => {
    if (!dopo.length) return toast.error('Una torre ha almeno un pezzo')
    setScelto(null)
    cambia(dopo)
  }
  const regge = quota !== undefined
  /** con questi pezzi l'altezza scritta non si può fare */
  const diversa = regge && t.pezzi.length > 0 && Math.abs(t.alta - quota) > 0.01
  return (
    <div className="mt-2 rounded-xl bg-superficie-2 p-3">
      <p className="flex items-baseline gap-2">
        <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{titolo}</span>
        <span className="shrink-0 text-[14px] font-semibold tabular-nums">{t.pezzi.length ? `alta ${formatta(t.alta)} m` : ''}</span>
      </p>
      <p className="text-nota text-testo-tenue tabular-nums">
        {t.pezzi.length ? testoTorre(t, torre) : 'Scegli i pezzi verticali nel tipo: qui compariranno uno per uno.'}
        {t.pezzi.length > 0 && !torre.base ? ' + base da scegliere' : ''}
        {t.pezzi.length > 0 && regge ? ' + cubo in cima' : ''}
      </p>
      {t.pezzi.length > 0 && (
        <ol className="mt-2 flex flex-wrap items-stretch gap-1" aria-label="Pezzi dal basso verso l’alto">
          <li className={`flex min-h-11 shrink-0 items-center rounded-lg px-2.5 text-[13px] font-semibold ${torre.base ? 'bg-testo/15' : 'border border-dashed border-fuori text-fuori'}`}>Base</li>
          {lunghezze.map((l, k) => (
            <li key={k} className="flex min-w-16 flex-1 basis-0" style={{ flexGrow: l }}>
              <button
                type="button"
                disabled={!modificabile}
                onClick={() => setScelto(i === k ? null : k)}
                aria-pressed={i === k}
                aria-label={`Cambia il pezzo ${k + 1} da ${formatta(l)} m`}
                className={`flex min-h-11 w-full items-center justify-center gap-1 rounded-lg px-1.5 text-[13px] font-semibold whitespace-nowrap text-white tabular-nums active:opacity-70 ${i === k ? 'ring-3 ring-primario ring-offset-2 ring-offset-superficie-2' : ''}`}
                style={{ background: torre.colore }}
              >
                {formatta(l)} m{modificabile && <Replace className="size-3.5 opacity-80" />}
              </button>
            </li>
          ))}
          {regge && <li className="flex min-h-11 shrink-0 items-center rounded-lg bg-testo/15 px-2.5 text-[13px] font-semibold">Cubo</li>}
        </ol>
      )}
      {i !== null && (
        <div className="mt-2 rounded-lg bg-primario/10 p-2">
          <p className="mb-1.5 text-[14px] font-semibold">Al posto di questo pezzo da {formatta(lunghezze[i])} m:</p>
          <div className="flex flex-wrap gap-1.5">
            {disponibili
              .filter((l) => Math.abs(l - lunghezze[i]) > 0.005)
              .map((l) => (
                <Azione key={l} icona={<Replace className="size-4" />} onClick={() => prova(lunghezze.map((x, k) => (k === i ? l : x)))}>
                  Metti {formatta(l)} m
                </Azione>
              ))}
            <Azione icona={<Trash2 className="size-4" />} pericolo onClick={() => prova(lunghezze.filter((_, k) => k !== i))}>
              Togli
            </Azione>
          </div>
        </div>
      )}
      {diversa && (
        <div className="mt-2 text-nota text-fuori">
          <p className="flex items-start gap-1.5">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" />
            <span>
              Con i pezzi che hai la torre viene alta {formatta(t.alta)} m, non {formatta(quota)} m.
            </span>
          </p>
          {modificabile && (
            <div className="mt-1.5 flex">
              <Azione icona={<Replace className="size-4" />} onClick={() => cambia(lunghezze)}>
                Metti l’americana a {formatta(t.alta)} m
              </Azione>
            </div>
          )}
        </div>
      )}
      {modificabile && disponibili.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {disponibili.map((l) => (
            <Azione key={l} icona={<Plus className="size-4" />} onClick={() => cambia([...lunghezze, l])} disabled={lunghezze.length >= 40 || (regge && t.alta + l > 60)}>
              Aggiungi {formatta(l)} m
            </Azione>
          ))}
          {t.scelta && regge && (
            <Azione icona={<RotateCcw className="size-4" />} onClick={() => {
                setScelto(null)
                cambia(null)
              }}>
              Componi da sola
            </Azione>
          )}
        </div>
      )}
      {modificabile && t.pezzi.length > 0 && (
        <p className="mt-1.5 text-nota text-testo-tenue">
          {conMouse('Dal basso verso l’alto: tocca un pezzo per cambiarlo o toglierlo.')}
          {regge && ' L’americana sale o scende con la torre: ci poggia sopra, con il cubo.'}
        </p>
      )}
    </div>
  )
}
