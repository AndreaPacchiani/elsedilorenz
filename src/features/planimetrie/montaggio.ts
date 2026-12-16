import {
  aSpecchio,
  appesiA,
  centroStruttura,
  componiLimitato,
  ePiatta,
  eForma,
  eRing,
  eliminaVoce,
  giunti,
  ingombri,
  latiStruttura,
  misureStruttura,
  nodoSostegno,
  pezziPer,
  puntoSostegno,
  sostegniConsigliati,
  spostaStruttura,
  trasforma,
  type GiuntoNodo,
  type MappaLati,
} from './allestimento'
import { cuboDi, largoCubo, serieDi } from './americane/catalogo'
import { conBase, profilo } from './americane/quote'
import { accordaSezioni } from './americane/sezioni'
import { applicaScala, distanza, type Documento, type Elemento, type Lato, type Nodo, type Punto, type Sostegno, type Struttura, type Voce } from './modello'

/**
 * Come si monta davvero una struttura. Le regole sono quelle del magazzino:
 * - i pezzi sono rigidi: un 3 m è sempre 3 m. Le misure vengono da pezzi e
 *   giunti (lato = giunto + pezzi + giunto), mai il contrario;
 * - tra due pezzi ci si può mettere un cubo: la struttura si allunga di quanto
 *   è largo il cubo, e quello che viene dopo si sposta;
 * - un anello deve chiudersi: se si allunga un lato si allungano uguale anche
 *   quelli di fronte (stesso cubo, stessi pezzi).
 * Niente React: solo conti. «Metri d'americana» (x) = lungo il lato, dalla fine
 * del giunto a: 0 è dove comincia il primo pezzo.
 */

export type Montata = {
  struttura: Struttura
  /** dove finiscono sostegni e appesi: restano sullo stesso pezzo */
  mappa: MappaLati
  /** i pezzi e i giunti tornano: falso se la forma non si chiude precisa */
  chiude: boolean
}
export type Errore = { errore: string }

type Dove = { lato: number; t: number }
/** Dove finisce un punto del lato, in metri d'americana; «capo» = sta sul giunto a o b del lato */
type Capo = 'a' | 'b' | undefined
type Passo = (lato: number, x: number, capo: Capo) => { lato: number; x: number; capo?: Capo } | null

const uguale: MappaLati = (lato, t) => ({ lato, t })
const fermi: Passo = (lato, x, capo) => ({ lato, x, capo })
const poi =
  (prima: MappaLati, dopo: MappaLati): MappaLati =>
  (lato, t) => {
    const r = prima(lato, t)
    return r && dopo(r.lato, r.t)
  }
const somma = (p: number[]) => Math.round(p.reduce((t, x) => t + x, 0) * 1000) / 1000
const trova = (voci: Voce[], id: string) => voci.find((v) => v.id === id) ?? null
const fmt = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2 })
/** Punto o direzione nello spazio, come in pianta più l'altezza (senza z = in piano) */
type Passa = Punto & { z?: number }
const zeta = (a: Passa) => a.z ?? 0
const meno = (a: Passa, b: Passa) => ({ x: a.x - b.x, y: a.y - b.y, z: zeta(a) - zeta(b) })
const opposto = (a: Passa) => ({ x: -a.x, y: -a.y, z: -zeta(a) })
const scalare = (a: Passa, b: Passa) => a.x * b.x + a.y * b.y + zeta(a) * zeta(b)
const croce = (a: Passa, b: Passa) => ({ x: a.y * zeta(b) - zeta(a) * b.y, y: zeta(a) * b.x - a.x * zeta(b), z: a.x * b.y - a.y * b.x })
/** Quanto due direzioni sono storte tra loro (0 = parallele, 1 = a squadra) */
const storto = (a: Passa, b: Passa) => {
  const c = croce(a, b)
  return Math.hypot(c.x, c.y, c.z)
}
const versore = (a: Passa) => {
  const l = Math.hypot(a.x, a.y, zeta(a)) || 1
  return { x: a.x / l, y: a.y / l, z: zeta(a) / l }
}
/** Metri in linea d'aria tra due punti */
const lontani = (a: Passa, b: Passa) => Math.hypot(a.x - b.x, a.y - b.y, zeta(a) - zeta(b))
/** Il nodo n portato in p (giunto e altro restano) */
const messoIn = (n: Nodo, p: Passa): Nodo => {
  const { z: _, ...resto } = n
  return { ...resto, x: p.x, y: p.y, ...(zeta(p) ? { z: p.z } : {}) }
}
type Grafo = Pick<Struttura, 'nodi' | 'lati'>
const direzione = (s: Grafo, i: number) => versore(meno(s.nodi[s.lati[i].b], s.nodi[s.lati[i].a]))
/** Direzione del lato i uscendo dal nodo n */
const uscendo = (s: Grafo, i: number, n: number) => (s.lati[i].a === n ? direzione(s, i) : opposto(direzione(s, i)))
const eTorre = (voci: Voce[], x: Pick<Sostegno, 'voce'>) => trova(voci, x.voce)?.simbolo === 'torre'
/** Lunghezze dei pezzi dritti del tipo, dalla più lunga */
export const lunghezzeDritte = (voce: Voce | null) => (voce ? [...new Set(pezziPer(voce, 0).map((p) => p.lunghezza))].sort((a, b) => b - a) : [])
/** Il tipo d'americana ha i pezzi dritti per montarla? */
export const montabile = (s: Pick<Struttura, 'voce'>, voci: Voce[]) => lunghezzeDritte(trova(voci, s.voce)).length > 0
/** Giunzioni tra un pezzo e l'altro, in metri d'americana */
const giunzioniDi = (pezzi: number[]) => pezzi.slice(0, -1).map((_, k) => somma(pezzi.slice(0, k + 1)))
const piuVicina = (valori: number[], x: number) => valori.reduce((best, y, j) => (Math.abs(y - x) < Math.abs(valori[best] - x) ? j : best), 0)

/** Pezzi per fare proprio quella misura, i più lunghi prima (null = non si può) */
function pezziEsatti(L: number, len: number[]): number[] | null {
  if (L < 0.049) return null
  const c = componiLimitato(L, len, len.map(() => null))
  return c && c.flatMap((n, i) => new Array<number>(n).fill(len[i])).sort((a, b) => b - a)
}

/** Pezzi per la misura più vicina che si fa */
export function pezziVicini(L: number, len: number[]): number[] {
  const base = Math.max(0.05, Math.round(L / 0.05) * 0.05)
  for (let k = 0; k <= 100; k++) {
    const p = pezziEsatti(base + k * 0.05, len) ?? pezziEsatti(base - k * 0.05, len)
    if (p) return p
  }
  return len.length ? [Math.min(...len)] : []
}

/**
 * Da «passo» (metri d'americana) alla mappa dei punti: chi sta sui pezzi resta
 * sullo stesso pezzo, chi sta su un giunto resta sul giunto.
 */
function mappaDa(prima: Struttura, vociPrima: Voce[], dopo: Struttura, voci: Voce[], passo: Passo): MappaLati {
  const i0 = ingombri(prima, vociPrima)
  const i1 = ingombri(dopo, voci)
  const l0 = latiStruttura(prima)
  const l1 = latiStruttura(dopo)
  return (lato, t) => {
    if (!l0[lato]) return null
    const L = l0[lato].lunghezza
    const a0 = i0.a[lato]
    const b0 = i0.b[lato]
    const s0 = Math.max(0, L - a0 - b0)
    const x = t * L - a0
    const capo: Capo = t < 1e-3 || x < -1e-6 ? 'a' : t > 1 - 1e-3 || x > s0 + 1e-6 ? 'b' : undefined
    // quanto è entrato nel giunto (1 = proprio sul nodo)
    const dentro = t < 1e-3 || t > 1 - 1e-3 ? 1 : capo === 'a' ? -x / a0 : capo === 'b' ? (x - s0) / b0 : 0
    const r = passo(lato, Math.min(Math.max(x, 0), s0), capo)
    if (!r || !l1[r.lato]) return null
    const L1 = l1[r.lato].lunghezza || 1
    const a1 = i1.a[r.lato]
    const b1 = i1.b[r.lato]
    if (r.capo === 'a') return { lato: r.lato, t: (a1 * (1 - dentro)) / L1 }
    if (r.capo === 'b') return { lato: r.lato, t: 1 - (b1 * (1 - dentro)) / L1 }
    return { lato: r.lato, t: Math.min(1, Math.max(0, (Math.min(r.x, Math.max(0, L1 - a1 - b1)) + a1) / L1)) }
  }
}

const conMappa = (s: Struttura, sostegni: Sostegno[], mappa: MappaLati): Struttura => ({
  ...s,
  sostegni: sostegni.flatMap((x) => {
    const r = mappa(x.lato, x.t)
    return r && s.lati[r.lato] ? [{ ...x, ...r }] : []
  }),
})

/** Direzione del lato dritto più lungo */
function assePrincipale(s: Grafo): Passa {
  let best: Passa = { x: 1, y: 0 }
  let lMax = 0
  s.lati.forEach((l, i) => {
    const d = lontani(s.nodi[l.a], s.nodi[l.b])
    if (l.curva === 0 && d > lMax + 1e-6) {
      lMax = d
      best = direzione(s, i)
    }
  })
  return best
}

/** Le tre direzioni a squadra della struttura: il lato più lungo, quello che gli sta di traverso e la terza */
function terna(s: Grafo): [Passa, Passa, Passa] {
  const u = assePrincipale(s)
  let v: Passa = { x: -u.y, y: u.x }
  if (!ePiatta(s)) {
    let lMax = 0
    s.lati.forEach((l, i) => {
      const d = direzione(s, i)
      const L = lontani(s.nodi[l.a], s.nodi[l.b])
      if (l.curva !== 0 || Math.abs(scalare(d, u)) > 0.02 || L <= lMax + 1e-6) return
      lMax = L
      v = d
    })
    if (!lMax) v = versore(Math.hypot(u.x, u.y) > 0.02 ? { x: -u.y, y: u.x } : { x: 1, y: 0 })
  }
  return [u, v, croce(u, v)]
}

/**
 * Rimette i nodi alla distanza giusta (giunto + pezzi + giunto), partendo dal
 * nodo «ancora» e tenendo le direzioni. Se l'anello non si chiude lascia tutto
 * dov'era e lo dice. «squadra»: disegnata a mano, i lati quasi dritti si raddrizzano.
 */
function posiziona(s: Struttura, voci: Voce[], ancora: number, squadra = false): { struttura: Struttura; chiude: boolean } {
  const asse = assePrincipale(s)
  const verso = s.lati.map((l, i) => {
    let u: Passa = direzione(s, i)
    if (squadra && l.curva === 0 && !zeta(u)) for (const d of [asse, { x: -asse.y, y: asse.x }]) if (storto(u, d) < 0.052) u = scalare(u, d) > 0 ? d : opposto(d)
    return u
  })
  // il giunto si sceglie con i lati già raddrizzati
  const ing = ingombri(s, voci, squadra ? { direzioni: (i) => verso[i] } : undefined)
  const vett = s.lati.map((l, i) => {
    if (l.curva !== 0 || !l.pezzi) return meno(s.nodi[l.b], s.nodi[l.a])
    const u = verso[i]
    const L = ing.a[i] + somma(l.pezzi) + ing.b[i]
    return { x: u.x * L, y: u.y * L, z: zeta(u) * L }
  })
  const nodi: (Nodo | null)[] = s.nodi.map(() => null)
  nodi[ancora] = s.nodi[ancora]
  for (let cambiato = true; cambiato; ) {
    cambiato = false
    s.lati.forEach((l, i) => {
      const a = nodi[l.a]
      const b = nodi[l.b]
      if (a && !b) nodi[l.b] = messoIn(s.nodi[l.b], { x: a.x + vett[i].x, y: a.y + vett[i].y, z: zeta(a) + vett[i].z })
      else if (b && !a) nodi[l.a] = messoIn(s.nodi[l.a], { x: b.x - vett[i].x, y: b.y - vett[i].y, z: zeta(b) - vett[i].z })
      else return
      cambiato = true
    })
  }
  const pieni = nodi.map((p, i) => p ?? s.nodi[i])
  const chiude = s.lati.every((l, i) => lontani(pieni[l.b], { x: pieni[l.a].x + vett[i].x, y: pieni[l.a].y + vett[i].y, z: zeta(pieni[l.a]) + vett[i].z }) < 0.006)
  if (!chiude) return { struttura: s, chiude }
  if (ePiatta(s)) return { struttura: { ...s, nodi: pieni }, chiude }
  const voce = trova(voci, s.voce)
  const messa = conBase({ ...s, nodi: pieni }, voce, profilo(s, voce).base)
  // se poggiava a terra ci resta, anche se i montanti cambiano misura
  return { struttura: s.quota < 0.005 ? { ...messa, quota: 0 } : messa, chiude }
}

/** Nodi alla distanza giusta, sostegni e appesi sul loro pezzo. «sostegni» = quelli da portare (se diversi da prima) */
function finisci(prima: Struttura, vociPrima: Voce[], grezza: Struttura, voci: Voce[], passo: Passo, ancora: number, opz: { squadra?: boolean; sostegni?: Sostegno[]; /** sostegni già sui lati nuovi (una torre che nasce con il suo giunto) */ nuovi?: Sostegno[] } = {}): Montata {
  const sostegni = opz.sostegni ?? prima.sostegni
  // le torri sui nodi decidono i giunti: prima si portano sui lati nuovi, poi si misura
  const nuda = { ...grezza, sostegni: [] }
  const con = (s: Struttura, m: MappaLati) => {
    const q = conMappa(s, sostegni, m)
    return opz.nuovi ? { ...q, sostegni: [...q.sostegni, ...opz.nuovi] } : q
  }
  const r = posiziona(con(nuda, mappaDa(prima, vociPrima, nuda, voci, passo)), voci, ancora, opz.squadra)
  const mappa = mappaDa(prima, vociPrima, r.struttura, voci, passo)
  return { struttura: con(r.struttura, mappa), mappa, chiude: r.chiude }
}

/** I due lati dritti che passano in linea sul nodo n (null se lì si gira, si incrocia o finisce) */
function inLinea(s: Grafo, n: number): [number, number] | null {
  const k = s.lati.flatMap((l, i) => (l.a === n || l.b === n ? [i] : []))
  if (k.length !== 2 || k.some((i) => s.lati[i].curva !== 0)) return null
  return scalare(uscendo(s, k[0], n), uscendo(s, k[1], n)) < -0.996 ? [k[0], k[1]] : null
}

/** Toglie i nodi in linea «via»: i due lati diventano uno, con i pezzi in fila */
function unisci(s: Struttura, voci: Voce[], via: number[]): { struttura: Struttura; mappa: MappaLati } {
  let st = s
  let mappa = uguale
  for (const n of [...via].sort((a, b) => b - a)) {
    const k = inLinea(st, n)
    if (!k) continue
    const [p, q] = k
    const lp = st.lati[p]
    const lq = st.lati[q]
    const u = lp.a === n ? lp.b : lp.a
    const v = lq.a === n ? lq.b : lq.a
    if (u === v || st.lati.some((l, i) => i !== p && i !== q && ((l.a === u && l.b === v) || (l.a === v && l.b === u)))) continue
    const pp = lp.pezzi && (lp.a === u ? lp.pezzi : [...lp.pezzi].reverse())
    const pq = lq.pezzi && (lq.b === v ? lq.pezzi : [...lq.pezzi].reverse())
    const ing = ingombri(st, voci)
    const L = latiStruttura(st)
    const sp = L[p].lunghezza - ing.a[p] - ing.b[p]
    const sq = L[q].lunghezza - ing.a[q] - ing.b[q]
    const nodo = (j: number) => (j > n ? j - 1 : j)
    const indice = (j: number) => (j > q ? j - 1 : j)
    const giro = lp.giro ? (lp.a === u ? lp.giro : 360 - lp.giro) : 0
    const unito: Lato = { a: nodo(u), b: nodo(v), curva: 0, ...(pp && pq ? { pezzi: [...pp, ...pq] } : {}), ...(giro ? { giro } : {}) }
    const lati = st.lati.flatMap((l, i) => (i === q ? [] : [i === p ? unito : { ...l, a: nodo(l.a), b: nodo(l.b) }]))
    const passo: Passo = (lato, x, capo) => {
      if (lato === p) return { lato: indice(p), x: lp.a === u ? x : sp - x, capo: capo && (capo === 'a') === (lp.a === u) ? 'a' : undefined }
      if (lato === q) return { lato: indice(p), x: sp + (lq.b === v ? x : sq - x), capo: capo && (capo === 'b') === (lq.b === v) ? 'b' : undefined }
      return { lato: indice(lato), x, capo }
    }
    const grezza: Struttura = { ...st, lati, nodi: st.nodi.filter((_, i) => i !== n), sostegni: [], modello: null }
    const portata = conMappa(grezza, st.sostegni, mappaDa(st, voci, grezza, voci, passo))
    const giusta = mappaDa(st, voci, portata, voci, passo)
    st = conMappa(grezza, st.sostegni, giusta)
    mappa = poi(mappa, giusta)
  }
  return { struttura: st, mappa }
}

/** Punto a x metri d'americana sul lato i */
function puntoA(s: Struttura, ing: { a: number[] }, i: number, x: number): Nodo {
  const a = s.nodi[s.lati[i].a]
  const d = direzione(s, i)
  const k = ing.a[i] + x
  const z = zeta(a) + d.z * k
  return { x: a.x + d.x * k, y: a.y + d.y * k, ...(z ? { z } : {}) }
}

/** Gruppi di nodi collegati (union-find) */
function gruppi(n: number) {
  const padre = Array.from({ length: n }, (_, i) => i)
  const radice = (i: number): number => (padre[i] === i ? i : (padre[i] = radice(padre[i])))
  return { radice, unisci: (a: number, b: number) => void (padre[radice(a)] = radice(b)) }
}

/**
 * Quali lati vanno allungati insieme al lato i perché l'anello resti chiuso:
 * quelli paralleli che passano di fronte al punto scelto. «ok» falso = la
 * struttura è tenuta insieme da lati storti e lì non può allungarsi.
 */
function taglio(s: Struttura, i: number, punto: Passa): { legati: number[]; ok: boolean } {
  const dir = direzione(s, i)
  const c = scalare(punto, dir)
  const dopo = s.nodi.map((p) => scalare(p, dir) > c + 1e-6)
  const candidati = s.lati.flatMap((l, j) => (j !== i && l.curva === 0 && l.pezzi && storto(direzione(s, j), dir) < 0.02 && dopo[l.a] !== dopo[l.b] ? [j] : []))
  const g = gruppi(s.nodi.length)
  s.lati.forEach((l, j) => {
    if (j !== i && !candidati.includes(j)) g.unisci(l.a, l.b)
  })
  const A = g.radice(s.lati[i].a)
  const B = g.radice(s.lati[i].b)
  const lega = (l: Lato) => {
    const a = g.radice(l.a)
    const b = g.radice(l.b)
    return (a === A && b === B) || (a === B && b === A)
  }
  return A === B ? { legati: [], ok: false } : { legati: candidati.filter((j) => lega(s.lati[j])), ok: true }
}

/** Serie senza cubo: pezzo dritto lungo quanto il giunto del nodo n, se c'è (0 = non serve o non c'è) */
function drittoPerGiunto(s: Struttura, voci: Voce[], n: number): number {
  const voce = trova(voci, s.voce)
  if (!voce || cuboDi(serieDi(voce))) return 0
  const L = somma(giunti(s, voce, voci)[n]?.lati.map((l) => l.ingombro) ?? [])
  return lunghezzeDritte(voce).find((x) => Math.abs(x - L) < 0.005) ?? 0
}

/**
 * Mette un cubo sul lato i dopo «k» pezzi (e, se serve a chiudere l'anello,
 * anche sui lati di fronte): la struttura si allunga di quanto è largo il cubo.
 * Con «torre» il punto nasce già con la sua torre. Le serie senza cubo hanno lì
 * un pezzo a T: di fronte, al posto del cubo, va un dritto lungo uguale.
 */
function inserisciCubo(s: Struttura, voci: Voce[], i: number, k: number, torre?: Sostegno): Montata & { nodo: number; cubi: number } {
  const ing = ingombri(s, voci)
  const pezzi = s.lati[i].pezzi!
  const dir = direzione(s, i)
  const p = puntoA(s, ing, i, somma(pezzi.slice(0, k)))
  const { legati } = taglio(s, i, p)
  const nodi = [...s.nodi]
  const lati = [...s.lati]
  const tagli = new Map<number, { x: number; nuovo: number; piu?: number }>()
  const nodo = nodi.length
  const nuovi = torre && [{ ...torre, lato: i, t: 1 }]
  let dritto = 0
  for (const j of [i, ...legati]) {
    const l = s.lati[j]
    let pz = l.pezzi!
    let dove = k
    if (j !== i) {
      const verso = scalare(direzione(s, j), dir) > 0
      const qui = scalare(meno(p, puntoA(s, ing, j, 0)), direzione(s, j))
      const g = giunzioniDi(pz)
      const vicina = piuVicina(g, qui)
      if (g.length && Math.abs(g[vicina] - qui) < 0.3) dove = vicina + 1
      else if (Math.abs(somma(pz) - somma(pezzi)) < 0.01) {
        // stessa misura ma pezzi diversi: si monta come quello di fronte, così i cubi si guardano
        pz = verso ? pezzi : [...pezzi].reverse()
        dove = verso ? k : pezzi.length - k
      } else dove = g.length ? vicina + 1 : qui < somma(pz) / 2 ? 0 : pz.length
    }
    const n = nodi.length
    const x = somma(pz.slice(0, dove))
    if (j !== i && dritto) {
      tagli.set(j, { x, nuovo: j, piu: dritto })
      lati[j] = { ...l, pezzi: [...pz.slice(0, dove), dritto, ...pz.slice(dove)] }
      continue
    }
    nodi.push(puntoA(s, ing, j, x))
    tagli.set(j, { x, nuovo: lati.length })
    lati[j] = { ...l, b: n, pezzi: pz.slice(0, dove) }
    lati.push({ ...l, a: n, pezzi: pz.slice(dove) })
    if (j === i && nuovi) dritto = drittoPerGiunto({ ...s, nodi, lati, sostegni: nuovi }, voci, n)
  }
  const passo: Passo = (lato, x, capo) => {
    const c = tagli.get(lato)
    if (!c || capo === 'a' || (capo !== 'b' && x <= c.x + 1e-6)) return { lato, x, capo }
    if (c.piu) return { lato, x: x + c.piu, capo }
    return { lato: c.nuovo, x: x - c.x, capo }
  }
  const r = finisci(s, voci, { ...s, nodi, lati, modello: null }, voci, passo, s.lati[i].a, { nuovi })
  return { ...r, nodo, cubi: nodi.length - s.nodi.length }
}

/**
 * Anello appena disegnato a cui, di fronte a un angolo interno, manca giusto la
 * larghezza di qualche cubo (6 m davanti a 3 + 3): i cubi vanno sul lato corto,
 * tra i pezzi più vicini a quell'angolo. Null se non basta a chiuderlo.
 */
function chiudiConCubi(s: Struttura, voci: Voce[]): Struttura | null {
  const voce = trova(voci, s.voce)
  // senza un cubo in catalogo non c'è niente da mettere in mezzo a un lato
  if (voce && !cuboDi(serieDi(voce))) return null
  const cubo = voce ? largoCubo(voce) : 0.29
  if (cubo < 0.01 || !eRing(s) || s.lati.some((l) => l.curva !== 0 || !l.pezzi) || s.sostegni.some((x) => nodoSostegno(s, x) === null) || !ePiatta(s)) return null
  const asse = assePrincipale(s)
  let st: Struttura = { ...s, modello: null }
  for (const u of [asse, { x: -asse.y, y: asse.x }]) {
    const lungo = (q: Struttura, i: number) => {
      const c = scalare(meno(q.nodi[q.lati[i].b], q.nodi[q.lati[i].a]), u) / latiStruttura(q)[i].lunghezza
      return Math.abs(c) < 0.052 ? 0 : Math.sign(c)
    }
    const ing = ingombri(st, voci)
    const manca = -st.lati.reduce((t, l, i) => t + lungo(st, i) * (ing.a[i] + somma(l.pezzi!) + ing.b[i]), 0)
    const quanti = Math.round(Math.abs(manca) / cubo)
    if (quanti > 4 || Math.abs(Math.abs(manca) - quanti * cubo) > 0.005) return null
    for (let q = 0; q < quanti; q++) {
      // angoli di fronte: quelli che cadono dentro il lato, lontani dai cubi già messi
      let meglio: { i: number; k: number; d: number } | null = null
      const g = ingombri(st, voci)
      const L = latiStruttura(st)
      st.lati.forEach((l, i) => {
        if (lungo(st, i) !== Math.sign(manca)) return
        giunzioniDi(l.pezzi!).forEach((x, k) => {
          const p = puntoA(st, g, i, x)
          const vicini = st.nodi.flatMap((n, j) => {
            const a = scalare(meno(n, st.nodi[l.a]), direzione(st, i))
            return j === l.a || j === l.b || a < 0.2 || a > L[i].lunghezza - 0.2 ? [] : [Math.abs(scalare(meno(n, p), direzione(st, i)))]
          })
          const d = Math.min(1e6 - L[i].lunghezza, ...vicini)
          if (!meglio || d < meglio.d - 1e-6) meglio = { i, k: k + 1, d }
        })
      })
      const m = meglio as { i: number; k: number; d: number } | null
      if (!m) return null
      const l = st.lati[m.i]
      const n = st.nodi.length
      st = {
        ...st,
        nodi: [...st.nodi, puntoA(st, g, m.i, somma(l.pezzi!.slice(0, m.k)))],
        lati: [...st.lati.map((y, i) => (i === m.i ? { ...y, b: n, pezzi: l.pezzi!.slice(0, m.k) } : y)), { ...l, a: n, pezzi: l.pezzi!.slice(m.k) }],
        sostegni: st.sostegni.map((x) => (x.lato === m.i && x.t > 0.5 ? { ...x, lato: st.lati.length, t: 1 } : x)),
      }
    }
  }
  const r = posiziona(st, voci, 0, true)
  return r.chiude ? r.struttura : null
}

/**
 * Monta la struttura con i pezzi veri: ogni lato dritto prende i pezzi per la
 * misura più vicina (quelli già scelti restano), i nodi vanno alla distanza che
 * ne viene, le torri a metà lato finiscono su una giunzione con il loro cubo.
 * «vociPrima» = i tipi com'erano, se è cambiato il tipo d'americana.
 * «disegnata» = i lati quasi a squadra si raddrizzano; «soloPezzi» = i lati sono
 * stati disegnati contando i pezzi (7 m = 3 + 3 + 1): i giunti si aggiungono.
 */
export function monta(s: Struttura, voci: Voce[], opz: { ancora?: number; vociPrima?: Voce[]; disegnata?: boolean; soloPezzi?: boolean } = {}): Montata {
  const len = lunghezzeDritte(trova(voci, s.voce))
  if (!len.length || !s.lati.length) return { struttura: s, mappa: uguale, chiude: true }
  const vp = opz.vociPrima ?? voci
  const ing0 = ingombri(s, vp)
  const L0 = latiStruttura(s)
  // 1. pezzi che non tornano più con il lato (spostato a mano): la misura più vicina
  const rifatti = new Set<number>()
  const lati0 = s.lati.map((l, i) => {
    if (!l.pezzi || l.curva !== 0) return l
    const L = L0[i].lunghezza - ing0.a[i] - ing0.b[i]
    if (l.pezzi.every((p) => len.some((x) => Math.abs(x - p) < 0.005)) && Math.abs(somma(l.pezzi) - L) <= 0.01) return l
    rifatti.add(i)
    return { ...l, pezzi: pezziVicini(L, len) }
  })
  const aMeta = s.sostegni.filter((x) => eTorre(voci, x) && nodoSostegno(s, x) === null && s.lati[x.lato]?.curva === 0)
  let st: Struttura = { ...s, modello: rifatti.size ? null : s.modello, lati: aSpecchio(s.nodi, lati0, rifatti), sostegni: s.sostegni.filter((x) => !aMeta.includes(x)) }
  let mappa: MappaLati = uguale
  // 2. punti in linea senza torre, mai montati: lì non c'è niente, il lato è uno solo
  const torri = new Set(st.sostegni.filter((x) => eTorre(voci, x)).map((x) => nodoSostegno(st, x)))
  const inutili = st.nodi.flatMap((_, n) => {
    const k = torri.has(n) ? null : inLinea(st, n)
    return k?.some((i) => !st.lati[i].pezzi) ? [n] : []
  })
  let ancora = Math.min(opz.ancora ?? 0, st.nodi.length - 1)
  if (inutili.length) {
    if (inutili.includes(ancora)) ancora = st.nodi.findIndex((_, n) => !inutili.includes(n))
    const punto = st.nodi[ancora]
    const u = unisci(st, vp, inutili)
    st = u.struttura
    mappa = u.mappa
    ancora = Math.max(0, st.nodi.indexOf(punto))
  }
  // 3. pezzi dei lati che non ne hanno ancora
  const ing = ingombri(st, voci)
  const L = latiStruttura(st)
  const nuovi = new Set(st.lati.flatMap((l, i) => (l.curva === 0 && !l.pezzi ? [i] : [])))
  let lati = st.lati.map((l, i) => (l.curva !== 0 || l.pezzi ? l : { ...l, pezzi: pezziVicini(L[i].lunghezza - (opz.soloPezzi ? 0 : ing.a[i] + ing.b[i]), len) }))
  // rettangolo disegnato a occhio: i lati di fronte si fanno uguali
  if (opz.disegnata && lati.length === 4 && st.nodi.length === 4 && lati.every((l) => l.curva === 0)) {
    const d = lati.map((_, i) => direzione(st, i))
    if (storto(d[0], d[2]) < 0.06 && storto(d[1], d[3]) < 0.06 && Math.abs(scalare(d[0], d[1])) < 0.06) {
      lati[2] = { ...lati[2], pezzi: [...lati[0].pezzi!].reverse() }
      lati[3] = { ...lati[3], pezzi: [...lati[1].pezzi!].reverse() }
    }
  }
  lati = aSpecchio(st.nodi, lati, nuovi)
  const r = finisci(st, vp, { ...st, lati }, voci, fermi, ancora, { squadra: opz.disegnata })
  if (opz.soloPezzi && !r.chiude) {
    const c = chiudiConCubi({ ...st, lati }, voci)
    if (c) return { struttura: c, mappa, chiude: true }
  }
  st = r.struttura
  mappa = poi(mappa, r.mappa)
  let chiude = r.chiude
  // 4. torri a metà lato: sulla giunzione più vicina, con il cubo
  for (const x of aMeta) {
    const p = mappa(x.lato, x.t)
    const t = p && torreSulLato(st, voci, { ...x, ...p })
    if (!t || 'errore' in t) continue
    st = t.struttura
    mappa = poi(mappa, t.mappa)
    chiude = chiude && t.chiude
  }
  return { struttura: st, mappa, chiude }
}

export type ConTorre = Montata & { /** cubi messi da soli */ cubi: number }

/** Torre su una struttura già montata: sul nodo, o sulla giunzione più vicina (dove nasce il cubo) */
function torreSulLato(s: Struttura, voci: Voce[], x: Sostegno): ConTorre | Errore {
  const l = s.lati[x.lato]
  const n = nodoSostegno(s, x)
  if (n !== null || l.curva !== 0 || !l.pezzi) {
    if (n !== null && s.sostegni.some((y) => nodoSostegno(s, y) === n && eTorre(voci, y))) return { errore: 'Qui c’è già una torre' }
    const contati = (q: Struttura) => giunti(q, trova(voci, q.voce), voci).filter((g) => g?.cubo).length
    const r = finisci(s, voci, s, voci, fermi, l.a, { sostegni: [...s.sostegni, x] })
    return { ...r, cubi: Math.max(0, contati(r.struttura) - contati(s)) }
  }
  if (Math.abs(direzione(s, x.lato).z) > 0.0175) return { errore: 'Qui l’americana è in pendenza: la torre va sotto un punto, dove c’è un giunto' }
  const g = giunzioniDi(l.pezzi)
  if (!g.length) return { errore: `Qui c’è un pezzo unico da ${fmt.format(l.pezzi[0] ?? 0)} m: la torre va tra due pezzi o su un angolo. Puoi cambiare i pezzi del lato.` }
  const k = piuVicina(g, x.t * latiStruttura(s)[x.lato].lunghezza - ingombri(s, voci).a[x.lato])
  // il lato finisce sul cubo nuovo: la torre sta lì
  return inserisciCubo(s, voci, x.lato, k + 1, x)
}

/**
 * Aggiunge un sostegno. Una torre va su un angolo, su una punta o tra due
 * pezzi: lì il cubo si mette da solo e la struttura si allunga. Motori e torri
 * elevatrici stanno dove si vuole e non cambiano niente.
 */
export function aggiungiSostegno(s: Struttura, voci: Voce[], x: Sostegno): ConTorre | Errore {
  if (!eTorre(voci, x) || !montabile(s, voci)) return { struttura: { ...s, sostegni: [...s.sostegni, x] }, mappa: uguale, chiude: true, cubi: 0 }
  const m = monta(s, voci)
  const p = m.mappa(x.lato, x.t)
  if (!p) return { errore: 'Qui la torre non va' }
  const r = torreSulLato(m.struttura, voci, { ...x, ...p })
  return 'errore' in r ? r : { ...r, mappa: poi(m.mappa, r.mappa), chiude: m.chiude && r.chiude }
}

/** Più sostegni uno dopo l'altro (quelli che non ci stanno si saltano) */
export function aggiungiSostegni(s: Struttura, voci: Voce[], nuovi: Sostegno[]): Montata {
  let r: Montata = { struttura: s, mappa: uguale, chiude: true }
  for (const x of nuovi) {
    const p = r.mappa(x.lato, x.t)
    const n = p && aggiungiSostegno(r.struttura, voci, { ...x, ...p })
    if (n && !('errore' in n)) r = { struttura: n.struttura, mappa: poi(r.mappa, n.mappa), chiude: n.chiude }
  }
  return r
}

/**
 * Toglie i sostegni «via». Se una torre stava tra due pezzi va via anche il suo
 * cubo (con quelli di fronte che servivano solo a chiudere): la struttura si
 * accorcia e i pezzi tornano uniti.
 */
export function togliSostegni(s: Struttura, voci: Voce[], via: ReadonlySet<string>): Montata & { cuboResta: boolean } {
  const restano = (x: Struttura) => x.sostegni.filter((y) => !via.has(y.id))
  if (!s.sostegni.some((x) => via.has(x.id) && eTorre(voci, x)) || !montabile(s, voci)) {
    return { struttura: { ...s, sostegni: restano(s) }, mappa: uguale, chiude: true, cuboResta: false }
  }
  const m = monta(s, voci)
  const nodi = m.struttura.sostegni.flatMap((x) => (via.has(x.id) ? [nodoSostegno(m.struttura, x)] : [])).filter((n): n is number => n !== null)
  const g = finisci(m.struttura, voci, m.struttura, voci, fermi, 0, { sostegni: restano(m.struttura) })
  if (!g.chiude) {
    // serie senza cubo: al posto del pezzo a T va un dritto lungo uguale
    let st = m.struttura
    let mappa = m.mappa
    for (const n of [...nodi].sort((a, b) => b - a)) {
      const k = inLinea(st, n)
      const dritto = k ? drittoPerGiunto(st, voci, n) : 0
      if (!k || !dritto) continue
      const [p] = k
      const con = { ...st, lati: st.lati.map((l, i) => (i !== p || !l.pezzi ? l : { ...l, pezzi: l.b === n ? [...l.pezzi, dritto] : [dritto, ...l.pezzi] })) }
      const u = unisci({ ...con, sostegni: restano(con) }, voci, [n])
      st = u.struttura
      mappa = poi(mappa, u.mappa)
    }
    const f = finisci(st, voci, st, voci, fermi, 0, { sostegni: restano(st) })
    if (f.chiude) return { struttura: f.struttura, mappa: poi(mappa, f.mappa), chiude: m.chiude, cuboResta: false }
  }
  const r = togliCubi(g.struttura, voci, nodi)
  return { struttura: r.struttura, mappa: poi(poi(m.mappa, g.mappa), r.mappa), chiude: m.chiude && g.chiude && r.chiude, cuboResta: r.resta }
}

/** Toglie i cubi in linea rimasti senza torre sui nodi «da», se l'anello si chiude lo stesso */
function togliCubi(s: Struttura, voci: Voce[], da: number[]): Montata & { resta: boolean } {
  const torri = new Set(s.sostegni.filter((x) => eTorre(voci, x)).map((x) => nodoSostegno(s, x)))
  const libero = (n: number) => !torri.has(n) && inLinea(s, n) !== null
  const via = new Set<number>()
  let resta = false
  for (const n of da) {
    if (via.has(n) || !libero(n)) continue
    const [p, q] = inLinea(s, n)!
    const dir = direzione(s, p)
    const pos = s.nodi.map((x) => scalare(meno(x, s.nodi[n]), dir))
    // chi sta di fronte: un cubo sulla stessa riga, o un lato che passa intero
    const riga = (i: number) => Math.abs(pos[i]) < 0.35
    const g = gruppi(s.nodi.length)
    const passano = s.lati.filter((l) => {
      if (riga(l.a) || riga(l.b)) return false
      if (pos[l.a] > 0 !== pos[l.b] > 0) return true
      g.unisci(l.a, l.b)
      return false
    })
    const altro = (j: number) => (s.lati[j].a === n ? s.lati[j].b : s.lati[j].a)
    const A = g.radice(altro(p))
    const B = g.radice(altro(q))
    const compagni: number[] = []
    let blocca = A === B || passano.some((l) => [A, B].includes(g.radice(l.a)) && [A, B].includes(g.radice(l.b)))
    s.nodi.forEach((_, i) => {
      if (i === n || !riga(i)) return
      const vicini = s.lati.flatMap((l) => (l.a === i ? [g.radice(l.b)] : l.b === i ? [g.radice(l.a)] : []))
      if (!vicini.includes(A) || !vicini.includes(B)) return
      if (libero(i)) compagni.push(i)
      else blocca = true
    })
    if (blocca) resta = true
    else for (const i of [n, ...compagni]) via.add(i)
  }
  if (!via.size) return { struttura: s, mappa: uguale, chiude: true, resta }
  const u = unisci(s, voci, [...via])
  const r = finisci(u.struttura, voci, u.struttura, voci, fermi, 0)
  return { struttura: r.struttura, mappa: poi(u.mappa, r.mappa), chiude: r.chiude, resta }
}

/** Le misure del modello (ring, dritta…) seguono i pezzi, finché la forma è quella */
function conModello(s: Struttura, prima: Struttura): Struttura {
  const m = prima.modello
  if (!m || !eForma(m.forma) || !['ring', 'ground4', 'dritta', 'portale'].includes(m.forma) || s.lati.length !== prima.lati.length) return { ...s, modello: null }
  const larghezza = somma(s.lati[0].pezzi ?? [])
  const profondita = s.lati[1] ? somma(s.lati[1].pezzi ?? []) : 0
  return { ...s, modello: { ...m, misure: { ...m.misure, larghezza, profondita }, centro: centroStruttura(s) } }
}

/**
 * «nuovi» al posto dei pezzi del lato i; il cambio comincia a x metri
 * d'americana. I lati di fronte cambiano uguale, così l'anello si chiude; se non
 * si può lo dice e non tocca niente.
 */
function conPezzi(s: Struttura, voci: Voce[], i: number, nuovi: number[], x: number, cambio: { via?: number; metti?: number } = {}): Montata | Errore {
  const vecchi = s.lati[i].pezzi!
  const delta = somma(nuovi) - somma(vecchi)
  const lati = [...s.lati]
  lati[i] = { ...lati[i], pezzi: nuovi }
  const da = new Map<number, number>([[i, x]])
  if (Math.abs(delta) > 0.004) {
    const t = taglio(s, i, puntoA(s, ingombri(s, voci), i, Math.min(Math.max(x + 0.02, 0.02), somma(vecchi) - 0.02)))
    if (!t.ok) return { errore: 'Così la struttura non si chiude più: i suoi lati non sono a squadra' }
    for (const j of t.legati) {
      const p = s.lati[j].pezzi!
      const verso = scalare(direzione(s, j), direzione(s, i)) > 0
      const gira = (a: number[]) => (verso ? a : [...a].reverse())
      const stessi = p.length === vecchi.length && gira(p).every((y, k) => Math.abs(y - vecchi[k]) < 0.005)
      // di fronte si fa lo stesso cambio (quel pezzo al posto di quello); se non c'è, la stessa misura
      const k = cambio.via === undefined ? -1 : p.findIndex((y) => Math.abs(y - cambio.via!) < 0.005)
      const uguale = cambio.via === undefined ? (cambio.metti === undefined ? null : [...p, cambio.metti]) : k < 0 ? null : p.flatMap((y, n) => (n !== k ? [y] : cambio.metti === undefined ? [] : [cambio.metti]))
      const pj = stessi ? gira(nuovi) : uguale?.length ? uguale : pezziEsatti(somma(p) + delta, lunghezzeDritte(trova(voci, s.voce)))
      if (!pj) return { errore: 'Il lato di fronte non si può fare uguale: cambia prima quello' }
      lati[j] = { ...lati[j], pezzi: pj }
      da.set(j, stessi && !verso ? somma(vecchi) - x - Math.max(0, -delta) : stessi ? x : somma(p) / 2)
    }
  }
  const passo: Passo = (lato, y, capo) => {
    const c = da.get(lato)
    return { lato, x: c === undefined || y <= c + 1e-6 ? y : Math.max(c, y + delta), capo }
  }
  const r = finisci(s, voci, { ...s, lati }, voci, passo, s.lati[i].a)
  if (!r.chiude) return { errore: 'Così la struttura non si chiude più con i pezzi che ci sono' }
  return { ...r, struttura: conModello(r.struttura, s) }
}

/** Al posto del pezzo k («metti»), via («togli») o uno in più dopo di lui («dopo») */
export type CambioPezzo = { tipo: 'metti'; l: number } | { tipo: 'togli' } | { tipo: 'dopo'; l: number }

export function cambiaPezzo(s: Struttura, voci: Voce[], lato: number, k: number, c: CambioPezzo): Montata | Errore {
  const p = s.lati[lato].pezzi
  if (!p) return { errore: 'Questo lato non ha ancora i pezzi' }
  const nuovi = c.tipo === 'togli' ? p.filter((_, j) => j !== k) : c.tipo === 'metti' ? p.map((x, j) => (j === k ? c.l : x)) : [...p.slice(0, k + 1), c.l, ...p.slice(k + 1)]
  if (!nuovi.length) return { errore: 'Un lato ha almeno un pezzo' }
  return conPezzi(s, voci, lato, nuovi, somma(p.slice(0, c.tipo === 'dopo' ? k + 1 : k)), { via: c.tipo === 'dopo' ? undefined : p[k], metti: c.tipo === 'togli' ? undefined : c.l })
}

/** Lato lungo «L» metri d'americana (la misura più vicina che si fa con i pezzi) */
export function lungoLato(s: Struttura, voci: Voce[], lato: number, L: number): Montata | Errore {
  const p = s.lati[lato].pezzi
  if (!p) return { errore: 'Questo lato non ha ancora i pezzi' }
  return conPezzi(s, voci, lato, pezziVicini(L, lunghezzeDritte(trova(voci, s.voce))), somma(p) / 2)
}

/** Tutti i lati sono dritti e a squadra tra loro? (archi: conta la loro corda) */
export function aSquadra(s: Grafo, archi = false): boolean {
  const assi = terna(s)
  return s.lati.every((l, i) => (archi || l.curva === 0) && assi.some((u) => storto(direzione(s, i), u) < 0.02))
}

/** Portali e archi con i montanti: alzando un angolo sale tutta la traversa, tirandolo di lato il montante lo segue */
export const conMontanti = (s: Struttura) => !ePiatta(s) && s.lati.some((_, i) => Math.abs(zeta(direzione(s, i))) > 0.9998) && aSquadra(s, true)

/**
 * Trascina il nodo i verso p. Un anello a squadra resta a squadra (si allarga e
 * si stringe come un rettangolo); le misure scattano su quelle che si fanno con
 * i pezzi. «libero» = si sposta solo il nodo. Dall'alto i capi di un montante sono
 * un punto solo: si spostano insieme, così resta dritto.
 */
export function trascinaNodo(s: Struttura, voci: Voce[], i: number, p: Punto, libero = false): Montata {
  const q = s.nodi[i]
  const insieme = ePiatta(s) ? [] : s.nodi.flatMap((x, n) => (n !== i && distanza(x, q) < 0.01 ? [n] : []))
  return muoviNodi(s, voci, [i, ...insieme], meno({ ...p, z: q.z }, q), libero)
}

/**
 * Sposta insieme i nodi «quali» di d (nella vista di lato due nodi uno dietro
 * l'altro si vedono come uno solo, e si muovono insieme). Vale quello che è
 * scritto per «trascinaNodo».
 */
export function muoviNodi(s: Struttura, voci: Voce[], quali: readonly number[], d: Passa, libero = false): Montata {
  const mosso = (n: Nodo, v: Passa) => (zeta(v) ? { ...n, x: n.x + v.x, y: n.y + v.y, z: zeta(n) + zeta(v) } : { ...n, x: n.x + v.x, y: n.y + v.y })
  const voce = trova(voci, s.voce)
  const inAlto = zeta(d) !== 0 || !ePiatta(s)
  const aPosto = (x: Struttura) => (inAlto ? accordaSezioni(conBase(x, voce, profilo(s, voce).base)) : x)
  let st: Struttura = { ...s, nodi: s.nodi.map((q, n) => (quali.includes(n) ? mosso(q, d) : q)), modello: null }
  if (!libero && ((eRing(s) && aSquadra(s)) || conMontanti(s))) {
    const assi = terna(s)
    // chi è legato al nodo da lati di traverso a una direzione si sposta con lui lungo quella
    // (un anello in piano invece, alzato da una parte, si inclina)
    const passi = assi.map((u) => {
      const g = gruppi(s.nodi.length)
      const fermi = Math.abs(zeta(u)) > 0.7 && !s.lati.some((_, j) => storto(direzione(s, j), u) < 0.02)
      if (!fermi) s.lati.forEach((l, j) => {
        if (Math.abs(scalare(direzione(s, j), u)) < 0.02) g.unisci(l.a, l.b)
      })
      const con = new Set(quali.map((i) => g.radice(i)))
      const k = scalare(d, u)
      const legato = s.nodi.map((_, n) => con.has(g.radice(n)))
      // un portale tirato di traverso non si sposta tutto: gira (o si piega) da quella parte
      const tutti = !eRing(s) && s.lati.every((l) => legato[l.a] && legato[l.b])
      return { v: { x: k * u.x, y: k * u.y, z: k * zeta(u) }, legato: tutti ? s.nodi.map((_, n) => quali.includes(n)) : legato }
    })
    st = { ...s, nodi: s.nodi.map((q, n) => passi.reduce((p, x) => (x.legato[n] ? mosso(p, x.v) : p), q)) }
    // un lato non si ribalta e non sparisce
    if (s.lati.some((l, j) => scalare(meno(st.nodi[l.b], st.nodi[l.a]), direzione(s, j)) < Math.min(0.6, lontani(s.nodi[l.a], s.nodi[l.b]) - 1e-6))) return { struttura: s, mappa: uguale, chiude: true }
  }
  if (!montabile(s, voci)) return { struttura: { ...aPosto(st), modello: null }, mappa: uguale, chiude: true }
  // resta fermo il nodo più lontano da quello che si trascina
  const i = quali[0]
  const ancora = s.nodi.reduce((best, q, n) => (lontani(q, s.nodi[i]) > lontani(s.nodi[best], s.nodi[i]) ? n : best), 0)
  const r = monta(aPosto(st), voci, { ancora })
  return { ...r, struttura: eRing(s) && !inAlto ? conModello(r.struttura, s) : { ...r.struttura, modello: null } }
}

export type Posto = Dove & { p: Punto; /** angolo o punta (falso = tra due pezzi) */ nodo: boolean; occupato: boolean }

/** Dove può andare una torre: angoli e punte, e le giunzioni tra due pezzi */
export function postiTorre(s: Struttura, voci: Voce[]): Posto[] {
  const ing = ingombri(s, voci)
  const L = latiStruttura(s)
  const torri = new Set(s.sostegni.filter((x) => eTorre(voci, x)).map((x) => nodoSostegno(s, x)))
  const alto = profilo(s, trova(voci, s.voce))
  const nodi = s.nodi.flatMap((p, n): Posto[] => {
    // sotto il piede di un montante non ci sta una torre
    if (!alto.piatta && alto.nodo(n) < 0.3) return []
    const lato = s.lati.findIndex((l) => l.a === n || l.b === n)
    return lato < 0 ? [] : [{ p, nodo: true, lato, t: s.lati[lato].a === n ? 0 : 1, occupato: torri.has(n) }]
  })
  const tra = s.lati.flatMap((l, i) =>
    l.pezzi && l.curva === 0 && Math.abs(direzione(s, i).z) < 0.0175 ? giunzioniDi(l.pezzi).map((x): Posto => ({ p: puntoA(s, ing, i, x), nodo: false, lato: i, t: (x + ing.a[i]) / L[i].lunghezza, occupato: false })) : [],
  )
  return [...nodi, ...tra]
}

/**
 * Traverso tra due punti della struttura: parte e arriva su un cubo. Se un punto
 * cade a metà lato va sulla giunzione più vicina e il cubo nasce lì (e di
 * fronte, se serve a chiudere l'anello: di solito è proprio l'altro capo).
 */
export function mettiTraverso(s: Struttura, voci: Voce[], da: Dove, a: Dove): (Montata & { /** da un cubo all'altro */ metri: number }) | Errore {
  const m = monta(s, voci)
  let st = m.struttura
  let mappa = m.mappa
  let chiude = m.chiude
  const suCubo = (punto: Dove): number | string => {
    const p = mappa(punto.lato, punto.t)
    if (!p) return 'Qui il traverso non va'
    const n = nodoSostegno(st, p)
    if (n !== null) return n
    const l = st.lati[p.lato]
    if (l.curva !== 0 || !l.pezzi) return 'Il traverso parte da un lato dritto'
    const x = p.t * latiStruttura(st)[p.lato].lunghezza - ingombri(st, voci).a[p.lato]
    // vicino a un cubo che c'è già (anche appena nato di fronte): quello
    if (x < 0.3) return l.a
    if (x > somma(l.pezzi) - 0.3) return l.b
    const g = giunzioniDi(l.pezzi)
    if (!g.length) return `Qui c’è un pezzo unico da ${fmt.format(l.pezzi[0])} m: il traverso va tra due pezzi`
    const r = inserisciCubo(st, voci, p.lato, piuVicina(g, x) + 1)
    st = r.struttura
    mappa = poi(mappa, r.mappa)
    chiude = chiude && r.chiude
    return r.nodo
  }
  const n1 = suCubo(da)
  if (typeof n1 === 'string') return { errore: n1 }
  // dritto di fronte al primo, se il secondo punto è lì vicino: un traverso sta a squadra
  const p2 = mappa(a.lato, a.t)
  const q2 = p2 && puntoSostegno(st, p2)
  const diFronte = q2 && st.nodi.reduce<number | null>((best, p, n) => {
    if (n === n1 || distanza(p, q2) > 1.6 || !st.lati.some((l, i) => (l.a === n1 || l.b === n1) && l.curva === 0 && Math.abs(scalare(direzione(st, i), versore(meno(p, st.nodi[n1])))) < 0.01)) return best
    return best === null || distanza(p, q2) < distanza(st.nodi[best], q2) ? n : best
  }, null)
  const n2 = diFronte ?? suCubo(a)
  if (typeof n2 === 'string') return { errore: n2 }
  const u = versore(meno(st.nodi[n2], st.nodi[n1]))
  const sopra = st.lati.some((l, i) => (l.a === n1 || l.b === n1) && l.curva === 0 && scalare(uscendo(st, i, n1), u) > 0.999)
  if (n1 === n2 || sopra || lontani(st.nodi[n1], st.nodi[n2]) < 0.3) return { errore: 'Qui il traverso non va: scegli un punto su un altro lato' }
  const len = lunghezzeDritte(trova(voci, st.voce))
  const metri = lontani(st.nodi[n1], st.nodi[n2])
  let con: Struttura = { ...st, lati: [...st.lati, { a: n1, b: n2, curva: 0 }], modello: null }
  if (len.length) {
    const ing = ingombri(con, voci)
    const nuovo = con.lati.length - 1
    const L = metri - ing.a[nuovo] - ing.b[nuovo]
    // se con i soli pezzi non torna è perché di fronte ci sono dei cubi: il traverso si monta uguale
    const tratti = pezziEsatti(L, len) ? [pezziVicini(L, len)] : (comeDiFronte(st, voci, metri, u) ?? [pezziVicini(L, len)])
    const nodi = [...st.nodi]
    const lati = [...st.lati]
    const voce = trova(voci, st.voce)
    const mezzo = (voce ? largoCubo(voce) : 0.29) / 2
    let x = ing.a[nuovo]
    tratti.forEach((pezzi, k) => {
      const a = k ? nodi.length - 1 : n1
      x += somma(pezzi) + (k ? mezzo : 0)
      const ultimo = k === tratti.length - 1
      if (!ultimo) {
        x += mezzo
        nodi.push(messoIn({ x: 0, y: 0 }, { x: st.nodi[n1].x + u.x * x, y: st.nodi[n1].y + u.y * x, z: zeta(st.nodi[n1]) + u.z * x }))
      }
      lati.push({ a, b: ultimo ? n2 : nodi.length - 1, curva: 0, pezzi })
    })
    con = { ...con, nodi, lati }
  }
  const r = finisci(st, voci, con, voci, fermi, n1)
  return { struttura: r.struttura, mappa: poi(mappa, r.mappa), chiude: chiude && r.chiude, metri }
}

/** I tratti di un lato parallelo lungo uguale (divisi dai suoi cubi), letti nella direzione u */
function comeDiFronte(s: Struttura, voci: Voce[], metri: number, u: Punto): number[][] | null {
  for (const f of fileStruttura(s, voci)) {
    const primo = f.voci.find((v) => v.tipo === 'pezzo')
    if (!primo || primo.tipo !== 'pezzo' || Math.abs(f.lunghezza - metri) > 0.01 || storto(direzione(s, primo.lato), u) > 0.02) continue
    const tratti: number[][] = [[]]
    f.voci.slice(1, -1).forEach((v) => (v.tipo === 'pezzo' ? tratti[tratti.length - 1].push(v.l) : tratti.push([])))
    // le file si leggono da sinistra a destra o dall'alto in basso
    const avanti = Math.abs(u.x) > 0.01 ? u.x > 0 : u.y > 0
    return avanti ? tratti : tratti.reverse().map((x) => x.reverse())
  }
  return null
}

// ---------------------------------------------------------------------
// Lati come si vedono: file di pezzi e cubi
// ---------------------------------------------------------------------

export type VoceFila =
  | { tipo: 'nodo'; nodo: number; giunto: GiuntoNodo | null; inLinea: boolean; sostegni: Sostegno[]; dove: Dove }
  | { tipo: 'pezzo'; lato: number; k: number; l: number; /** dopo c'è un altro pezzo: lì può andare una torre */ torreDopo: Dove | null }
export type Fila = { nome: string; lunghezza: number; voci: VoceFila[] }

/**
 * I lati dritti, ognuno con i suoi pezzi e cubi in ordine: i tratti in linea
 * (divisi da un cubo) sono una fila sola. Il nome dice dove sta sulla pianta.
 */
export function fileStruttura(s: Struttura, voci: Voce[]): Fila[] {
  const g = giunti(s, trova(voci, s.voce), voci)
  const ing = ingombri(s, voci)
  const L = latiStruttura(s)
  const centro = centroStruttura(s)
  const visti = new Set<number>()
  // il lato finisce a metà di un altro lato, che prosegue dritto
  const poggia = (n: number, i: number) => {
    const k = s.lati.flatMap((l, j) => (j !== i && (l.a === n || l.b === n) ? [j] : []))
    return k.some((p) => k.some((q) => q > p && scalare(uscendo(s, p, n), uscendo(s, q, n)) < -0.996))
  }
  const fatte: { m: Passa; d: Passa; lunghezza: number; voci: VoceFila[]; lati: number; traverso: boolean }[] = []
  s.lati.forEach((l0, i0) => {
    if (visti.has(i0) || l0.curva !== 0 || !l0.pezzi) return
    visti.add(i0)
    // dritto = si legge da a verso b
    let fila = [{ lato: i0, dritto: true }]
    const inizio = (f: { lato: number; dritto: boolean }) => (f.dritto ? s.lati[f.lato].a : s.lati[f.lato].b)
    const fine = (f: { lato: number; dritto: boolean }) => (f.dritto ? s.lati[f.lato].b : s.lati[f.lato].a)
    const segue = (n: number, u: number) =>
      s.lati.findIndex((l, i) => !visti.has(i) && l.curva === 0 && l.pezzi && (l.a === n || l.b === n) && scalare(uscendo(s, i, n), uscendo(s, u, n)) < -0.996)
    for (;;) {
      const f = fila[fila.length - 1]
      const j = segue(fine(f), f.lato)
      if (j < 0) break
      visti.add(j)
      fila.push({ lato: j, dritto: s.lati[j].a === fine(f) })
    }
    for (;;) {
      const f = fila[0]
      const j = segue(inizio(f), f.lato)
      if (j < 0) break
      visti.add(j)
      fila.unshift({ lato: j, dritto: s.lati[j].b === inizio(f) })
    }
    // si legge da sinistra a destra, o dall'alto in basso; un montante da terra in su
    const v = meno(s.nodi[fine(fila[fila.length - 1])], s.nodi[inizio(fila[0])])
    if (v.x < -0.01 || (Math.abs(v.x) <= 0.01 && (v.y < -0.01 || (Math.abs(v.y) <= 0.01 && v.z < 0)))) fila = fila.reverse().map((f) => ({ ...f, dritto: !f.dritto }))
    const p1 = s.nodi[inizio(fila[0])]
    const p2 = s.nodi[fine(fila[fila.length - 1])]
    const righe: VoceFila[] = []
    const nodo = (n: number, lato: number, dentro: boolean) =>
      righe.push({ tipo: 'nodo', nodo: n, giunto: g[n], inLinea: dentro && inLinea(s, n) !== null, sostegni: s.sostegni.filter((x) => nodoSostegno(s, x) === n), dove: { lato, t: s.lati[lato].a === n ? 0 : 1 } })
    nodo(inizio(fila[0]), fila[0].lato, false)
    fila.forEach((f, q) => {
      const l = s.lati[f.lato]
      const p = l.pezzi!
      for (let j = 0; j < p.length; j++) {
        const k = f.dritto ? j : p.length - 1 - j
        const x = somma(p.slice(0, f.dritto ? k + 1 : k))
        righe.push({ tipo: 'pezzo', lato: f.lato, k, l: p[k], torreDopo: j < p.length - 1 ? { lato: f.lato, t: (x + ing.a[f.lato]) / L[f.lato].lunghezza } : null })
      }
      nodo(fine(f), f.lato, q < fila.length - 1)
    })
    fatte.push({ m: { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2, z: (zeta(p1) + zeta(p2)) / 2 }, d: versore(meno(p2, p1)), lunghezza: fila.reduce((t, f) => t + L[f.lato].lunghezza, 0), voci: righe, lati: fila.length, traverso: poggia(inizio(fila[0]), fila[0].lato) && poggia(fine(fila[fila.length - 1]), fila[fila.length - 1].lato) })
  })
  if (fatte.length === 1 && fatte[0].lati === s.lati.length) return [{ nome: 'Americana', lunghezza: fatte[0].lunghezza, voci: fatte[0].voci }]
  const nomi = ['Lato in alto', 'Lato in basso', 'Lato a sinistra', 'Lato a destra', 'Traverso', 'Lato', 'Traversa in alto', 'Traversa in basso', 'Tratto in pendenza', 'Montante']
  const zz = s.nodi.map(zeta)
  const meta = (Math.min(...zz) + Math.max(...zz)) / 2
  // tutta in un piano verticale (un portale, un arco): da sopra è una linea
  const { profondita } = misureStruttura(s)
  const tipo = (f: (typeof fatte)[number]) => {
    if (Math.abs(zeta(f.d)) > 0.99) return 9
    if (Math.abs(zeta(f.d)) > 0.02) return 8
    if (f.traverso) return 4
    if (profondita < 0.05 && Math.max(...zz) > 0.3) return zeta(f.m) > meta ? 6 : 7
    const dx = f.m.x - centro.x
    const dy = f.m.y - centro.y
    if (Math.abs(f.d.y) < 0.1) return dy < -0.3 ? 0 : dy > 0.3 ? 1 : 4
    if (Math.abs(f.d.x) < 0.1) return dx < -0.3 ? 2 : dx > 0.3 ? 3 : 4
    return 5
  }
  const conTipo = fatte.map((f) => ({ ...f, o: tipo(f) })).sort((a, b) => a.o - b.o)
  return conTipo.map((f, i) => {
    const tanti = conTipo.filter((x) => x.o === f.o).length > 1
    const n = conTipo.slice(0, i + 1).filter((x) => x.o === f.o).length
    return { nome: tanti ? `${nomi[f.o]} ${n}` : nomi[f.o], lunghezza: f.lunghezza, voci: f.voci }
  })
}

/** I pezzi e i cubi tornano già con il disegno? */
export function eMontata(s: Struttura, voci: Voce[]): boolean {
  if (!montabile(s, voci)) return true
  const ing = ingombri(s, voci)
  const L = latiStruttura(s)
  if (s.sostegni.some((x) => eTorre(voci, x) && nodoSostegno(s, x) === null && s.lati[x.lato].curva === 0)) return false
  return s.lati.every((l, i) => l.curva !== 0 || (!!l.pezzi && Math.abs(somma(l.pezzi) + ing.a[i] + ing.b[i] - L[i].lunghezza) < 0.012))
}

/**
 * La struttura con i pezzi segnati su ogni lato, se tornano senza spostare
 * niente (anche nei disegni di prima, che non li avevano). Null = le misure non
 * vengono con i pezzi: va sistemata con «monta», e allora qualcosa si sposta.
 */
export function pronta(s: Struttura, voci: Voce[]): Struttura | null {
  if (eMontata(s, voci)) return s
  if (s.sostegni.some((x) => eTorre(voci, x) && nodoSostegno(s, x) === null)) return null
  const r = monta(s, voci)
  return r.chiude && r.struttura.nodi.length === s.nodi.length && r.struttura.nodi.every((p, i) => lontani(p, s.nodi[i]) < 0.02) && Math.abs(r.struttura.quota - s.quota) < 0.02 ? r.struttura : null
}

// ---------------------------------------------------------------------
// Cambi che passano da qui per restare montati
// ---------------------------------------------------------------------

/**
 * Cambia i giunti (scelti a mano, corretti, o con la sezione girata): i pezzi
 * dritti restano quelli, si spostano gli angoli. Se così non si chiude si
 * rifanno anche i lati.
 */
export function cambiaGiunti(s: Struttura, voci: Voce[], cambia: (s: Struttura) => Struttura): Montata {
  const m = monta(s, voci)
  if (m.chiude && montabile(s, voci)) {
    const r = finisci(m.struttura, voci, cambia(m.struttura), voci, fermi, 0)
    if (r.chiude) return { ...r, struttura: conModello(r.struttura, m.struttura), mappa: poi(m.mappa, r.mappa) }
  }
  return rimonta(cambia(s), voci)
}

/** Dopo un cambio di forma fatto a mano (punto tolto, curva, anello chiuso o aperto) si rimonta con i pezzi veri */
export function rimonta(dopo: Struttura, voci: Voce[], mappa: MappaLati = uguale, opz: { disegnata?: boolean } = {}): Montata {
  const r = monta(dopo, voci, opz)
  return { ...r, mappa: poi(mappa, r.mappa) }
}

/** Sostegni di quel tipo rimessi dove li consiglia la campata (i numeri restano) */
export function rimettiSostegni(doc: Documento, s: Struttura, tipo: Voce): Montata {
  const vecchi = s.sostegni.filter((x) => x.voce === tipo.id)
  const t = togliSostegni(s, doc.voci, new Set(vecchi.map((x) => x.id)))
  const nuovi = sostegniConsigliati(doc, { ...t.struttura, sostegni: vecchi.map((x) => ({ ...x, lato: 0, t: 0 })) }, tipo).sostegni
  const r = aggiungiSostegni(t.struttura, doc.voci, nuovi)
  return { ...r, mappa: poi(t.mappa, r.mappa) }
}

/** La struttura con un altro tipo d'americana: stessi pezzi se ci sono anche lì, con i suoi giunti */
export function conAmericana(s: Struttura, voci: Voce[], nuova: Voce): Montata {
  const prima = trova(voci, s.voce)
  return monta({ ...s, voce: nuova.id }, voci, { vociPrima: prima ? voci.map((v) => (v.id === nuova.id ? { ...prima, id: nuova.id } : v)) : voci })
}

/** Dopo aver cambiato un tipo d'americana (sezione, pezzi, giunti): le strutture fatte con lui si rimontano */
export function rimontaTipo(prima: Documento, dopo: Documento, id: string): Documento {
  const a = trova(prima.voci, id)
  const b = trova(dopo.voci, id)
  if (!a || !b || b.simbolo !== 'americana') return dopo
  const conta = (v: Voce) => JSON.stringify([v.larghezza, v.giunto, v.braccio, v.cubo?.id, v.angolo?.id, v.pezzi.map((p) => [p.lunghezza, p.raggio]), v.serie])
  if (conta(a) === conta(b)) return dopo
  return dopo.elementi.reduce((d, e) => {
    // disegni vecchi con le misure fatte a mano: si sistemano solo quando lo si chiede
    if (e.tipo !== 'struttura' || e.voce !== id || !pronta(e, prima.voci)) return d
    const r = monta(e, dopo.voci, { vociPrima: prima.voci })
    return trasforma(d, e, r.struttura, r.mappa)
  }, dopo)
}

/** Toglie un tipo: se è una torre vanno via anche i cubi che servivano solo a lei */
export function togliTipo(doc: Documento, id: string): Documento {
  const senza = doc.elementi.reduce((d, e) => {
    const via = e.tipo === 'struttura' && e.voce !== id ? e.sostegni.filter((x) => x.voce === id).map((x) => x.id) : []
    if (e.tipo !== 'struttura' || !via.length || !pronta(e, doc.voci)) return d
    const r = togliSostegni(e, doc.voci, new Set(via))
    return trasforma(d, e, r.struttura, r.mappa)
  }, doc)
  return eliminaVoce(senza, id)
}

/** Scala del disegno: muri e zone si ingrandiscono, le strutture montate a pezzi si spostano e restano come sono */
export function scalaDisegno(doc: Documento, k: number): Documento {
  const d = applicaScala(doc, k)
  const giusti = new Map<string, Elemento>()
  for (const e of doc.elementi) {
    if (e.tipo !== 'struttura' || !e.lati.some((l) => l.pezzi)) continue
    const c = centroStruttura(e)
    const spostata = spostaStruttura(e, c.x * k - c.x, c.y * k - c.y)
    const t = trasforma(doc, e, spostata)
    for (const a of appesiA(doc, e)) giusti.set(a.id, t.elementi.find((x) => x.id === a.id)!)
    giusti.set(e.id, spostata)
  }
  return giusti.size ? { ...d, elementi: d.elementi.map((e) => giusti.get(e.id) ?? e) } : d
}

/** Arrivi di un traverso che parte da «primo»: i punti dritti di fronte, sugli altri lati */
export function arriviTraverso(s: Struttura, primo: Punto): Posto[] {
  // si guarda dall'alto: il punto toccato non ha un'altezza
  const daSopra = (i: number) => {
    const d = direzione(s, i)
    return versore({ x: d.x, y: d.y })
  }
  // i lati su cui sta il punto di partenza: lungo quelli non si va
  const suoi = s.lati.flatMap((_, i) => (latiStruttura(s)[i].proietta(primo).d < 0.02 ? [daSopra(i)] : []))
  return s.lati.flatMap((l, i): Posto[] => {
    const a = s.nodi[l.a]
    const L = distanza(a, s.nodi[l.b])
    if (l.curva !== 0 || L < 0.3) return []
    const d = daSopra(i)
    const v = meno(primo, { x: a.x, y: a.y })
    const x = scalare(v, d)
    if (storto(v, d) < 0.3 || x < -0.02 || x > L + 0.02) return []
    const t = Math.min(1, Math.max(0, x / L))
    const p = { x: a.x + d.x * t * L, y: a.y + d.y * t * L }
    if (suoi.some((u) => storto(meno(p, primo), u) < 0.3)) return []
    return [{ lato: i, t, p, nodo: t < 1e-3 || t > 1 - 1e-3, occupato: false }]
  })
}

/** Il posto per una torre (o un traverso) più vicino a q; null se la struttura non è montata a pezzi */
export function postoVicino(s: Struttura, voci: Voce[], q: Punto): Posto | null {
  const p0 = montabile(s, voci) ? pronta(s, voci) : null
  if (!p0) return null
  return postiTorre(p0, voci).reduce<Posto | null>((best, p) => (!best || distanza(p.p, q) < distanza(best.p, q) ? p : best), null)
}
