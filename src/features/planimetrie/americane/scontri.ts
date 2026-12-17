import { cimaTorre, duplicaStruttura, puntoSostegno } from '../allestimento'
import { trovaVoce, type Apparecchio, type Documento, type Struttura, type Voce } from '../modello'
import { latiStruttura } from './asse'
import { profilo, sezioneDi } from './quote'
import { lungo, meno, per, piu, scalare, SU, vettoriale, type V3 } from './spazio'

/**
 * Due americane non possono occupare lo stesso posto. Ogni lato (e ogni torre in
 * americana) è una fila di scatole grandi come la sezione; se due scatole entrano
 * una nell'altra è uno scontro. Appoggiarsi va bene: conta da 1,5 cm in su.
 */
const AGIO = 0.015
/** Un arco si segue a tratti dritti di circa 5° */
const PASSO = Math.PI / 36

type Scatola = { c: V3; u: readonly [V3, V3, V3]; m: V3; r: number }
/** Un lato (con i suoi due nodi) o una torre (senza nodi) */
type Corpo = { di: string; nodi: readonly [number, number] | null; scatole: Scatola[]; min: V3; max: V3 }
type Solido = Struttura | Apparecchio

const scatola = (c: V3, u: readonly [V3, V3, V3], m: V3): Scatola => ({ c, u, m, r: lungo(m) })

function corpo(di: string, nodi: Corpo['nodi'], scatole: Scatola[]): Corpo {
  const min: [number, number, number] = [Infinity, Infinity, Infinity]
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity]
  for (const s of scatole) {
    for (const k of [0, 1, 2] as const) {
      const h = s.m[0] * Math.abs(s.u[0][k]) + s.m[1] * Math.abs(s.u[1][k]) + s.m[2] * Math.abs(s.u[2][k])
      min[k] = Math.min(min[k], s.c[k] - h)
      max[k] = Math.max(max[k], s.c[k] + h)
    }
  }
  return { di, nodi, scatole, min, max }
}

function scatolaTorre(x: number, y: number, gradi: number, largo: number, da: number, a: number): Scatola {
  const g = (-gradi * Math.PI) / 180
  const u: V3 = [Math.cos(g), Math.sin(g), 0]
  return scatola([x, -y, (da + a) / 2], [u, [-u[1], u[0], 0], SU], [largo / 2, largo / 2, (a - da) / 2])
}

function corpiDi(e: Solido, voci: Voce[]): Corpo[] {
  const voce = voci.find((v) => v.id === e.voce) ?? null
  if (e.tipo === 'apparecchio') return [corpo(e.id, null, [scatolaTorre(e.x, e.y, e.rotazione, e.larghezza, e.quota, e.quota + e.alto)])]
  const sez = sezioneDi(voce)
  // quanto occupa la sezione di traverso e in altezza, rispetto al suo asse
  const [x0, x1, y0, y1] = [
    Math.min(...sez.correnti.map((c) => c.x - c.diametro / 2)),
    Math.max(...sez.correnti.map((c) => c.x + c.diametro / 2)),
    Math.min(...sez.correnti.map((c) => c.y - c.diametro / 2)),
    Math.max(...sez.correnti.map((c) => c.y + c.diametro / 2)),
  ]
  const p = profilo(e, voce)
  const r = latiStruttura(e).map((l) => {
    const n = l.curva ? Math.max(1, Math.ceil(l.lunghezza / l.raggio / PASSO)) : 1
    const punto = (t: number): V3 => {
      const q = l.p(t)
      return [q[0], q[1], p.base + l.z(t)]
    }
    const scatole = Array.from({ length: n }, (_, i) => {
      const [a, b] = [punto(i / n), punto((i + 1) / n)]
      const v = meno(b, a)
      const L = lungo(v)
      const d = L < 1e-6 ? l.d((i + 0.5) / n) : per(v, 1 / L)
      const su = l.su((i + 0.5) / n)
      const destra = vettoriale(d, su)
      const c = piu(per(piu(a, b), 0.5), piu(per(destra, (x0 + x1) / 2), per(su, (y0 + y1) / 2)))
      return scatola(c, [d, destra, su], [L / 2, (x1 - x0) / 2, (y1 - y0) / 2])
    })
    return corpo(e.id, [e.lati[l.i].a, e.lati[l.i].b], scatole)
  })
  for (const x of e.sostegni) {
    const t = voci.find((v) => v.id === x.voce)
    const l = latiStruttura(e)[x.lato]
    if (t?.simbolo !== 'torre' || !l) continue
    const q = puntoSostegno(e, x)
    r.push(corpo(e.id, null, [scatolaTorre(q.x, q.y, l.direzione(x.t), t.larghezza, 0, cimaTorre(e, voci, x))]))
  }
  return r
}

const fatti = new WeakMap<Solido, { voci: Voce[]; r: Corpo[] }>()
function corpi(e: Solido, voci: Voce[]): Corpo[] {
  const f = fatti.get(e)
  if (f?.voci === voci) return f.r
  const r = corpiDi(e, voci)
  fatti.set(e, { voci, r })
  return r
}

/** Le due scatole entrano una nell'altra più del dovuto? */
function dentro(a: Scatola, b: Scatola): boolean {
  const v = meno(b.c, a.c)
  if (lungo(v) > a.r + b.r) return false
  const separa = (n: V3) => {
    const l = lungo(n)
    if (l < 1e-6) return false
    const largo = (s: Scatola) => s.m[0] * Math.abs(scalare(s.u[0], n)) + s.m[1] * Math.abs(scalare(s.u[1], n)) + s.m[2] * Math.abs(scalare(s.u[2], n))
    return (largo(a) + largo(b) - Math.abs(scalare(v, n))) / l <= AGIO
  }
  return !a.u.some(separa) && !b.u.some(separa) && !a.u.some((x) => b.u.some((y) => separa(vettoriale(x, y))))
}

function siToccano(a: Corpo, b: Corpo): boolean {
  for (const k of [0, 1, 2] as const) if (a.min[k] > b.max[k] || b.min[k] > a.max[k]) return false
  return a.scatole.some((x) => b.scatole.some((y) => dentro(x, y)))
}

/** Quante volte i lati di una struttura si attraversano senza un giunto */
function inSeStessa(s: Struttura, voci: Voce[]): number {
  const c = corpi(s, voci).filter((x) => x.nodi)
  const larga = trovaLarga(s, voci)
  const l = latiStruttura(s)
  /** uniti da un nodo, o da un pezzetto più corto del loro spessore */
  const uniti = (a: Corpo, b: Corpo) =>
    a.nodi!.some((n) => b.nodi!.includes(n)) || s.lati.some((x, i) => l[i].lunghezza < larga * 2 && ((a.nodi!.includes(x.a) && b.nodi!.includes(x.b)) || (a.nodi!.includes(x.b) && b.nodi!.includes(x.a))))
  let n = 0
  for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) if (siToccano(c[i], c[j]) && !uniti(c[i], c[j])) n++
  return n
}
const trovaLarga = (s: Struttura, voci: Voce[]) => voci.find((v) => v.id === s.voce)?.larghezza ?? 0.29

const solidi = (doc: Documento): Solido[] =>
  doc.elementi.filter((e): e is Solido => (e.tipo === 'struttura' && e.lati.length > 0) || (e.tipo === 'apparecchio' && trovaVoce(doc, e.voce)?.simbolo === 'torre'))

export type Scontro = { a: Solido; b: Solido }

const coppia = (x: Solido, y: Solido, vx: Voce[], vy: Voce[] = vx) => corpi(x, vx).some((p) => corpi(y, vy).some((q) => siToccano(p, q)))

/** Con chi si scontra l'elemento «id» (lui stesso = si attraversa da solo) */
export function scontriDi(doc: Documento, id: string): Solido[] {
  const tutti = solidi(doc)
  const io = tutti.find((e) => e.id === id)
  if (!io) return []
  return tutti.filter((e) => (e === io ? io.tipo === 'struttura' && inSeStessa(io, doc.voci) > 0 : coppia(io, e, doc.voci)))
}

/**
 * Il primo scontro che nasce passando da «prima» a «dopo» (null = si può fare).
 * Quelli che c'erano già non fermano: serve per sistemare i disegni vecchi.
 */
export function scontroNuovo(prima: Documento, dopo: Documento): Scontro | null {
  if (prima === dopo || (prima.elementi === dopo.elementi && prima.voci === dopo.voci)) return null
  const era = new Map(prima.elementi.map((e) => [e.id, e]))
  const tutti = solidi(dopo)
  const cambiati = tutti.filter((e) => era.get(e.id) !== e || (prima.voci !== dopo.voci && (e.tipo === 'struttura' || trovaVoce(prima, e.voce) !== trovaVoce(dopo, e.voce))))
  if (!cambiati.length) return null
  const visti = new Set<Solido>()
  const primaDi = (e: Solido) => {
    const x = era.get(e.id)
    return x?.tipo === 'struttura' || x?.tipo === 'apparecchio' ? x : null
  }
  for (const a of cambiati) {
    visti.add(a)
    const a0 = primaDi(a)
    if (a.tipo === 'struttura') {
      const n = inSeStessa(a, dopo.voci)
      if (n && n > (a0?.tipo === 'struttura' ? inSeStessa(a0, prima.voci) : 0)) return { a, b: a }
    }
    for (const b of tutti) {
      if (visti.has(b) || !coppia(a, b, dopo.voci)) continue
      const b0 = primaDi(b)
      if (!a0 || !b0 || !coppia(a0, b0, prima.voci)) return { a, b }
    }
  }
  return null
}

const nome = (e: Solido, doc: Documento) => (e.tipo === 'struttura' ? `${e.nome}${e.nascosta ? ' (nascosta)' : ''}` : `la torre ${trovaVoce(doc, e.voce)?.sigla ?? ''}.${e.numero}`)

/** «Ring 2 passerebbe dentro Ring 1» */
export const testoScontro = ({ a, b }: Scontro, doc: Documento) => (a.id === b.id ? `${nome(a, doc)} passerebbe dentro sé stessa` : `${nome(a, doc)} passerebbe dentro ${nome(b, doc)}`).replace(/^l/, 'L')

/** Cosa fare per evitarlo */
export const consiglioScontro = ({ a, b }: Scontro) =>
  a.id === b.id ? 'Per unire due lati usa «Aggiungi traverso», che mette il giunto.' : 'Mettila più in alto, più in basso o più in là.'

/** «Passa dentro Ring 1 e Americana 2» per uno scontro che c'è già */
export function testoScontri(con: Solido[], s: Struttura, doc: Documento): string {
  const nomi = con.map((e) => (e.id === s.id ? 'sé stessa' : nome(e, doc)))
  return `Passa dentro ${nomi.length > 1 ? `${nomi.slice(0, -1).join(', ')} e ${nomi[nomi.length - 1]}` : nomi[0]}`
}

/**
 * L'altezza più vicina a cui la struttura non passa dentro le altre: prima verso
 * l'alto, poi verso il basso, a passi di 5 cm e fino a 2 m. Null = cambiare altezza non basta.
 */
export function quotaLibera(doc: Documento, s: Struttura): number | null {
  if (inSeStessa(s, doc.voci)) return null
  const altri = solidi(doc).filter((e) => e.id !== s.id)
  const va = (quota: number) => {
    const x = { ...s, quota }
    return !altri.some((e) => coppia(x, e, doc.voci))
  }
  if (va(s.quota)) return s.quota
  const passo = Math.floor(s.quota * 20 + 1e-6)
  for (let i = 1; i <= 40; i++) if (va((passo + i) / 20)) return (passo + i) / 20
  for (let i = 1; i <= 40 && passo - i >= 40; i++) if (va((passo - i) / 20)) return (passo - i) / 20
  return null
}

/** La copia della struttura, appena più in là o, se lì ci passerebbe dentro, nel primo posto libero accanto */
export function copiaLibera(doc: Documento, s: Struttura): ReturnType<typeof duplicaStruttura> {
  const punti = latiStruttura(s).flatMap((l) => l.punti())
  const largo = (v: number[]) => Math.ceil(Math.max(...v) - Math.min(...v) + 1)
  const [l, h] = [largo(punti.map((p) => p.x)), largo(punti.map((p) => p.y))]
  const posti = [{ x: 1, y: 1 }]
  for (let n = 1; n <= 20; n++) posti.push({ x: l * n, y: 0 }, { x: 0, y: h * n }, { x: -l * n, y: 0 }, { x: 0, y: -h * n })
  for (const d of posti) {
    const r = duplicaStruttura(doc, s, d)
    if (!scontroNuovo(doc, r.doc)) return r
  }
  return duplicaStruttura(doc, s)
}
