import type { Nodo, Struttura, Voce } from '../modello'
import { ePiatta, latiStruttura } from './asse'
import { correntiIn, serieDi, sezioneQuadrata, type Sezione } from './catalogo'
import type { V3 } from './spazio'

/**
 * A che altezza sta ogni punto di una struttura. «quota» è il fondo
 * dell'americana nel nodo più basso; gli altri punti stanno più su o più giù
 * secondo i nodi, le pendenze e gli archi. Motori, torri e apparecchi appesi
 * chiedono qui l'altezza del punto in cui stanno.
 */
type Alta = Pick<Struttura, 'quota' | 'nodi' | 'lati'>

export const sezioneDi = (voce: Voce | null): Sezione => (voce ? serieDi(voce).sezione : sezioneQuadrata(0.29))

/** Quanto scende e quanto sale la sezione rispetto al suo asse */
function spessore(sez: Sezione, d: V3, su: V3): { giu: number; su: number } {
  const r = { giu: 0, su: 0 }
  const tondo = Math.sqrt(Math.max(0, 1 - d[2] * d[2]))
  correntiIn(sez, d, su).forEach((p, i) => {
    const raggio = (sez.correnti[i].diametro / 2) * tondo
    r.giu = Math.max(r.giu, raggio - p[2])
    r.su = Math.max(r.su, raggio + p[2])
  })
  return r
}

export type Profilo = {
  /** tutta alla stessa altezza */
  piatta: boolean
  /** altezza dell'asse nel nodo più basso (z = 0) */
  base: number
  /** altezza dell'asse, del fondo e del filo di sopra a t lungo il lato */
  asse: (lato: number, t: number) => number
  sotto: (lato: number, t: number) => number
  sopra: (lato: number, t: number) => number
  /** altezza del fondo dell'americana su un nodo */
  nodo: (i: number) => number
  /** il punto più alto e il più basso */
  cima: number
  fondo: number
}

const fatti = new WeakMap<Alta, { voce: Voce | null; r: Profilo }>()

export function profilo(s: Alta, voce: Voce | null): Profilo {
  const f = fatti.get(s)
  if (f && f.voce === voce) return f.r
  const r = calcola(s, voce)
  fatti.set(s, { voce, r })
  return r
}

function calcola(s: Alta, voce: Voce | null): Profilo {
  const sez = sezioneDi(voce)
  const lati = latiStruttura(s)
  if (ePiatta(s)) {
    const r = { giu: 0, su: 0 }
    const visti = new Set<number>()
    s.lati.forEach((l, i) => {
      if (visti.has(l.giro ?? 0)) return
      visti.add(l.giro ?? 0)
      const x = spessore(sez, lati[i].d(0), lati[i].su(0))
      r.giu = Math.max(r.giu, x.giu)
      r.su = Math.max(r.su, x.su)
    })
    const base = s.quota + r.giu
    const sopra = base + r.su
    return { piatta: true, base, asse: () => base, sotto: () => s.quota, sopra: () => sopra, nodo: () => s.quota, cima: sopra, fondo: s.quota }
  }
  const z = s.nodi.map((p) => p.z ?? 0)
  const minimo = Math.min(...s.lati.flatMap((l) => [z[l.a], z[l.b]]))
  // quanto scende la sezione sotto ogni nodo: un montante verticale finisce proprio lì
  const giu = s.nodi.map(() => 0)
  s.lati.forEach((l, i) => {
    for (const [n, t] of [[l.a, 0], [l.b, 1]] as const) giu[n] = Math.max(giu[n], spessore(sez, lati[i].d(t), lati[i].su(t)).giu)
  })
  const base = s.quota - minimo + Math.max(0, ...giu.filter((_, n) => z[n] < minimo + 1e-3))
  const a = (lato: number, t: number, verso: 'giu' | 'su') => spessore(sez, lati[lato].d(t), lati[lato].su(t))[verso]
  const asse = (lato: number, t: number) => base + lati[lato].z(t)
  const sotto = (lato: number, t: number) => asse(lato, t) - a(lato, t, 'giu')
  const sopra = (lato: number, t: number) => asse(lato, t) + a(lato, t, 'su')
  const lungo = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1]
  return {
    piatta: false,
    base,
    asse,
    sotto,
    sopra,
    nodo: (i) => base + z[i] - giu[i],
    cima: Math.max(...s.lati.flatMap((_, i) => lungo.map((t) => sopra(i, t)))),
    fondo: Math.min(...s.lati.flatMap((_, i) => lungo.map((t) => sotto(i, t)))),
  }
}

const senzaZ = (p: Nodo, z: number): Nodo => {
  const { z: _, ...resto } = p
  const tondo = Math.round(z * 1e6) / 1e6
  return tondo ? { ...resto, z: tondo } : resto
}

/**
 * Rimette a posto le altezze dopo un cambio: il nodo più basso torna a z = 0 e
 * la quota è il suo fondo, senza spostare niente. «base» = altezza dell'asse dove
 * z era 0. Sotto terra non si va: se serve sale tutta la struttura. Se il nodo più
 * basso non si è mosso resta la quota scritta: inclinando, il suo fondo cambia di
 * qualche millimetro, ma «5 m» non deve diventare «5,01».
 */
export function conBase<S extends Alta>(s: S, voce: Voce | null, base: number): S {
  const usati = new Set(s.lati.flatMap((l) => [l.a, l.b]))
  const minimo = Math.min(...s.nodi.flatMap((p, i) => (usati.has(i) ? [p.z ?? 0] : [])))
  const r = { ...s, nodi: s.nodi.map((p) => senzaZ(p, (p.z ?? 0) - minimo)), quota: 0 }
  if (Math.abs(minimo) < 1e-6 && Math.abs(base - calcola(s, voce).base) < 0.03) return { ...r, quota: s.quota }
  const quota = Math.max(0, Math.round((base + minimo - calcola(r, voce).base) * 1e4) / 1e4)
  return { ...r, quota }
}

/** La struttura con quei nodi a quelle altezze da terra (fondo dell'americana), gli altri dove sono */
export function conAltezze<S extends Alta>(s: S, voce: Voce | null, altezze: ReadonlyMap<number, number>): S {
  let r = s
  // cambiando la pendenza cambia di qualche millimetro anche il fondo: si ripassa
  for (let giro = 0; giro < 5; giro++) {
    const p = profilo(r, voce)
    const manca = [...altezze].map(([n, h]): [number, number] => [n, h - p.nodo(n)])
    if (manca.every(([, d]) => Math.abs(d) < 1e-4)) break
    const di = new Map(manca)
    r = conBase({ ...r, nodi: r.nodi.map((q, n) => (di.has(n) ? { ...q, z: (q.z ?? 0) + di.get(n)! } : q)) }, voce, p.base)
  }
  return r
}
