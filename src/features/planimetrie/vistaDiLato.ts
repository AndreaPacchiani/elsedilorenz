import { corda, latiStruttura, type LatoMondo } from './allestimento'
import { angoliSerie } from './americane/catalogo'
import { profilo } from './americane/quote'
import { per, piu, scalare, SU, vettoriale, type V3 } from './americane/spazio'
import { frecciaDa, pianoLato } from './inAltezza'
import { formatta, type Struttura, type Voce } from './modello'

/**
 * La struttura vista di lato: in orizzontale la sua direzione, in verticale le
 * altezze da terra. Qui ci sono i conti (dove finisce ogni punto, a cosa si
 * aggancia trascinandolo); il disegno sta in VistaLato.tsx.
 */

/** Punto nella vista: u = metri lungo la struttura, z = metri da terra */
export type Uz = { u: number; z: number }
export type Fianco = 'davanti' | 'fianco'

/**
 * Da che parte si guarda: «davanti» ha in orizzontale la direzione più lunga
 * della struttura, «fianco» quella di traverso. Sinistra e destra sono quelle di
 * chi guarda dal basso della pianta (il pubblico), o dalla sua destra.
 */
export function asseVista(s: Pick<Struttura, 'nodi' | 'lati'>, f: Fianco): V3 {
  // ogni direzione (a 180° è la stessa) con i metri che fa in pianta
  const giri: { g: number; L: number }[] = []
  for (const l of latiStruttura(s)) {
    const [x, y] = l.verso
    const L = Math.hypot(x, y) * corda(s, l.i)
    if (L < 0.02) continue
    const g = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 180
    const v = giri.find((q) => Math.min(Math.abs(q.g - g), 180 - Math.abs(q.g - g)) < 1)
    if (v) v.L += L
    else giri.push({ g, L })
  }
  const g = giri.length ? giri.reduce((m, x) => (x.L > m.L + 0.01 ? x : m)).g : 0
  // da sinistra a destra come sulla pianta
  const a = ((g > 90 + 1e-6 ? g - 180 : g) * Math.PI) / 180
  const v: V3 = [Math.cos(a), Math.sin(a), 0]
  return f === 'davanti' ? v : [-v[1], v[0], 0]
}

export const proietta = (u: V3, p: V3): Uz => ({ u: scalare(u, p), z: p[2] })

/** I punti della struttura come si vedono: quelli uno dietro l'altro sono uno solo */
export type Gruppo = Uz & { nodi: number[] }
export function gruppiNodi(s: Pick<Struttura, 'nodi' | 'lati'>, u: V3, base: number): Gruppo[] {
  const usati = new Set(s.lati.flatMap((l) => [l.a, l.b]))
  const r: Gruppo[] = []
  s.nodi.forEach((p, i) => {
    if (!usati.has(i)) return
    const q = proietta(u, [p.x, -p.y, base + (p.z ?? 0)])
    const g = r.find((x) => Math.hypot(x.u - q.u, x.z - q.z) < 0.02)
    if (g) g.nodi.push(i)
    else r.push({ ...q, nodi: [i] })
  })
  return r
}

/** Dove sporge un arco nella vista: si può tirare solo se si vede di faccia o quasi */
export type PresaArco = { mezzo: Uz; ev: Uz; cima: Uz }
export function tiraArco(l: LatoMondo, u: V3, base: number): PresaArco | null {
  const e = l.sporge
  if (!e) return null
  const ev = { u: scalare(u, e), z: e[2] }
  if (ev.u * ev.u + ev.z * ev.z < 0.1) return null
  return { mezzo: proietta(u, piu(per(piu(l.p(0), l.p(1)), 0.5), [0, 0, base])), ev, cima: proietta(u, piu(l.p(0.5), [0, 0, base])) }
}

// ---------------------------------------------------------------------
// Agganci
// ---------------------------------------------------------------------

/** Una linea a cui ci si aggancia: passa per (u, z) e va verso (du, dz); mezza = solo da quella parte (dall'altra l'angolo sarebbe un altro) */
export type Guida = Uz & { du: number; dz: number; testo: string; mezza?: boolean }
export type Agganciato = Uz & { guide: Guida[] }

const PASSO = 0.05
const tondo = (n: number) => Math.round(n / PASSO) * PASSO
const gradiTesto = (g: number) => `${formatta(Math.round(g * 10) / 10)}°`
const lontano = (a: Uz, b: Uz) => Math.hypot(a.u - b.u, a.z - b.z)

/** Dove cade q sulla linea */
const sulla = (g: Guida, q: Uz): Uz => {
  const t0 = (q.u - g.u) * g.du + (q.z - g.z) * g.dz
  const t = g.mezza ? Math.max(0, t0) : t0
  return { u: g.u + g.du * t, z: g.z + g.dz * t }
}
function incrocio(a: Guida, b: Guida): Uz | null {
  const den = a.du * b.dz - a.dz * b.du
  if (Math.abs(den) < 0.05) return null
  const t = ((b.u - a.u) * b.dz - (b.z - a.z) * b.du) / den
  const p = { u: a.u + a.du * t, z: a.z + a.dz * t }
  if ((a.mezza && t < 0) || (b.mezza && (p.u - b.u) * b.du + (p.z - b.z) * b.dz < 0)) return null
  return p
}

/**
 * Le linee che contano per i punti che si spostano: a piombo e in piano con i
 * vicini, con gli angoli che il catalogo ha, e alla stessa altezza degli altri.
 */
export function guide(s: Struttura, voce: Voce | null, u: V3, base: number, mossi: readonly number[]): Guida[] {
  const lati = latiStruttura(s)
  const r: Guida[] = []
  const metti = (g: Guida) => {
    const gia = r.some((x) => (!x.mezza || x.du * g.du + x.dz * g.dz > 0) && Math.abs(x.du * g.dz - x.dz * g.du) < 1e-4 && Math.abs((g.u - x.u) * x.dz - (g.z - x.z) * x.du) < 1e-3)
    if (!gia) r.push(g)
  }
  const dove = (n: number) => proietta(u, [s.nodi[n].x, -s.nodi[n].y, base + (s.nodi[n].z ?? 0)])
  const traverso = vettoriale(u, SU)
  const angoli = [...new Set([...(voce ? angoliSerie(voce) : []), 90])]
  const vicini: number[] = []
  for (const l of s.lati) {
    for (const [n, altro] of [
      [l.a, l.b],
      [l.b, l.a],
    ])
      if (mossi.includes(n) && !mossi.includes(altro) && !vicini.includes(altro)) vicini.push(altro)
  }
  for (const n of vicini) {
    const p = dove(n)
    metti({ ...p, du: 0, dz: 1, testo: 'a piombo' })
    metti({ ...p, du: 1, dz: 0, testo: 'in piano' })
    // gli altri lati che partono da lì: quello che si muove fa con loro uno degli angoli che ci sono
    s.lati.forEach((l, i) => {
      if ((l.a !== n && l.b !== n) || mossi.includes(l.a) || mossi.includes(l.b)) return
      const d = l.a === n ? lati[i].d(0) : per(lati[i].d(1), -1)
      // di traverso alla vista l'angolo che si vede non è quello vero
      if (Math.abs(scalare(d, traverso)) > 0.02) return
      const a = Math.atan2(d[2], scalare(d, u))
      for (const g of [180, ...angoli]) {
        for (const k of g === 180 ? [1] : [1, -1]) {
          const x = a + (k * g * Math.PI) / 180
          metti({ ...p, du: Math.cos(x), dz: Math.sin(x), testo: g === 180 ? 'in linea' : gradiTesto(g), mezza: true })
        }
      }
    })
  }
  if (vicini.length === 2) {
    const [a, b] = vicini.map(dove)
    if (Math.abs(a.u - b.u) > 0.1) metti({ u: (a.u + b.u) / 2, z: 0, du: 0, dz: 1, testo: 'a metà' })
  }
  const usati = new Set(s.lati.flatMap((l) => [l.a, l.b]))
  s.nodi.forEach((_, n) => {
    if (usati.has(n) && !mossi.includes(n) && !vicini.includes(n)) metti({ ...dove(n), du: 1, dz: 0, testo: 'stessa altezza' })
  })
  return r
}

/**
 * Dove va il punto trascinato in q: sull'incrocio di due linee se è lì vicino,
 * sulla linea più vicina, altrimenti ai 5 cm. da = dov'era; sotto = altezza del
 * fondo dell'americana in quel punto (è quella che si scrive, e che resta tonda);
 * vicino = metri entro cui ci si aggancia.
 */
export function aggancia(linee: readonly Guida[], q: Uz, o: { da: Uz; sotto: number; vicino: number; libero: boolean }): Agganciato {
  if (o.libero) return { ...q, guide: [] }
  const zTonda = (z: number) => tondo(o.sotto + z - o.da.z) - o.sotto + o.da.z
  const uTonda = (u: number) => o.da.u + tondo(u - o.da.u)
  const vicine = linee
    .map((g) => ({ g, d: lontano(sulla(g, q), q) }))
    .filter((x) => x.d < o.vicino)
    .sort((a, b) => a.d - b.d)
  let best: { p: Uz; d: number; guide: Guida[] } | null = null
  for (let i = 0; i < vicine.length; i++) {
    for (let j = i + 1; j < vicine.length; j++) {
      const p = incrocio(vicine[i].g, vicine[j].g)
      const d = p ? lontano(p, q) : Infinity
      if (p && d < o.vicino * 1.4 && (!best || d < best.d - 1e-6)) best = { p, d, guide: [vicine[i].g, vicine[j].g] }
    }
  }
  if (best) return { ...best.p, guide: best.guide }
  if (vicine.length) {
    const { g } = vicine[0]
    if (Math.abs(g.dz) < 1e-6) return { u: uTonda(q.u), z: g.z, guide: [g] }
    if (Math.abs(g.du) < 1e-6) return { u: g.u, z: zTonda(q.z), guide: [g] }
    return { ...sulla(g, q), guide: [g] }
  }
  return { u: uTonda(q.u), z: zTonda(q.z), guide: [] }
}

/** Un capo attaccato da una parte sola: (u, z) è il punto fermo, r la lunghezza del lato */
export type Tenuta = Uz & { r: number }

/**
 * I punti che si spostano pendono da un punto solo, con un lato dritto che si
 * vede tutto? Alzandoli il lato tiene i suoi pezzi e si inclina.
 */
export function tenuta(s: Struttura, u: V3, base: number, mossi: readonly number[]): Tenuta | null {
  const traverso = vettoriale(u, SU)
  let r: Tenuta | null = null
  for (const l of latiStruttura(s)) {
    const { a, b } = s.lati[l.i]
    if (mossi.includes(a) === mossi.includes(b)) continue
    if (l.curva || Math.abs(scalare(l.d(0), traverso)) > 0.02) return null
    const p = proietta(u, piu(l.p(mossi.includes(a) ? 1 : 0), [0, 0, base]))
    if (r && (lontano(r, p) > 0.02 || Math.abs(r.r - l.lunghezza) > 0.02)) return null
    r = { ...p, r: l.lunghezza }
  }
  return r
}

/** Il punto q riportato alla lunghezza di prima, se non lo si tira via apposta. salita = metri fatti in verticale */
export function tieni(a: Agganciato, t: Tenuta, salita: number): Agganciato {
  const [du, dz] = [a.u - t.u, a.z - t.z]
  const d = Math.hypot(du, dz)
  if (a.guide.length > 1 || d < 1e-3 || Math.abs(d - t.r) > Math.max(0.3, 0.35 * Math.abs(salita))) return a
  const storta = a.guide.some((g) => Math.abs(g.du) > 1e-6 && Math.abs(g.dz) > 1e-6)
  // resta l'altezza dove lo si è portato; quasi in piedi, o su una linea, resta la direzione
  if (!storta && Math.abs(dz) < t.r * 0.8) return { ...a, u: t.u + Math.sign(du || 1) * Math.sqrt(t.r * t.r - dz * dz) }
  return { ...a, u: t.u + (du * t.r) / d, z: t.z + (dz * t.r) / d }
}

/**
 * L'arco del lato i tirato fino a q: quanto sporge e da che parte. Si ferma sui
 * raggi dei curvi veri, sul mezzo cerchio e sul dritto; altrimenti ai 5 cm.
 */
export function arcoTirato(s: Struttura, i: number, presa: PresaArco, q: Uz, raggi: readonly number[], vicino: number, libero = false): { freccia: number; piano: number; testo: string } {
  const { mezzo, ev } = presa
  const n2 = ev.u * ev.u + ev.z * ev.z
  const f = ((q.u - mezzo.u) * ev.u + (q.z - mezzo.z) * ev.z) / n2
  const c = corda(s, i)
  const piano = pianoLato(s.lati[i]) + (f < 0 ? 180 : 0)
  const largo = Math.abs(f)
  if (libero) return { freccia: largo, piano, testo: '' }
  const posti = [
    { f: 0, testo: 'dritto' },
    { f: c / 2, testo: 'mezzo cerchio' },
    ...raggi
      .filter((r) => r >= c / 2 - 1e-6)
      .flatMap((r) => {
        const x = frecciaDa(c, r)
        const testo = `raggio ${formatta(Math.round(r * 100) / 100)} m`
        return [
          { f: x, testo },
          { f: 2 * r - x, testo },
        ]
      }),
  ]
  const v = posti.reduce((m, x) => (Math.abs(x.f - largo) < Math.abs(m.f - largo) ? x : m))
  if (Math.abs(v.f - largo) * Math.sqrt(n2) < vicino) return { freccia: v.f, piano, testo: v.testo }
  return { freccia: tondo(largo), piano, testo: '' }
}

/** Larga e alta quanto, vista così: per farla stare tutta nello schermo */
export function misureVista(s: Struttura, voce: Voce | null, u: V3): { minU: number; maxU: number; cima: number; fondo: number } {
  const p = profilo(s, voce)
  const us = latiStruttura(s).flatMap((l) => l.punti3().map((q) => scalare(u, q)))
  return { minU: Math.min(...us), maxU: Math.max(...us), cima: p.cima, fondo: Math.min(0, p.fondo) }
}
