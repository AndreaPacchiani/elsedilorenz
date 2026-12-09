import { ChevronRight } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { gsap, useGSAP } from '../../lib/animazioni'

/**
 * Grafici delle statistiche, in HTML semplice (niente librerie).
 * Una sola serie per grafico, nel colore primario dell'app; griglia e assi
 * sottili e tenui; ogni valore si legge anche senza toccare (tabella).
 * Le barre crescono dal basso (o da sinistra) quando cambiano i dati (GSAP).
 */

/** Massimo "tondo" per l'asse: 1, 2, 2,5 o 5 × 10^n */
function massimoTondo(n: number): number {
  if (n <= 0) return 1
  const p = 10 ** Math.floor(Math.log10(n))
  for (const m of [1, 2, 2.5, 5, 10]) if (n <= m * p) return m * p
  return 10 * p
}

const compatto = new Intl.NumberFormat('it-IT', { notation: 'compact', maximumFractionDigits: 1 })

export type Colonna = { chiave: string; breve: string; lunga: string; valore: number }

type PropsColonne = {
  dati: Colonna[]
  formatta: (n: number) => string
  /** "fatturato", "lavori"… per il testo accessibile */
  misura: string
}

/** Colonne nel tempo (una per mese), con lettura del valore al tocco */
export function GraficoColonne({ dati, formatta, misura }: PropsColonne) {
  const [scelta, setScelta] = useState<number | null>(null)
  const max = massimoTondo(Math.max(0, ...dati.map((d) => d.valore)))
  const iMax = dati.reduce((im, d, i) => (d.valore > (dati[im]?.valore ?? -1) ? i : im), 0)
  const passoEtichette = Math.ceil(dati.length / 12)
  const attiva = scelta !== null ? dati[scelta] : dati[iMax]
  const tacche = [max, max / 2, 0]
  const rif = useRef<HTMLDivElement>(null)
  const firma = dati.map((d) => d.chiave + ':' + d.valore).join('|')

  useGSAP(
    () => {
      gsap.from('[data-barra]', { scaleY: 0, transformOrigin: '50% 100%', duration: 0.8, stagger: 0.02, ease: 'ios', clearProps: 'transform' })
    },
    { scope: rif, dependencies: [firma] },
  )

  return (
    <div ref={rif}>
      {/* Lettura: il valore è in evidenza, il mese segue */}
      <p className="mb-3 min-h-12 text-sm text-testo-tenue" aria-live="polite">
        {attiva ? (
          <>
            <span className="block text-xl font-semibold text-testo">{formatta(attiva.valore)}</span>
            {scelta === null ? `Il mese migliore: ${attiva.lunga}` : attiva.lunga}
          </>
        ) : (
          'Nessun dato'
        )}
      </p>

      <div className="flex gap-2">
        {/* asse Y */}
        <div className="relative h-44 w-10 shrink-0 text-right text-[11px] text-testo-tenue tabular-nums" aria-hidden>
          {tacche.map((t, i) => (
            <span key={i} className="absolute right-0 -translate-y-1/2" style={{ top: `${(i / (tacche.length - 1)) * 100}%` }}>
              {compatto.format(t)}
            </span>
          ))}
        </div>

        <div className="min-w-0 flex-1">
          <div className="relative h-44" onPointerLeave={() => setScelta(null)}>
            {/* griglia */}
            {tacche.map((_, i) => (
              <div key={i} className="absolute inset-x-0 h-px bg-bordo" style={{ top: `${(i / (tacche.length - 1)) * 100}%` }} aria-hidden />
            ))}
            <div className="absolute inset-0 flex items-end" role="group" aria-label={`${misura} per mese: scegli un mese`}>
              {dati.map((d, i) => (
                <button
                  key={d.chiave}
                  type="button"
                  aria-label={`${d.lunga}: ${formatta(d.valore)}`}
                  aria-pressed={scelta === i}
                  onPointerEnter={() => setScelta(i)}
                  onFocus={() => setScelta(i)}
                  onBlur={() => setScelta(null)}
                  onClick={() => setScelta(i)}
                  className="group flex h-full flex-1 items-end justify-center px-px outline-none"
                >
                  <span
                    data-barra
                    className={[
                      'block w-full max-w-6 rounded-t-[4px] bg-primario transition-[opacity,filter]',
                      scelta !== null && scelta !== i ? 'opacity-45' : '',
                      scelta === i ? 'brightness-110' : '',
                      'group-focus-visible:ring-2 group-focus-visible:ring-testo',
                    ].join(' ')}
                    style={{ height: `${(d.valore / max) * 100}%`, minHeight: d.valore > 0 ? 2 : 0 }}
                  />
                </button>
              ))}
            </div>
          </div>
          {/* asse X */}
          <div className="mt-1.5 flex text-[11px] text-testo-tenue" aria-hidden>
            {dati.map((d, i) => (
              <span key={d.chiave} className="flex-1 text-center">
                {i % passoEtichette === 0 ? d.breve : ''}
              </span>
            ))}
          </div>
        </div>
      </div>

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer font-semibold text-primario">Vedi la tabella</summary>
        <table className="mt-2 w-full">
          <tbody className="divide-y divide-bordo">
            {dati.map((d) => (
              <tr key={d.chiave}>
                <td className="py-1.5 text-testo-tenue">{d.lunga}</td>
                <td className="py-1.5 text-right font-medium tabular-nums">{formatta(d.valore)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  )
}

export type VoceBarra = {
  id: string
  nome: string
  /** riga piccola sotto il nome (es. codice, numero di lavori) */
  sotto?: ReactNode
  valore: number
  etichetta: string
  a?: string
}

/** Classifica a barre orizzontali: nome, barra e numero per riga */
export function BarreClassifica({ voci, vuoto = 'Nessun dato nel periodo' }: { voci: VoceBarra[]; vuoto?: string }) {
  if (!voci.length) return <p className="text-testo-tenue">{vuoto}</p>
  const max = Math.max(...voci.map((v) => v.valore)) || 1
  return <Classifica voci={voci} max={max} />
}

function Classifica({ voci, max }: { voci: VoceBarra[]; max: number }) {
  const rif = useRef<HTMLOListElement>(null)
  const firma = voci.map((v) => v.id + ':' + v.valore).join('|')

  useGSAP(
    () => {
      gsap.from('[data-barra]', { scaleX: 0, transformOrigin: '0% 50%', duration: 0.8, stagger: 0.04, ease: 'ios', clearProps: 'transform' })
    },
    { scope: rif, dependencies: [firma] },
  )

  return (
    <ol ref={rif} className="-mx-4 lista-ios border-y border-bordo">
      {voci.map((v, i) => {
        const contenuto = (
          <>
            <span className="w-6 shrink-0 pt-0.5 text-right text-sm text-testo-tenue tabular-nums">{i + 1}</span>
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-3">
                <span className="truncate font-medium">{v.nome}</span>
                <span className="shrink-0 font-semibold tabular-nums">{v.etichetta}</span>
              </span>
              {v.sotto && <span className="block truncate text-xs text-testo-tenue">{v.sotto}</span>}
              <span className="mt-1.5 block h-2.5" aria-hidden>
                <span data-barra className="block h-full rounded-r-[4px] bg-primario" style={{ width: `${Math.max(0.5, (v.valore / max) * 100)}%` }} />
              </span>
            </span>
            {v.a && <ChevronRight className="mt-0.5 size-4 shrink-0 text-testo-tenue" />}
          </>
        )
        const classi = 'flex items-start gap-3 px-4 py-2.5'
        return (
          <li key={v.id}>
            {v.a ? (
              <Link to={v.a} className={`${classi} active:bg-superficie-2`}>
                {contenuto}
              </Link>
            ) : (
              <div className={classi}>{contenuto}</div>
            )}
          </li>
        )
      })}
    </ol>
  )
}

/** Riquadro con un numero (KPI) */
export function Numero({ etichetta, valore, nota }: { etichetta: string; valore: string; nota?: string }) {
  return (
    <div className="rounded-2xl bg-superficie p-3.5">
      <p className="text-sm text-testo-tenue">{etichetta}</p>
      <p className="mt-0.5 text-2xl font-semibold tracking-tight">{valore}</p>
      {nota && <p className="mt-0.5 text-xs text-testo-tenue">{nota}</p>}
    </div>
  )
}
