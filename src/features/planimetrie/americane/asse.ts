import { arcoLato, direzioneLato, distanza, gradi, lunghezzaLato, proiezioneLato, puntiLato, puntoLato, type Lato, type Nodo, type Punto } from '../modello'
import { attorno, daPianta, inPianta, lungo, meno, per, piu, scalare, SU, versore, vettoriale, type V3 } from './spazio'

/**
 * Dove passa ogni lato di una struttura nello spazio: in piano, in pendenza,
 * verticale, o ad arco (in piano, in alto, in basso, inclinato). Pianta, vista di
 * lato, 3D e materiale chiedono tutti qui. Le altezze sono in metri sopra il nodo
 * più basso; «t» va da 0 a 1 lungo il lato.
 */
export type Grafo = { nodi: Nodo[]; lati: Lato[] }

/** Oltre questo (circa 1°) un lato si considera verticale */
const VERTICALE = 0.99985
export const eVerticale = (d: V3) => Math.abs(d[2]) > VERTICALE

/** Il lato sta tutto alla stessa altezza, e in pianta si vede la sua forma vera */
const latoPiatto = (s: Grafo, l: Lato) => (s.nodi[l.a].z ?? 0) === (s.nodi[l.b].z ?? 0) && (!l.piano || Math.abs(l.curva) < 1e-4)

/** Tutta la struttura alla stessa altezza, senza archi in alto o in basso */
export const ePiatta = (s: Grafo) => s.lati.every((l) => latoPiatto(s, l) && !s.nodi[l.a].z)

/**
 * Un lato verticale non ha un «sopra»: la sua sezione si orienta sul lato che gli
 * sta attaccato (come il montante di un portale con la traversa), guardando
 * verso fuori. Da solo guarda lungo la x.
 */
function riferimento(s: Grafo, i: number): V3 {
  const visti = new Set([i])
  let fila = [s.lati[i].a, s.lati[i].b]
  while (fila.length) {
    const dopo: number[] = []
    for (const n of fila) {
      for (let j = 0; j < s.lati.length; j++) {
        const l = s.lati[j]
        if (visti.has(j) || (l.a !== n && l.b !== n)) continue
        visti.add(j)
        const altro = l.a === n ? l.b : l.a
        const v = meno(daPianta(s.nodi[altro], s.nodi[altro].z), daPianta(s.nodi[n], s.nodi[n].z))
        const piano = Math.hypot(v[0], v[1])
        if (piano > Math.max(0.02, Math.abs(v[2]) * 0.02)) return [-v[0] / piano, -v[1] / piano, 0]
        dopo.push(altro)
      }
    }
    fila = dopo
  }
  return [1, 0, 0]
}

export class LatoMondo {
  readonly i: number
  readonly a: Nodo
  readonly b: Nodo
  readonly curva: number
  /** metri lungo l'asse (per un arco: lungo la curva) */
  readonly lunghezza: number
  /** raggio dell'arco (0 = dritto) */
  readonly raggio: number
  readonly piatto: boolean
  private readonly s: Grafo
  private arco: { m: V3; e: V3; d: V3; n: V3; giro: number; theta: number } | null = null
  private corda: V3 | null = null

  constructor(s: Grafo, i: number) {
    const l = s.lati[i]
    this.s = s
    this.i = i
    this.a = s.nodi[l.a]
    this.b = s.nodi[l.b]
    this.curva = Math.abs(l.curva) < 1e-4 ? 0 : l.curva
    this.piatto = latoPiatto(s, l)
    if (this.piatto) {
      this.lunghezza = lunghezzaLato(this.a, this.b, l.curva)
      const c = distanza(this.a, this.b)
      this.raggio = this.curva ? (c * c) / 8 / Math.abs(l.curva) + Math.abs(l.curva) / 2 : 0
      return
    }
    const pa = daPianta(this.a, this.a.z)
    const v = meno(daPianta(this.b, this.b.z), pa)
    const c = lungo(v)
    this.corda = c < 1e-9 ? [1, 0, 0] : per(v, 1 / c)
    if (!this.curva || c < 1e-6) {
      this.lunghezza = c
      this.raggio = 0
      return
    }
    const d = this.corda
    const f = Math.abs(this.curva)
    const g = ((l.piano ?? 0) * Math.PI) / 180
    const su = this.sopra(d)
    // da che parte sporge l'arco
    const e = per(piu(per(vettoriale(d, su), Math.cos(g)), per(su, Math.sin(g))), Math.sign(this.curva))
    const n = vettoriale(d, e)
    const r = (c * c) / 8 / f + f / 2
    const theta = 4 * Math.atan((2 * f) / c)
    this.raggio = r
    this.lunghezza = r * theta
    // un curvo ha la sezione messa come il piano in cui è piegato: si sceglie la faccia più vicina al «sopra»
    const [s0, s1] = [scalare(su, n), scalare(su, e)]
    const giro = Math.abs(s0) >= Math.abs(s1) - 1e-9 ? (s0 < 0 ? 0 : 180) : s1 > 0 ? 90 : 270
    this.arco = { m: piu(pa, per(v, 0.5)), e, d, n, giro, theta }
  }

  /** Direzione della corda, dal nodo a al nodo b */
  get verso(): V3 {
    return this.corda ?? versore(meno(daPianta(this.b), daPianta(this.a)))
  }

  /** Da che parte sporge l'arco a metà (null = dritto) */
  get sporge(): V3 | null {
    if (!this.curva) return null
    return this.arco ? this.arco.e : per(vettoriale(this.verso, SU), Math.sign(this.curva))
  }

  /** Da che parte sta l'esterno dell'arco a t (null = dritto) */
  fuori(t: number): V3 | null {
    if (!this.curva) return null
    if (this.piatto) return per(vettoriale(this.d(t), SU), Math.sign(this.curva))
    const o = this.arco!
    const g = (t - 0.5) * o.theta
    return piu(per(o.e, Math.cos(g)), per(o.d, Math.sin(g)))
  }

  /** Che «piano» dare al lato perché l'arco sporga verso v (0 = di lato, in piano) */
  pianoPer(v: V3): number {
    const d = this.verso
    const s = this.sopra(d)
    const e = per(v, Math.sign(this.curva) || 1)
    const g = Math.round(gradi(Math.atan2(scalare(e, s), scalare(e, vettoriale(d, s)))) * 1e4) / 1e4
    return Math.abs(g) < 1e-3 ? 0 : g
  }

  /** Il nodo che nasce sul lato a t */
  nodo(t: number): Nodo {
    const z = this.z(t)
    return z ? { ...this.punto(t), z } : this.punto(t)
  }

  /** Il «sopra» della sezione, a squadra con la direzione d */
  private sopra(d: V3): V3 {
    const g = eVerticale(d) ? riferimento(this.s, this.i) : SU
    return versore(meno(g, per(d, scalare(g, d))))
  }

  /** Punto dell'asse (z = metri sopra il nodo più basso) */
  p(t: number): V3 {
    if (this.piatto) return daPianta(puntoLato(this.a, this.b, this.curva, t), this.a.z ?? 0)
    const o = this.arco
    if (!o) {
      const a = daPianta(this.a, this.a.z)
      return piu(a, per(meno(daPianta(this.b, this.b.z), a), t))
    }
    const g = (t - 0.5) * o.theta
    return piu(piu(o.m, per(o.e, Math.abs(this.curva) - this.raggio + this.raggio * Math.cos(g))), per(o.d, this.raggio * Math.sin(g)))
  }

  /** Direzione andando da a verso b */
  d(t: number): V3 {
    if (this.piatto) {
      const g = (direzioneLato(this.a, this.b, this.curva, t) * Math.PI) / 180
      return [Math.cos(g), -Math.sin(g), 0]
    }
    const o = this.arco
    if (!o) return this.corda!
    const g = (t - 0.5) * o.theta
    return meno(per(o.d, Math.cos(g)), per(o.e, Math.sin(g)))
  }

  /**
   * Come si posa un pezzo: asse attorno a cui gira la curva («z», fisso su tutto
   * il lato), curvatura con segno (1/raggio, 0 = dritto) e gradi della sezione.
   */
  get posa(): { z: V3; k: number; gradi: number } {
    const giro = this.s.lati[this.i].giro ?? 0
    if (this.piatto) {
      const arco = arcoLato(this.a, this.b, this.curva)
      // in pianta la y va in giù: il verso della curva si scambia
      return { z: SU, k: arco ? -Math.sign(arco.ampiezza) / arco.r : 0, gradi: giro }
    }
    const o = this.arco
    if (!o) return { z: this.sopra(this.corda!), k: 0, gradi: giro }
    return { z: per(o.n, -1), k: 1 / this.raggio, gradi: (o.giro + giro) % 360 }
  }

  /** Dove guarda il «sopra» della sezione */
  su(t: number): V3 {
    const { z, gradi: g } = this.posa
    return g ? attorno(z, this.d(t), g) : z
  }

  // ----- come si vede dall'alto -----

  punto(t: number): Punto {
    return this.piatto ? puntoLato(this.a, this.b, this.curva, t) : inPianta(this.p(t))
  }

  /** Metri sopra il nodo più basso */
  z(t: number): number {
    return this.piatto ? (this.a.z ?? 0) : this.p(t)[2]
  }

  /** Gradi in pianta (un lato verticale: la direzione del lato a cui è attaccato) */
  direzione(t: number): number {
    if (this.piatto) return direzioneLato(this.a, this.b, this.curva, t)
    const d = this.d(t)
    const v = Math.hypot(d[0], d[1]) > 0.02 ? d : this.sopra(d)
    return gradi(Math.atan2(-v[1], v[0]))
  }

  /** Dall'alto si vede come una linea dritta: i suoi due estremi (un montante: due volte lo stesso punto). Null = si vede curvo */
  get stesa(): { a: Punto; b: Punto } | null {
    if (!this.curva) return { a: this.a, b: this.b }
    if (!this.arco || Math.abs(this.arco.n[2]) > 0.01) return null
    const punti = this.punti()
    const { n } = this.arco
    const lungo = (p: Punto) => -p.x * n[1] - p.y * n[0]
    return { a: punti.reduce((x, p) => (lungo(p) < lungo(x) ? p : x)), b: punti.reduce((x, p) => (lungo(p) > lungo(x) ? p : x)) }
  }

  /** In quante parti dividere il lato per seguirlo bene */
  private get passi(): number {
    return this.arco ? Math.max(2, Math.ceil(this.arco.theta / (Math.PI / 24))) : 1
  }

  punti(): Punto[] {
    if (this.piatto) return puntiLato(this.a, this.b, this.curva)
    return this.punti3().map(inPianta)
  }

  /** I punti dell'asse nello spazio, per disegnarlo */
  punti3(): V3[] {
    if (this.piatto) return puntiLato(this.a, this.b, this.curva).map((p) => daPianta(p, this.a.z ?? 0))
    const n = this.passi
    return Array.from({ length: n + 1 }, (_, i) => this.p(i / n))
  }

  /** Il punto più vicino secondo «lontano»: si prova lungo il lato, poi si affina */
  vicino(lontano: (t: number) => number): { t: number; d: number } {
    const n = this.arco ? Math.max(12, 2 * this.passi) : 12
    let t = 0
    let d = Infinity
    for (let i = 0; i <= n; i++) {
      const x = lontano(i / n)
      if (x < d - 1e-9) [t, d] = [i / n, x]
    }
    let [da, a] = [Math.max(0, t - 1 / n), Math.min(1, t + 1 / n)]
    for (let i = 0; i < 40; i++) {
      const [x, y] = [da + (a - da) * 0.382, da + (a - da) * 0.618]
      if (lontano(x) <= lontano(y)) a = y
      else da = x
    }
    const m = (da + a) / 2
    const dm = lontano(m)
    return dm < d ? { t: m, d: dm } : { t, d }
  }

  /** Il punto più vicino a p guardando dall'alto; se ce n'è più d'uno, il più in alto */
  proietta(p: Punto): { punto: Punto; d: number; t: number } {
    if (this.piatto) return proiezioneLato(p, this.a, this.b, this.curva)
    const r = this.vicino((t) => distanza(this.punto(t), p) - this.z(t) * 1e-6)
    const punto = this.punto(r.t)
    return { punto, d: distanza(p, punto), t: r.t }
  }
}

/** Gradi per girare a su b attorno a d (a e b a squadra con d), da 0 a 360 */
export function gradiAttornoA(a: V3, b: V3, d: V3): number {
  const g = Math.round(gradi(Math.atan2(scalare(vettoriale(a, b), d), scalare(a, b))) * 1e4) / 1e4
  return Math.abs(g) < 1e-3 ? 0 : Math.round(((g + 360) % 360) * 1e4) / 1e4
}

/**
 * Il lato i girato in modo che, a metà, l'arco sporga verso «sporge» e la sezione
 * guardi «su»: serve quando la struttura si inclina o un lato si divide, perché
 * i pezzi restino messi com'erano.
 */
export function orientato(s: Grafo, i: number, sporge: V3 | null, su: V3): Lato {
  const { giro: _, piano: _p, ...resto } = s.lati[i]
  const con = (l: Lato) => new LatoMondo({ nodi: s.nodi, lati: s.lati.map((x, k) => (k === i ? l : x)) }, i)
  const piano = sporge && resto.curva ? con(resto).pianoPer(sporge) : 0
  const l: Lato = piano ? { ...resto, piano } : resto
  const m = con(l)
  const giro = gradiAttornoA(m.su(0.5), su, m.d(0.5))
  return giro ? { ...l, giro } : l
}

const fatti = new WeakMap<Lato[], { nodi: Nodo[]; r: LatoMondo[] }>()

/** I lati di una struttura nello spazio */
export function latiStruttura(s: Grafo): LatoMondo[] {
  const f = fatti.get(s.lati)
  if (f && f.nodi === s.nodi) return f.r
  const r = s.lati.map((_, i) => new LatoMondo(s, i))
  fatti.set(s.lati, { nodi: s.nodi, r })
  return r
}
