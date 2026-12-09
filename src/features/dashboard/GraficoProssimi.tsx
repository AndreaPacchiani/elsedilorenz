import { useRef, useState } from 'react'
import { gsap, useGSAP } from '../../lib/animazioni'
import type { GiornoGrafico } from './dati'

/**
 * Lavori in corso nei prossimi giorni, una colonna per giorno: confermati
 * (e fuori) alla base, opzioni sopra. Stesso blu in due toni, verificati
 * con il validatore della skill dataviz in tutti e due i temi; le opzioni
 * hanno anche il tratteggio (come nel resto dell'app), così si distinguono
 * senza contare sul colore. Tocca una colonna per leggere il giorno; la
 * tabella sotto ha tutti i numeri.
 */

const fmtSettimana = new Intl.DateTimeFormat('it-IT', { weekday: 'narrow' })
const fmtLungo = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })

const TRATTEGGIO =
  'repeating-linear-gradient(135deg, var(--c-grafico-opzioni) 0 3px, color-mix(in srgb, var(--c-grafico-opzioni) 45%, transparent) 3px 6px)'

function nomeGiorno(g: GiornoGrafico, i: number): string {
  if (i === 0) return 'Oggi'
  if (i === 1) return 'Domani'
  const t = fmtLungo.format(g.giorno)
  return t.charAt(0).toUpperCase() + t.slice(1)
}

function lavori(n: number, parola: 'confermat' | 'opzion'): string {
  if (parola === 'opzion') return n === 1 ? '1 opzione' : `${n} opzioni`
  return n === 1 ? '1 confermato' : `${n} confermati`
}

export function GraficoProssimi({ giorni }: { giorni: GiornoGrafico[] }) {
  const [scelta, setScelta] = useState(0)
  const rif = useRef<HTMLDivElement>(null)
  const massimo = Math.max(0, ...giorni.map((g) => g.confermati + g.opzioni))
  // asse in numeri interi e pari: 0, metà, cima
  const cima = Math.max(2, Math.ceil(massimo / 2) * 2)
  const tacche = [cima, cima / 2, 0]
  const firma = giorni.map((g) => `${g.chiave}:${g.confermati}:${g.opzioni}`).join('|')
  const attivo = giorni[scelta] ?? giorni[0]

  useGSAP(
    () => {
      gsap.from('[data-colonna]', { scaleY: 0, transformOrigin: '50% 100%', duration: 0.8, stagger: 0.025, ease: 'ios', clearProps: 'transform' })
    },
    { scope: rif, dependencies: [firma] },
  )

  if (!attivo) return null
  const vuoto = massimo === 0

  return (
    <div ref={rif}>
      {/* Lettura del giorno scelto */}
      <p className="min-h-12 text-sm text-testo-tenue" aria-live="polite">
        <span className="block text-[17px] font-semibold text-testo">{nomeGiorno(attivo, scelta)}</span>
        {attivo.confermati + attivo.opzioni === 0
          ? 'Nessun lavoro in corso'
          : [attivo.confermati ? lavori(attivo.confermati, 'confermat') : null, attivo.opzioni ? lavori(attivo.opzioni, 'opzion') : null]
              .filter(Boolean)
              .join(' · ')}
      </p>

      {/* Legenda: sempre presente, due serie */}
      <div className="mt-2 mb-3 flex gap-4 text-[13px] text-testo-tenue" aria-hidden>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px] bg-grafico-confermati" /> Confermati e fuori
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px]" style={{ background: TRATTEGGIO }} /> Opzioni
        </span>
      </div>

      <div className="flex gap-2">
        {/* asse Y */}
        <div className="relative h-36 w-5 shrink-0 text-right text-[11px] text-testo-tenue tabular-nums" aria-hidden>
          {tacche.map((t, i) => (
            <span key={i} className="absolute right-0 -translate-y-1/2" style={{ top: `${(i / (tacche.length - 1)) * 100}%` }}>
              {t}
            </span>
          ))}
        </div>

        <div className="min-w-0 flex-1">
          <div className="relative h-36">
            {tacche.map((_, i) => (
              <div key={i} className="absolute inset-x-0 h-px bg-bordo" style={{ top: `${(i / (tacche.length - 1)) * 100}%` }} aria-hidden />
            ))}
            <div className="absolute inset-0 flex items-end" role="group" aria-label="Lavori in corso nei prossimi giorni: scegli un giorno">
              {giorni.map((g, i) => {
                const totale = g.confermati + g.opzioni
                return (
                  <button
                    key={g.chiave}
                    type="button"
                    data-senza-tocco
                    aria-label={`${nomeGiorno(g, i)}: ${lavori(g.confermati, 'confermat')}, ${lavori(g.opzioni, 'opzion')}`}
                    aria-pressed={scelta === i}
                    onClick={() => setScelta(i)}
                    onPointerEnter={(e) => e.pointerType === 'mouse' && setScelta(i)}
                    onFocus={() => setScelta(i)}
                    className={`group flex h-full flex-1 items-end justify-center rounded-md px-[3px] outline-none transition-colors duration-200 ${scelta === i ? 'bg-testo/[0.07]' : ''}`}
                  >
                    <span
                      data-colonna
                      className={[
                        'flex w-full max-w-5 flex-col-reverse gap-[2px]',
                        'group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-testo',
                      ].join(' ')}
                      style={{ height: `${(totale / cima) * 100}%` }}
                    >
                      {g.confermati > 0 && (
                        <span
                          className={`block w-full bg-grafico-confermati ${g.opzioni ? '' : 'rounded-t-[4px]'}`}
                          style={{ flexGrow: g.confermati }}
                        />
                      )}
                      {g.opzioni > 0 && <span className="block w-full rounded-t-[4px]" style={{ flexGrow: g.opzioni, background: TRATTEGGIO }} />}
                    </span>
                  </button>
                )
              })}
            </div>
            {vuoto && (
              <p className="absolute inset-0 flex items-center justify-center text-sm text-testo-tenue">Nessun lavoro in programma</p>
            )}
          </div>
          {/* asse X: iniziale del giorno e numero; oggi in evidenza */}
          <div className="mt-1.5 flex text-center text-[11px] leading-tight text-testo-tenue" aria-hidden>
            {giorni.map((g, i) => (
              <span key={g.chiave} className={`flex-1 ${i === scelta ? 'font-semibold text-testo' : ''}`}>
                <span className="block uppercase">{fmtSettimana.format(g.giorno)}</span>
                <span className={`tabular-nums ${i === 0 ? 'text-primario' : ''}`}>{g.giorno.getDate()}</span>
              </span>
            ))}
          </div>
        </div>
      </div>

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer font-semibold text-primario">Vedi la tabella</summary>
        <table className="mt-2 w-full">
          <thead>
            <tr className="text-left text-xs text-testo-tenue">
              <th className="py-1 font-medium">Giorno</th>
              <th className="py-1 text-right font-medium">Confermati</th>
              <th className="py-1 text-right font-medium">Opzioni</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-bordo">
            {giorni.map((g, i) => (
              <tr key={g.chiave}>
                <td className="py-1.5 text-testo-tenue">{nomeGiorno(g, i)}</td>
                <td className="py-1.5 text-right font-medium tabular-nums">{g.confermati}</td>
                <td className="py-1.5 text-right font-medium tabular-nums">{g.opzioni}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  )
}
