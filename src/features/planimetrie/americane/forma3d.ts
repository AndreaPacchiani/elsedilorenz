import type { Attacco, Sezione } from './catalogo'
import { attorno, meno, per, piu, scalare, SU, versore, vettoriale, type V3 } from './spazio'

/**
 * Com'è fatto un pezzo d'americana: solo tubi, ricavati dai dati del catalogo
 * (dove stanno i correnti, lo schema delle diagonali, gli attacchi). Vale per
 * qualunque marca: qui non c'è niente disegnato apposta. Sono conti e basta, la
 * vista 3D li trasforma in immagine (americana3d.ts) e le prove li misurano.
 *
 * Coordinate del pezzo: un dritto va lungo x a partire dall'origine, con il
 * «su» della sezione verso z; un giunto ha l'origine nel nodo.
 */

export type Parte = 'corrente' | 'diagonale' | 'telaio' | 'giunzione'
export type Tubo = { punti: V3[]; d: number; parte: Parte }
export type Forma = { tubi: Tubo[] }

/** Punto dell'asse: dove, verso dove, e da che parte guarda il «su» della sezione */
export type Capo = { p: V3; d: V3; su: V3 }

/** Un punto della sezione messa lì */
export const nella = (c: Capo, q: { x: number; y: number }): V3 => piu(c.p, piu(per(vettoriale(c.d, c.su), q.x), per(c.su, q.y)))

/** Le facce della sezione: le coppie di correnti vicini, girando attorno */
export function facce(sez: Sezione): [number, number][] {
  const n = sez.correnti.length
  if (n < 2) return []
  if (n === 2) return [[0, 1]]
  const cx = sez.correnti.reduce((s, c) => s + c.x, 0) / n
  const cy = sez.correnti.reduce((s, c) => s + c.y, 0) / n
  const giro = sez.correnti.map((c, i) => ({ i, a: Math.atan2(c.y - cy, c.x - cx) })).sort((a, b) => a.a - b.a)
  return giro.map((g, k) => [g.i, giro[(k + 1) % n].i])
}

const spessoreTelaio = (sez: Sezione) => sez.diagonali?.diametro || Math.min(...sez.correnti.map((c) => c.diametro)) * 0.5
const distanza3 = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

/** Telai e diagonali tra i correnti, da s0 a s1 lungo un asse */
function riempi(sez: Sezione, asse: (s: number) => Capo, s0: number, s1: number, metti: (t: Tubo) => void) {
  const ff = facce(sez)
  if (!ff.length) return
  const L = s1 - s0
  const punto = (s: number, c: number) => nella(asse(s), sez.correnti[c])
  const d = spessoreTelaio(sez)
  const telaio = (s: number) => ff.forEach(([a, b]) => metti({ punti: [punto(s, a), punto(s, b)], d, parte: 'telaio' }))
  if (L < d * 2) return telaio((s0 + s1) / 2)
  telaio(s0)
  telaio(s1)
  const g = sez.diagonali
  if (!g || g.schema === 'nessuna') return
  const largo = ff.reduce((n, [a, b]) => n + Math.hypot(sez.correnti[a].x - sez.correnti[b].x, sez.correnti[a].y - sez.correnti[b].y), 0) / ff.length
  if (L < largo * 0.35) return
  const n = Math.max(1, Math.round(L / (largo * 1.15)))
  for (let i = 0; i < n; i++) {
    const da = s0 + (L * i) / n
    const a = s0 + (L * (i + 1)) / n
    ff.forEach(([p, q], j) => {
      const dritta = (i + j) % 2 === 0
      const tira = (x: number, y: number) => metti({ punti: [punto(da, x), punto(a, y)], d: g.diametro, parte: 'diagonale' })
      if (g.schema === 'pioli') {
        if (i) metti({ punti: [punto(da, p), punto(da, q)], d: g.diametro, parte: 'diagonale' })
      } else {
        if (g.schema === 'croce' || dritta) tira(p, q)
        if (g.schema === 'croce' || !dritta) tira(q, p)
      }
    })
  }
}

/** Il manicotto scuro dove due pezzi si uniscono: dice a occhio dove finisce uno e comincia l'altro */
const manicotto = (a: V3, b: V3, d: number): Tubo => ({ punti: [a, b], d: d * 1.16, parte: 'giunzione' })

/**
 * Asse di un pezzo lungo L: dritto, o curvo con la curvatura «k» (1/raggio,
 * positiva = gira verso y). «giro» = gradi della sezione attorno all'asse: in un
 * curvo conta, perché l'apice può stare dentro, fuori, sopra o sotto la curva.
 */
export const asseCurvo =
  (k = 0, giro = 0) =>
  (s: number): Capo => {
    const t = s * k
    const d: V3 = [Math.cos(t), Math.sin(t), 0]
    return { p: Math.abs(k) < 1e-9 ? [s, 0, 0] : [Math.sin(t) / k, (1 - Math.cos(t)) / k, 0], d, su: giro ? attorno(SU, d, giro) : SU }
  }

/** Un pezzo dritto o curvo */
export function formaTratto(sez: Sezione, L: number, k = 0, giro = 0): Forma {
  const asse = asseCurvo(k, giro)
  const tubi: Tubo[] = []
  // un curvo è fatto di trattini: abbastanza corti da non scostarsi più di 3 mm dall'arco
  const n = k ? Math.max(2, Math.ceil(L / Math.sqrt(0.024 / Math.abs(k)))) : 1
  const bordo = Math.min(0.06, L / 4)
  for (const c of sez.correnti) {
    tubi.push({ punti: Array.from({ length: n + 1 }, (_, i) => nella(asse((L * i) / n), c)), d: c.diametro, parte: 'corrente' })
    const m = Math.min(0.045, L / 6)
    for (const [a, b] of [
      [0, m],
      [L - m, L],
    ])
      tubi.push(manicotto(nella(asse(a), c), nella(asse(b), c), c.diametro))
  }
  riempi(sez, asse, bordo, L - bordo, (t) => tubi.push(t))
  return { tubi }
}

/** Punti più vicini tra due rette (a + d·t): i due parametri e la distanza */
function incontro(a: V3, d: V3, b: V3, e: V3): { t: number; u: number; lontani: number } | null {
  const k = scalare(d, e)
  const den = 1 - k * k
  if (den < 1e-4) return null
  const w = meno(b, a)
  const t = (scalare(w, d) - k * scalare(w, e)) / den
  const u = (k * scalare(w, d) - scalare(w, e)) / den
  return { t, u, lontani: distanza3(piu(a, per(d, t)), piu(b, per(e, u))) }
}

/**
 * Un angolo o un cubo, ricavato dai suoi attacchi: i correnti partono da ogni
 * attacco ed entrano finché incontrano quelli degli altri bracci.
 * - a 2 vie si raccordano a uno a uno (quello fuori con quello fuori, quello
 *   dentro con quello dentro), con il telaio sullo spigolo;
 * - due bracci opposti hanno i correnti che passano da parte a parte;
 * - i bracci a squadra arrivano fino in fondo: al centro resta un cubo di soli
 *   tubi, vuoto.
 */
export function formaGiunto(sez: Sezione, attacchi: Attacco[]): Forma {
  const tubi: Tubo[] = []
  const correnti: Tubo[] = []
  const messi = new Set<string>()
  const dTelaio = spessoreTelaio(sez)
  const aggiungi = (t: Tubo) => {
    const [a, b] = t.punti
    if (distanza3(a, b) < 0.01) return
    // niente telaio dove passa già un corrente, né due volte nello stesso posto
    const m = per(piu(a, b), 0.5)
    const u = versore(meno(b, a))
    const coperto = correnti.some((c) =>
      c.punti.slice(1).some((q, i) => {
        const p = c.punti[i]
        const v = meno(q, p)
        const l = Math.hypot(...v)
        const s = scalare(meno(m, p), v) / l
        return Math.abs(scalare(u, v) / l) > 0.999 && s > 0 && s < l && distanza3(m, piu(p, per(v, s / l))) < c.d / 2
      }),
    )
    const k = [a, b].map((p) => p.map((x) => Math.round(x * 500)).join()).sort().join('|')
    if (coperto || messi.has(k)) return
    messi.add(k)
    tubi.push(t)
  }
  const capi = attacchi.map((a) => sez.correnti.map((c) => nella(a, c)))
  const dentro = attacchi.map((a) => per(a.d, -1))
  const asse = (i: number) => (s: number): Capo => ({ p: piu(attacchi[i].p, per(dentro[i], s)), d: attacchi[i].d, su: attacchi[i].su })
  /** quanto è lungo ogni braccio prima di incontrare gli altri */
  const braccia = attacchi.map(() => Infinity)

  if (attacchi.length === 2 && scalare(attacchi[0].d, attacchi[1].d) > -0.9998) {
    const [A, B] = attacchi
    // i correnti si accoppiano come in uno specchio messo sullo spigolo
    const n = versore(meno(A.d, B.d))
    const specchio = (v: V3) => meno(v, per(n, 2 * scalare(v, n)))
    const liberi = new Set(sez.correnti.map((_, k) => k))
    const spigolo: V3[] = []
    sez.correnti.forEach((c, k) => {
      const atteso = specchio(meno(capi[0][k], A.p))
      const m = [...liberi].reduce((x, y) => (distanza3(atteso, meno(capi[1][y], B.p)) < distanza3(atteso, meno(capi[1][x], B.p)) ? y : x))
      liberi.delete(m)
      const i = incontro(capi[0][k], dentro[0], capi[1][m], dentro[1])
      if (!i) return
      // bracci troppo corti per quell'angolo (i giunti contati male di una volta): si va dritti da uno all'altro
      if (i.t < 1e-3 || i.u < 1e-3) {
        spigolo[k] = per(piu(capi[0][k], capi[1][m]), 0.5)
        braccia[0] = braccia[1] = 0
        correnti.push({ punti: [capi[0][k], capi[1][m]], d: c.diametro, parte: 'corrente' })
        return
      }
      const x = piu(capi[0][k], per(dentro[0], i.t))
      const y = piu(capi[1][m], per(dentro[1], i.u))
      spigolo[k] = per(piu(x, y), 0.5)
      braccia[0] = Math.min(braccia[0], i.t)
      braccia[1] = Math.min(braccia[1], i.u)
      correnti.push({ punti: i.lontani < 0.002 ? [capi[0][k], spigolo[k], capi[1][m]] : [capi[0][k], x, y, capi[1][m]], d: c.diametro, parte: 'corrente' })
    })
    for (const [a, b] of facce(sez)) if (spigolo[a] && spigolo[b]) aggiungi({ punti: [spigolo[a], spigolo[b]], d: dTelaio, parte: 'telaio' })
  } else {
    // i correnti passanti, poi quelli che si fermano dentro
    type Linea = { i: number; k: number; p: V3; v: V3; fine: number }
    const linee: Linea[] = []
    const fatti = new Set<string>()
    attacchi.forEach((a, i) =>
      sez.correnti.forEach((_, k) => {
        if (fatti.has(`${i}.${k}`)) return
        const p = capi[i][k]
        for (let j = i + 1; j < attacchi.length; j++) {
          if (scalare(a.d, attacchi[j].d) > -0.9998) continue
          const m = capi[j].findIndex((q, h) => !fatti.has(`${j}.${h}`) && Math.hypot(...vettoriale(meno(q, p), dentro[i])) < 0.002)
          if (m < 0) continue
          fatti.add(`${j}.${m}`)
          linee.push({ i, k, p, v: dentro[i], fine: distanza3(p, capi[j][m]) })
          return
        }
        linee.push({ i, k, p, v: dentro[i], fine: Infinity })
      }),
    )
    const fini = linee.map((l) => {
      const d = sez.correnti[l.k].diametro
      const tutti = linee.flatMap((m) => {
        const x = m.i === l.i ? null : incontro(l.p, l.v, m.p, m.v)
        return x && x.t > 1e-3 && x.t < l.fine && x.u > -1e-3 && x.u < m.fine ? [{ ...x, squadra: Math.abs(scalare(l.v, m.v)) < 0.1, d: sez.correnti[m.k].diametro, verso: piu(m.p, per(m.v, x.u)) }] : []
      })
      const toccano = tutti.filter((x) => x.lontani < (d + x.d) * 0.3)
      if (toccano.length) braccia[l.i] = Math.min(braccia[l.i], ...toccano.map((x) => x.t))
      // il braccio opposto di un passante comincia dall'altra parte
      if (l.fine < Infinity) {
        const j = attacchi.findIndex((a, q) => q !== l.i && scalare(a.d, l.v) > 0.9998)
        if (toccano.length) braccia[j] = Math.min(braccia[j], ...toccano.map((x) => l.fine - x.t))
        return l.fine
      }
      const squadra = toccano.filter((x) => x.squadra)
      if (squadra.length) return squadra.reduce((m, x) => Math.max(m, x.t + x.d / 2), 0)
      if (toccano.length) return Math.min(...toccano.map((x) => x.t))
      // nessuno da toccare: si ferma nel punto più vicino a un altro corrente, con un tubo che li unisce
      const vicino = tutti.sort((a, b) => a.lontani - b.lontani)[0]
      const t = vicino ? vicino.t : Math.max(0.02, scalare(attacchi[l.i].p, attacchi[l.i].d))
      if (vicino) aggiungi({ punti: [piu(l.p, per(l.v, t)), vicino.verso], d: d * 0.8, parte: 'telaio' })
      braccia[l.i] = Math.min(braccia[l.i], t)
      return t
    })
    linee.forEach((l, i) => correnti.push({ punti: [l.p, piu(l.p, per(l.v, fini[i]))], d: sez.correnti[l.k].diametro, parte: 'corrente' }))
  }

  attacchi.forEach((a, i) => {
    const opposto = attacchi.find((b) => scalare(a.d, b.d) < -0.9998)
    const tutto = braccia[i] === Infinity
    if (tutto && opposto && attacchi.indexOf(opposto) < i) return
    const L = tutto ? (opposto ? distanza3(a.p, opposto.p) : Math.hypot(...a.p)) : Math.max(0, braccia[i])
    const bordo = Math.min(0.06, L / 3)
    if (L > 0.1) riempi(sez, asse(i), bordo, tutto ? L - bordo : L, aggiungi)
    else if (L > 1e-3) for (const [p, q] of facce(sez)) aggiungi({ punti: [nella(asse(i)(L), sez.correnti[p]), nella(asse(i)(L), sez.correnti[q])], d: dTelaio, parte: 'telaio' })
  })
  attacchi.forEach((_, i) => {
    // sui bracci cortissimi (le facce di un cubo) basta il manicotto del pezzo che ci si attacca
    if (braccia[i] < 0.06) return
    const m = Math.min(0.045, braccia[i] * 0.35)
    sez.correnti.forEach((c, k) => tubi.push(manicotto(capi[i][k], piu(capi[i][k], per(dentro[i], m)), c.diametro)))
  })
  return { tubi: [...correnti, ...tubi] }
}

/** Anello di punti attorno a un vertice del tubo: nei raccordi sta sul piano a metà tra i due tratti, così i tubi combaciano */
export function anello(t: Tubo, i: number, lati: number): V3[] {
  const p = t.punti[i]
  const prima = i ? versore(meno(p, t.punti[i - 1])) : null
  const dopo = i < t.punti.length - 1 ? versore(meno(t.punti[i + 1], p)) : null
  const v = (prima ?? dopo)!
  const n = versore(prima && dopo ? piu(prima, dopo) : v)
  // gli assi di traverso partono dal primo tratto e restano gli stessi: il tubo non si avvita
  const v0 = versore(meno(t.punti[1], t.punti[0]))
  const guida: V3 = Math.abs(v0[2]) < 0.9 ? SU : [1, 0, 0]
  const a = versore(vettoriale(v, Math.abs(scalare(v, guida)) < 0.95 ? guida : vettoriale(v0, guida)))
  const b = vettoriale(v, a)
  const k = scalare(v, n)
  return Array.from({ length: lati }, (_, j) => {
    const g = ((j + 0.5) / lati) * 2 * Math.PI
    const q = per(piu(per(a, Math.cos(g)), per(b, Math.sin(g))), t.d / 2)
    // lungo il tubo fino al piano del raccordo
    return piu(p, meno(q, per(v, scalare(q, n) / k)))
  })
}

/** Quanto spazio occupa, tubi compresi: [minimo, massimo] (i manicotti no: sono solo un segno) */
export function riquadroForma(f: Forma): [V3, V3] {
  const a = [Infinity, Infinity, Infinity]
  const b = [-Infinity, -Infinity, -Infinity]
  for (const t of f.tubi)
    if (t.parte !== 'giunzione')
      t.punti.forEach((_, i) => {
        for (const p of anello(t, i, 24))
          for (let k = 0; k < 3; k++) {
            a[k] = Math.min(a[k], p[k])
            b[k] = Math.max(b[k], p[k])
          }
      })
  return [a as unknown as V3, b as unknown as V3]
}
