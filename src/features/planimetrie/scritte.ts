import type { Punto } from './modello'

/**
 * Dove scrivere sigle, nomi e misure senza che si accavallino.
 * Ogni scritta propone dei posti, dal migliore al ripiego; si prende il
 * primo libero. Se non ce n'è: sullo schermo le scritte facoltative si
 * nascondono (ingrandendo ricompaiono), nei file restano al primo posto.
 *
 * Tutto in pixel d'interfaccia («u» = metri per pixel), niente React.
 */

export type Scritta = {
  chiave: string
  testo: string
  dim: number
  /** posti possibili (metri), dal preferito al ripiego */
  posti: Punto[]
  /** gradi; la scritta occupa il rettangolo che la contiene girata così */
  angolo?: number
  /** righe di testo (la zona ha nome e superficie) */
  righe?: number
  /** simbolo a cui appartiene: lui non le dà fastidio */
  di?: string
  /** si scrive comunque, anche sopra ad altro */
  sempre?: boolean
  /** anche nei file: meglio niente che sopra a un'altra scritta (le misure dei lati, che sono anche nel materiale) */
  facoltativa?: boolean
  /** altre cose da evitare solo per lei (le americane, che si disegnano sopra ai nomi degli oggetti) */
  evita?: Ingombro[]
}

/** Simbolo disegnato che le scritte evitano (metri) */
export type Ingombro = { id: string; x: number; y: number; l: number; h: number }

type Riquadro = { x: number; y: number; l: number; h: number; id?: string }

const tocca = (a: Riquadro, b: Riquadro) => b.l > 0 && b.h > 0 && Math.abs(a.x - b.x) * 2 < a.l + b.l && Math.abs(a.y - b.y) * 2 < a.h + b.h

/** Quanto è larga una scritta (px): stima per eccesso, basta per non accavallarle */
export const larghezzaTesto = (testo: string, dim: number) => testo.length * dim * 0.56 + 3

function occupa(s: Scritta, p: Punto, u: number): Riquadro {
  const l = larghezzaTesto(s.testo, s.dim)
  const h = (s.dim + 2) * (s.righe ?? 1)
  const a = ((s.angolo ?? 0) * Math.PI) / 180
  const c = Math.abs(Math.cos(a))
  const n = Math.abs(Math.sin(a))
  return { x: p.x / u, y: p.y / u, l: l * c + h * n, h: l * n + h * c }
}

/**
 * Posto di ogni scritta (in metri), nell'ordine d'importanza in cui arrivano.
 * null = non c'è posto: meglio non scriverla che renderne illeggibili due.
 */
export function disponi(scritte: Scritta[], ingombri: Ingombro[], u: number, nascondi: boolean): Map<string, Punto | null> {
  const prese: Riquadro[] = []
  const inPixel = (i: Ingombro): Riquadro => ({ id: i.id, x: i.x / u, y: i.y / u, l: i.l / u - 2, h: i.h / u - 2 })
  const simboli: Riquadro[] = ingombri.map(inPixel)
  const esito = new Map<string, Punto | null>()
  for (const s of scritte) {
    const riquadri = s.posti.map((p) => occupa(s, p, u))
    const ostacoli = s.evita ? [...simboli, ...s.evita.map(inPixel)] : simboli
    const senzaScritte = (r: Riquadro) => !prese.some((q) => tocca(r, q))
    /** libera da altre scritte e dai simboli, che può sfiorare di «tolleranza» px */
    const libera = (tolleranza: number) => (r: Riquadro) => senzaScritte(r) && !ostacoli.some((q) => q.id !== s.di && tocca(r, { ...q, l: q.l - tolleranza, h: q.h - tolleranza }))
    let i = riquadri.findIndex(libera(0))
    if (i < 0) i = riquadri.findIndex(libera(9))
    // sopra un simbolo solo se va scritta per forza; sopra un'altra scritta, l'ultima spiaggia
    if (i < 0 && (s.sempre || !nascondi)) i = Math.max(s.facoltativa ? -1 : 0, riquadri.findIndex(senzaScritte))
    esito.set(s.chiave, i < 0 ? null : s.posti[i])
    if (i >= 0) prese.push(riquadri[i])
  }
  return esito
}
