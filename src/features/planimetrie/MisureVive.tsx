import { useState } from 'react'
import { toast } from 'sonner'
import { conMouse } from '../../lib/mouse'
import { ridimensiona } from './aggancio'
import { arredo, testoPezzi } from './arredi'
import { APERTURE, formatta, leggiNumero, metri, ruota, type Elemento, type Oggetto, type Poligonale, type Punto } from './modello'
import { centroForma, eChiusa, lato, quantiLati, scriviLato, versoDentro, type Cambiata } from './stanze'

/**
 * Le misure dell'elemento scelto, sopra al disegno: si vedono cambiare mentre
 * si trascina e si toccano per scrivere quella giusta.
 */

type Misura = { chiave: string; nome: string; valore: number; testo: string; p: Punto; cambia: (n: number) => void }

/** La parte del disegno che si vede (px) */
type Vista = { l: number; h: number }
/** Posti già presi (px): pastiglie e maniglia al centro */
type Occupato = Punto & { mezza: number }

/**
 * Pastiglia a fianco di p (px), dalla parte di n: più lontana se è di lato,
 * perché il testo è largo. Se lì esce dallo schermo, finisce sotto «Ambiente / Allestimento» o ne copre un'altra
 * va dall'altra parte; se non c'è posto non si mette (c'è nel pannello).
 */
const fianco = (p: Punto, n: Punto, testo: string, base: number, vista: Vista, occupati: Occupato[]): Punto | null => {
  const mezza = testo.length * 4.2 + 12
  const d = base + Math.abs(n.x) * mezza + Math.abs(n.y) * 15
  for (const verso of [1, -1]) {
    const q = { x: p.x + n.x * d * verso, y: p.y + n.y * d * verso }
    const fuori = q.x < mezza || q.x > vista.l - mezza || q.y < 16 || q.y > vista.h - 16 || (q.y < 112 && Math.abs(q.x - vista.l / 2) < 130 + mezza)
    if (fuori || occupati.some((o) => Math.abs(o.x - q.x) < o.mezza + mezza && Math.abs(o.y - q.y) < 30)) continue
    occupati.push({ ...q, mezza })
    return q
  }
  return null
}

function misureForma(e: Poligonale, S: (p: Punto) => Punto, k: number, verificata: boolean, vista: Vista, cambia: (r: Cambiata) => void): Misura[] {
  const n = quantiLati(e)
  // una stanza tonda ha troppi lati per scriverli
  if (n > 16) return []
  // sempre dalla parte di fuori
  const fuori = eChiusa(e) ? -versoDentro(e) : -1
  const occupati: Occupato[] = eChiusa(e) ? [{ ...S(centroForma(e)), mezza: 14 }] : []
  return Array.from({ length: n }, (_, i) => lato(e, i)).flatMap((l, i) => {
    if (l.l * k < 34) return []
    const testo = metri(l.l, verificata)
    const p = fianco(S({ x: (l.a.x + l.b.x) / 2, y: (l.a.y + l.b.y) / 2 }), { x: l.n.x * fuori, y: l.n.y * fuori }, testo, 24, vista, occupati)
    return !p ? [] : [{ chiave: `l${i}`, nome: `Lunghezza del lato ${i + 1}`, valore: l.l, testo, p, cambia: (v: number) => cambia(scriviLato(e, i, v)) }]
  })
}

function misureOggetto(o: Oggetto, S: (p: Punto) => Punto, k: number, verificata: boolean, vista: Vista, cambia: (e: Elemento) => void): Misura[] {
  const a = arredo(o)
  if (a?.uso === 'fisso') return []
  const occupati: Occupato[] = []
  const misura = (chiave: string, nome: string, dx: number, dy: number, valore: number, testo: string, nuovo: (n: number) => Oggetto): Misura[] => {
    const n = ruota({ x: dx, y: dy }, { x: 0, y: 0 }, o.rotazione)
    const bordo = S(ruota({ x: o.x + (dx * o.larghezza) / 2, y: o.y + (dy * o.profondita) / 2 }, o, o.rotazione))
    // su un oggetto piccolo la maniglia sta un po' fuori: la pastiglia ancora di più
    const base = Math.max(16, 32 - ((dx ? o.larghezza : o.profondita) * k) / 8)
    const p = fianco(bordo, n, testo, base, vista, occupati)
    return p ? [{ chiave, nome, valore, testo, p, cambia: (v) => cambia(nuovo(v)) }] : []
  }
  const larga = metri(o.larghezza, verificata)
  const l = misura('l', 'Larghezza', 0, 1, o.larghezza, a?.uso === 'riga' ? `${larga} · ${testoPezzi(o)}` : larga, (v) => ridimensiona(o, v, o.profondita, 0, 0))
  // il vano è profondo come il muro, una fila quanto una transenna
  if (APERTURE.has(o.tipo) || a?.uso === 'riga') return l
  return [...l, ...misura('p', 'Profondità', 1, 0, o.profondita, metri(o.profondita, verificata), (v) => ridimensiona(o, o.larghezza, v, 0, 0))]
}

export function MisureVive({ el, S, k, vista, verificata, cambia, cambiaForma }: { vista: Vista; el: Poligonale | Oggetto; S: (p: Punto) => Punto; k: number; verificata: boolean; cambia: (e: Elemento) => void; cambiaForma: (r: Cambiata) => void }) {
  const [scritta, setScritta] = useState<{ chiave: string; testo: string } | null>(null)
  const misure = 'punti' in el ? misureForma(el, S, k, verificata, vista, cambiaForma) : misureOggetto(el, S, k, verificata, vista, cambia)
  const conferma = (x: Misura) => {
    if (!scritta) return
    const n = leggiNumero(scritta.testo)
    setScritta(null)
    if (n === null || scritta.testo === formatta(x.valore, 2)) return
    if (n < 0.05 || n > 2000) toast.error('Scrivi una misura in metri, tra 0,05 e 2000')
    else x.cambia(n)
  }
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {misure.map((x) => {
        const stile = { left: x.p.x, top: x.p.y, transform: 'translate(-50%, -50%)' }
        if (scritta?.chiave === x.chiave) {
          return (
            <form
              key={x.chiave}
              style={stile}
              className="pointer-events-auto absolute z-10 flex h-11 items-center rounded-full bg-white pr-3 text-[#151922] shadow-lg ring-4 ring-[#2563eb]"
              onSubmit={(e) => {
                e.preventDefault()
                conferma(x)
              }}
            >
              <input
                autoFocus
                inputMode="decimal"
                enterKeyHint="done"
                aria-label={`${x.nome} in metri`}
                value={scritta.testo}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setScritta({ chiave: x.chiave, testo: e.target.value })}
                onBlur={() => conferma(x)}
                onKeyDown={(e) => e.key === 'Escape' && setScritta(null)}
                className="h-full w-20 bg-transparent pl-4 text-[17px] font-bold tabular-nums outline-none"
              />
              <span className="text-[15px]">m</span>
            </form>
          )
        }
        return (
          <button
            key={x.chiave}
            type="button"
            style={stile}
            aria-label={`${x.nome}: ${x.testo}. Cambia`}
            title={conMouse('Tocca per scrivere la misura')}
            onClick={() => setScritta({ chiave: x.chiave, testo: formatta(x.valore, 2) })}
            className="pointer-events-auto absolute flex h-7 items-center rounded-full bg-[#2563eb] px-2.5 text-[13px] font-bold whitespace-nowrap text-white tabular-nums shadow after:absolute after:-inset-2 after:content-[''] lg:h-8 lg:text-[15px]"
          >
            {x.testo}
          </button>
        )
      })}
    </div>
  )
}
