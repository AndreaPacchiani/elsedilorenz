import { centroStruttura, eRing, latiStruttura, ruotaStruttura, spostaNodo, spostaStruttura } from './allestimento'
import { arredo, misuraArredo } from './arredi'
import { accosta, accostaPunto, angoloRetto, assi, bordi, centroForma, dritto, eChiusa, lato, quantiLati, scarto, spingiLato, spostaParete, trascinaAngolo, trasformaParete, type Bordi, type Cambiata } from './stanze'
import {
  APERTURE,
  distanza,
  eOggetto,
  ePoligonale,
  eRuotabile,
  gradi,
  proiezioneSegmento,
  riquadro,
  ruota,
  type Poligonale,
  type Documento,
  type Elemento,
  type Nodo,
  type Oggetto,
  type Punto,
} from './modello'

/**
 * Aggancio dei punti (griglia, vertici, angoli a 45°, muri) e maniglie per
 * modificare gli elementi. Funzioni pure: nessuno stato dell'editor.
 * k = pixel dello schermo per metro (zoom attuale).
 */

const PASSI = [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100]

/** Passo della griglia: il più fine con le linee ad almeno 14 px. Le linee forti cadono sui metri tondi */
export function passoGriglia(k: number): { passo: number; forte: number } {
  const passo = PASSI.find((p) => p * k >= 14) ?? PASSI[PASSI.length - 1]
  const forte = passo < 1 ? 1 : passo < 10 ? 10 : passo < 100 ? 100 : 1000
  return { passo, forte }
}

export const arrotonda = (v: number, passo: number) => Math.round(v / passo) * passo

export type Guida = 'vertice' | 'angolo' | 'griglia' | 'muro' | null

type OpzioniAggancio = {
  k: number
  griglia: boolean
  /** punto da cui parte il segmento in disegno (per tenerlo dritto) */
  da?: Punto | null
  /** punto prima di «da»: il tratto nuovo si tiene anche a squadra con quello di prima */
  prima?: Punto | null
  /** angoli tra un lato e l'altro che i pezzi fanno davvero (45, 60, 90, 120…) */
  angoli?: number[]
  /** linee a cui allinearsi (assi dei muri) */
  linee?: Bordi
  /** niente aiuti (Maiusc): il punto va dove lo si mette */
  libero?: boolean
  /** elemento da non considerare (quello che si sta modificando) */
  escludi?: string
  /** punti in più da agganciare (es. quelli del disegno in corso) */
  extra?: Punto[]
  /** vertici solo di questo livello (più i muri) */
  livello?: Elemento['livello']
}

/** Vertici a cui ci si può agganciare (solo quelli del livello, se indicato) */
export function vertici(doc: Documento, escludi?: string, livello?: Elemento['livello']): Punto[] {
  const v: Punto[] = []
  for (const e of doc.elementi) {
    if (e.id === escludi) continue
    if (livello && e.livello !== livello && e.tipo !== 'parete') continue
    if (ePoligonale(e)) v.push(...e.punti)
    else if (e.tipo === 'quota') v.push(e.a, e.b)
    else if (e.tipo === 'struttura' && !e.nascosta) v.push(...e.nodi)
    // una fila di transenne continua da dove finisce l'altra
    else if (eOggetto(e) && arredo(e)?.uso === 'riga') v.push(...capi(e))
  }
  return v
}

/** I due capi di una fila di pezzi (transenne, bancone…) */
export function capi(o: Oggetto): [Punto, Punto] {
  return [ruota({ x: o.x - o.larghezza / 2, y: o.y }, o, o.rotazione), ruota({ x: o.x + o.larghezza / 2, y: o.y }, o, o.rotazione)]
}

/** Fila di pezzi da a a b: quanti ne servono per arrivarci, girata in quella direzione */
export function filaTra(o: Oggetto, a: Punto, b: Punto): Oggetto {
  const id = arredo(o)?.id
  const l = distanza(a, b)
  if (!id || l < 1e-6) return o
  const m = misuraArredo(id, l, o.profondita)
  const u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }
  return { ...o, ...m, x: a.x + (u.x * m.larghezza) / 2, y: a.y + (u.y * m.larghezza) / 2, rotazione: Math.round(gradi(Math.atan2(u.y, u.x)) * 100) / 100 }
}

const RAD = Math.PI / 180
/** Entro quanti gradi una linea diventa orizzontale o verticale (con la griglia spenta: 3) */
const TOLLERANZA_ASSE = 12
/** Da vicino conta il dito, non l'angolo: su una linea corta 12 px sono tanti gradi */
const TOLLERANZA_MASSIMA = 20

/**
 * Direzione a cui si raddrizza il tratto da «da» a p (null = resta libero).
 * Gli assi attirano più dei 45° e della squadra col tratto di prima.
 */
function direzioneDritta(p: Punto, o: OpzioniAggancio & { da: Punto }): Punto | null {
  const { da, prima } = o
  const l = distanza(da, p)
  if (l < 1e-9) return null
  const ang = Math.atan2(p.y - da.y, p.x - da.x)
  const corta = Math.asin(Math.min(1, 12 / (l * o.k))) / RAD
  const asse = o.griglia ? Math.min(TOLLERANZA_MASSIMA, Math.max(TOLLERANZA_ASSE, corta)) : 3
  const altre = o.griglia ? 6 : 3
  const prove = Array.from({ length: 8 }, (_, i) => ({ a: i * 45, tol: i % 2 ? altre : asse }))
  if (prima && distanza(prima, da) > 1e-6) {
    const g = Math.atan2(da.y - prima.y, da.x - prima.x) / RAD
    for (const x of [0, 90, 180, 270]) prove.push({ a: g + x, tol: altre })
    // g va avanti: due lati a 120° tra loro vogliono dire girare di 60°
    for (const x of o.angoli ?? []) prove.push({ a: g + 180 - x, tol: altre }, { a: g - 180 + x, tol: altre })
  }
  let best: { a: number; voto: number } | null = null
  for (const { a, tol } of prove) {
    const d = Math.abs(Math.atan2(Math.sin(ang - a * RAD), Math.cos(ang - a * RAD))) / RAD
    if (d <= tol && (!best || d / tol < best.voto - 1e-9)) best = { a, voto: d / tol }
  }
  if (!best) return null
  // gli zeri di cos e sin non sono esatti: si ripuliscono
  const pulito = (n: number) => (Math.abs(n) < 1e-12 ? 0 : n)
  return { x: pulito(Math.cos(best.a * RAD)), y: pulito(Math.sin(best.a * RAD)) }
}

/**
 * Dove va il punto p: sui vertici, dritto rispetto a «da», in linea con gli
 * altri muri, sulla griglia. Un vertice un po' fuori asse non piega la linea:
 * si resta dritti e ci si ferma alla sua altezza.
 */
export function aggancia(doc: Documento, p: Punto, o: OpzioniAggancio): { p: Punto; guida: Guida } {
  if (o.libero) return { p, guida: null }
  const { da, linee } = o
  const u = da ? direzioneDritta(p, { ...o, da }) : null
  const primo = o.extra && o.extra.length > 2 ? o.extra[0] : null
  let migliore: Punto | null = null
  let dMin = 14 / o.k
  for (const v of [...vertici(doc, o.escludi, o.livello), ...(o.extra ?? [])]) {
    const d = distanza(p, v)
    if (d >= dMin) continue
    // di quanto è fuori dalla linea dritta (il primo punto va preso sempre: chiude la forma)
    const fuori = da && u ? Math.abs((v.x - da.x) * u.y - (v.y - da.y) * u.x) : 0
    if (fuori > 1e-6 && v !== primo) continue
    dMin = d
    migliore = v
  }
  if (migliore) return { p: { ...migliore }, guida: 'vertice' }

  const { passo } = passoGriglia(o.k)
  if (da && u) {
    const l = (p.x - da.x) * u.x + (p.y - da.y) * u.y
    let len = o.griglia ? Math.max(passo, arrotonda(l, passo)) : l
    // su un asse ci si ferma in linea con gli altri muri e con i punti già messi
    if (!u.x || !u.y) {
      const x = !u.y
      const s = scarto([x ? p.x : p.y], [...(linee ? (x ? linee.x : linee.y) : []), ...(o.extra ?? []).map((q) => (x ? q.x : q.y))], 8 / o.k)
      const fino = s === null ? 0 : (x ? (p.x + s - da.x) * u.x : (p.y + s - da.y) * u.y)
      if (fino > 1e-3) len = fino
    }
    const netto = (n: number) => Math.round(n * 1e9) / 1e9
    return { p: { x: u.x ? netto(da.x + u.x * len) : da.x, y: u.y ? netto(da.y + u.y * len) : da.y }, guida: 'angolo' }
  }
  const a = linee ? accostaPunto(p, linee, 8 / o.k) : { p, x: false, y: false }
  const asse = (v: number, preso: boolean) => (!preso && o.griglia ? arrotonda(v, passo) : v)
  return { p: { x: asse(a.p.x, a.x), y: asse(a.p.y, a.y) }, guida: a.x || a.y ? 'muro' : o.griglia ? 'griglia' : null }
}

/** Il punto trascinato torna in linea con i punti accanto, se lo è quasi */
function inLinea(q: Punto, vicini: Punto[], k: number): { x: number | null; y: number | null } {
  const r: { x: number | null; y: number | null } = { x: null, y: null }
  for (const v of vicini) {
    const dx = Math.abs(q.x - v.x)
    const dy = Math.abs(q.y - v.y)
    const entro = (d: number, lungo: number) => d < Math.max(10 / k, Math.tan(8 * RAD) * lungo) && d < lungo
    if (entro(dx, dy) && (r.x === null || dx < Math.abs(q.x - r.x))) r.x = v.x
    if (entro(dy, dx) && (r.y === null || dy < Math.abs(q.y - r.y))) r.y = v.y
  }
  return r
}

/** Muro più vicino a p (per porte, finestre, uscite e accessi) */
export function muroVicino(doc: Documento, p: Punto, k: number): { punto: Punto; angolo: number; spessore: number } | null {
  let best: { punto: Punto; angolo: number; spessore: number } | null = null
  let dMin = Math.max(0.4, 24 / k)
  for (const e of doc.elementi) {
    if (e.tipo !== 'parete') continue
    const n = e.chiusa ? e.punti.length : e.punti.length - 1
    for (let i = 0; i < n; i++) {
      const a = e.punti[i]
      const b = e.punti[(i + 1) % e.punti.length]
      const pr = proiezioneSegmento(p, a, b)
      if (pr.d < dMin) {
        dMin = pr.d
        best = { punto: pr.punto, angolo: gradi(Math.atan2(b.y - a.y, b.x - a.x)), spessore: e.spessore }
      }
    }
  }
  return best
}

/** Angolo tra -180 e 180 gradi */
export const normaleAngolo = (g: number) => ((g % 360) + 540) % 360 - 180

/** Mette un'apertura sul muro vicino (posizione, direzione e spessore); conserva il verso scelto */
export function suMuro(o: Oggetto, doc: Documento, k: number): Oggetto {
  if (!APERTURE.has(o.tipo)) return o
  const m = muroVicino(doc, o, k)
  if (!m) return o
  const capovolta = Math.abs(normaleAngolo(o.rotazione - m.angolo)) > 90
  return { ...o, x: m.punto.x, y: m.punto.y, rotazione: normaleAngolo(m.angolo + (capovolta ? 180 : 0)), profondita: m.spessore }
}

// ---------------------------------------------------------------------
// Maniglie
// ---------------------------------------------------------------------

export type Maniglia =
  | { tipo: 'vertice'; i: number; p: Punto }
  | { tipo: 'medio'; i: number; p: Punto }
  /** a metà di un muro o di una zona: lo si spinge avanti e indietro */
  | { tipo: 'lato'; i: number; p: Punto; angolo: number }
  /** tutta la stanza */
  | { tipo: 'centro'; p: Punto }
  /** bordo (o angolo) di un oggetto: l'altra parte sta ferma */
  | { tipo: 'bordo'; sx: -1 | 0 | 1; sy: -1 | 0 | 1; p: Punto }
  | { tipo: 'rotazione'; p: Punto }
  | { tipo: 'estremo'; quale: 'a' | 'b'; p: Punto }

/** Maniglie dell'elemento selezionato, in metri */
export function maniglie(e: Elemento, k: number): Maniglia[] {
  if (ePoligonale(e)) {
    // una stanza tonda ha tanti angoli: se sono fitti non si mettono le maniglie su ognuno
    const fitti = e.punti.length > 12 && quantiLati(e) > 0 && Array.from({ length: quantiLati(e) }, (_, i) => lato(e, i).l * k).some((l) => l < 40)
    const m: Maniglia[] = fitti ? [] : e.punti.map((p, i) => ({ tipo: 'vertice', i, p }))
    for (let i = 0; i < quantiLati(e) && !fitti; i++) {
      const { a, b, u, l } = lato(e, i)
      if (l * k > 56) m.push({ tipo: 'lato', i, p: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, angolo: gradi(Math.atan2(u.y, u.x)) })
    }
    if (eChiusa(e)) m.push({ tipo: 'centro', p: centroForma(e) })
    return m
  }
  if (e.tipo === 'quota') return [{ tipo: 'estremo', quale: 'a', p: e.a }, { tipo: 'estremo', quale: 'b', p: e.b }]
  if (e.tipo === 'struttura') {
    // nodi, «+» a metà dei lati e, sopra, la maniglia per ruotare tutto il blocco
    const lati = latiStruttura(e)
    // due punti uno sopra l'altro (i capi di un montante) dall'alto sono uno solo: si prende quello più in alto
    const coperto = (p: Nodo, i: number) => e.nodi.some((q, j) => j !== i && distanza(p, q) < 0.01 && ((q.z ?? 0) > (p.z ?? 0) || ((q.z ?? 0) === (p.z ?? 0) && j < i)))
    const m: Maniglia[] = e.nodi.flatMap((p, i) => (coperto(p, i) ? [] : [{ tipo: 'vertice', i, p }]))
    // un anello si allarga e si stringe dagli angoli: un punto in più lo storcerebbe
    if (!eRing(e)) for (const l of lati) if (distanza(l.a, l.b) * k > 56) m.push({ tipo: 'medio', i: l.i, p: l.punto(0.5) })
    const r = riquadro(lati.flatMap((l) => l.punti()))
    if (r) m.push({ tipo: 'rotazione', p: { x: (r.minX + r.maxX) / 2, y: r.minY - 40 / k } })
    return m
  }
  if (eOggetto(e)) {
    const c = { x: e.x, y: e.y }
    const in_ = (x: number, y: number) => ruota({ x: e.x + x, y: e.y + y }, c, e.rotazione)
    const m: Maniglia[] = [{ tipo: 'rotazione', p: in_(0, -e.profondita / 2 - 34 / k) }]
    const uso = arredo(e)?.uso
    if (uso === 'fisso') return m
    // un vano sta nel muro e una fila di transenne è profonda quanto una: si allargano solo di lato
    const soloLarghezza = APERTURE.has(e.tipo) || uso === 'riga'
    // su un oggetto piccolo le maniglie stanno un po' fuori, o coprirebbero tutto
    const w = e.larghezza / 2 + Math.max(0, 14 - (e.larghezza * k) / 4) / k
    const d = e.profondita / 2 + Math.max(0, 14 - (e.profondita * k) / 4) / k
    for (const sx of [-1, 0, 1] as const) {
      for (const sy of [-1, 0, 1] as const) {
        if ((!sx && !sy) || (soloLarghezza && sy)) continue
        // a metà bordo solo se c'è spazio tra i due angoli
        if (!soloLarghezza && ((!sx && e.larghezza * k < 70) || (!sy && e.profondita * k < 70))) continue
        m.push({ tipo: 'bordo', sx, sy, p: in_(sx * w, sy * d) })
      }
    }
    return m
  }
  // apparecchi: le misure sono quelle del tipo, si ruotano soltanto
  if (e.tipo === 'apparecchio') {
    return [{ tipo: 'rotazione', p: ruota({ x: e.x, y: e.y - Math.max(e.profondita, 12 / k) / 2 - 30 / k }, { x: e.x, y: e.y }, e.rotazione) }]
  }
  return []
}

/** Maniglia sotto il dito (distanza in pixel dello schermo) */
export function manigliaVicina(e: Elemento, p: Punto, k: number): Maniglia | null {
  let best: Maniglia | null = null
  let dMin = 22 / k
  // su un oggetto piccolo le maniglie sono vicine al centro: se il dito è
  // più vicino al centro che alla maniglia, si sposta l'oggetto
  const centro = eRuotabile(e) ? { x: e.x, y: e.y } : null
  for (const m of maniglie(e, k)) {
    const d = distanza(m.p, p)
    if ((centro && distanza(centro, p) <= d) || (m.tipo === 'centro' && d > 18 / k)) continue
    // a parità i vertici vincono sui "+"
    if (d < dMin - (m.tipo === 'medio' ? 1e-6 : 0)) {
      dMin = d
      best = m
    }
  }
  return best
}

/** Elemento modificato trascinando la maniglia fino a p (già agganciato dove serve) */
export function trascinaManiglia(e: Elemento, m: Maniglia, p: Punto, opz: { griglia: boolean; fine: boolean }): Elemento {
  if (e.tipo === 'quota' && m.tipo === 'estremo') return { ...e, [m.quale]: p }
  if (e.tipo === 'struttura' && m.tipo === 'vertice') return spostaNodo(e, m.i, p)
  if (e.tipo === 'struttura' && m.tipo === 'rotazione') {
    // ruota di quanto si è girata la maniglia attorno al centro (a scatti di 15°, o di 1° con Maiusc)
    const c = centroStruttura(e)
    const g = gradi(Math.atan2(p.y - c.y, p.x - c.x) - Math.atan2(m.p.y - c.y, m.p.x - c.x))
    const passo = opz.fine ? 1 : 15
    const delta = normaleAngolo(Math.round(g / passo) * passo)
    return delta ? ruotaStruttura(e, delta, c) : e
  }
  if (e.tipo === 'apparecchio' && m.tipo === 'rotazione') {
    const g = gradi(Math.atan2(p.y - e.y, p.x - e.x)) + 90
    return { ...e, rotazione: normaleAngolo(arrotonda(g, opz.fine ? 1 : 15)) }
  }
  if (eOggetto(e)) {
    if (m.tipo === 'rotazione') {
      const g = gradi(Math.atan2(p.y - e.y, p.x - e.x)) + 90
      return { ...e, rotazione: normaleAngolo(arrotonda(g, opz.fine ? 1 : 15)) }
    }
  }
  return e
}

type Tiro = { k: number; griglia: boolean; libero: boolean }

/** Muri e zone si muovono a misure tonde: mezzo metro da lontano, 10 cm da vicino (più fini ingrandendo) */
export const passoFine = (k: number) => (k < 40 ? 0.5 : Math.min(0.1, passoGriglia(k).passo))

/** La forma cambiata dentro il disegno: porte e finestre seguono il muro */
export function cambiaForma(doc: Documento, prima: Poligonale, r: Cambiata): Documento {
  if (prima.tipo === 'parete' && r.el.tipo === 'parete') return trasformaParete(doc, prima, r.el, r.da)
  return { ...doc, elementi: doc.elementi.map((e) => (e.id === prima.id ? r.el : e)) }
}

/** Stanza o zona con un lato, un angolo o il centro tirato fino a p */
export function tiraForma(doc: Documento, e: Poligonale, m: Maniglia, p: Punto, o: Tiro): Documento {
  const tol = 9 / o.k
  const linee = assi(doc, e.id)
  if (m.tipo === 'lato') {
    const { a, u, n } = lato(e, m.i)
    let d = (p.x - m.p.x) * n.x + (p.y - m.p.y) * n.y
    // in linea con un altro muro, o a misura tonda del muro accanto
    const x = Math.abs(u.x) < 0.005
    const v = x ? a.x + n.x * d : a.y + n.y * d
    const s = x || Math.abs(u.y) < 0.005 ? scarto([v], x ? linee.x : linee.y, tol) : null
    if (s !== null) d += s * (x ? n.x : n.y)
    else if (o.griglia) {
      const j = (m.i - 1 + e.punti.length) % e.punti.length
      const vicino = angoloRetto(e, m.i) ? lato(e, j) : null
      const verso = vicino ? Math.sign(n.x * vicino.u.x + n.y * vicino.u.y) : 1
      const era = vicino?.l ?? 0
      d = (arrotonda(era + d * verso, passoFine(o.k)) - era) * verso
    }
    return cambiaForma(doc, e, spingiLato(e, m.i, d))
  }
  if (m.tipo === 'vertice') {
    const g = aggancia(doc, p, { k: o.k, griglia: o.griglia, escludi: e.id })
    const a = accostaPunto(p, linee, tol)
    let q = g.guida === 'vertice' ? g.p : { x: a.x ? a.p.x : g.p.x, y: a.y ? a.p.y : g.p.y }
    if (!o.libero && !angoloRetto(e, m.i)) {
      // un estremo, o un angolo storto: si rimette dritto rispetto ai punti accanto
      const n = e.punti.length
      const vicini = [m.i - 1, m.i + 1].flatMap((j) => (j >= 0 && j < n ? [e.punti[j]] : eChiusa(e) ? [e.punti[(j + n) % n]] : []))
      const d = inLinea(p, vicini, o.k)
      q = { x: d.x ?? q.x, y: d.y ?? q.y }
    }
    return cambiaForma(doc, e, trascinaAngolo(e, m.i, q, o.libero))
  }
  return spostaForma(doc, e, p.x - m.p.x, p.y - m.p.y, o)
}

/** Tutta la stanza (o la zona) spostata, accostata ai muri vicini o alla griglia */
export function spostaForma(doc: Documento, e: Poligonale, dx: number, dy: number, o: { k: number; griglia: boolean }): Documento {
  const linee = assi(doc, e.id)
  const passo = passoFine(o.k)
  const asse = (d: number, valori: number[], l: number[]) => {
    const s = scarto(valori.map((v) => v + d), l, 9 / o.k)
    return s !== null ? d + s : o.griglia ? arrotonda(valori[0] + d, passo) - valori[0] : d
  }
  const x = asse(dx, e.punti.map((q) => q.x), linee.x)
  const y = asse(dy, e.punti.map((q) => q.y), linee.y)
  if (e.tipo === 'parete') return spostaParete(doc, e, x, y)
  return { ...doc, elementi: doc.elementi.map((q) => (q.id === e.id ? sposta(e, x, y) : q)) }
}

/**
 * Bordo o angolo di un oggetto tirato fino a p: il bordo opposto sta fermo. Si
 * accosta ai muri e agli altri oggetti, altrimenti va a passi di 10 cm.
 */
export function tiraBordo(doc: Documento, e: Oggetto, m: Maniglia, p: Punto, o: Tiro): Oggetto {
  if (m.tipo !== 'bordo') return e
  const c = { x: e.x, y: e.y }
  // il bordo vero (su un oggetto piccolo la maniglia sta un po' fuori) spostato quanto il dito
  const b = ruota({ x: e.x + (m.sx * e.larghezza) / 2, y: e.y + (m.sy * e.profondita) / 2 }, c, e.rotazione)
  let q = { x: b.x + p.x - m.p.x, y: b.y + p.y - m.p.y }
  let accostato = { x: false, y: false }
  if (dritto(e.rotazione) && !APERTURE.has(e.tipo)) {
    const a = accostaPunto(q, bordi(doc, new Set([e.id])), 9 / o.k)
    q = a.p
    accostato = Math.abs(Math.cos((e.rotazione * Math.PI) / 180)) > 0.5 ? a : { x: a.y, y: a.x }
  }
  const loc = ruota(q, c, -e.rotazione)
  const misura = (s: number, d: number, era: number, fermo: boolean) => (s ? Math.max(0.05, arrotonda(d * s + era / 2, o.griglia && !fermo ? 0.1 : 0.01)) : era)
  return ridimensiona(e, misura(m.sx, loc.x - e.x, e.larghezza, accostato.x), misura(m.sy, loc.y - e.y, e.profondita, accostato.y), m.sx, m.sy)
}

/** Oggetto spostato di (dx, dy): si accosta a muri e oggetti; una fila continua quella vicina */
export function spostaOggetto(doc: Documento, e: Oggetto, dx: number, dy: number, o: { k: number; griglia: boolean }): Oggetto {
  const libero = { ...e, x: e.x + dx, y: e.y + dy }
  if (arredo(e)?.uso === 'riga') {
    const punti = doc.elementi.flatMap((x) => (x.id !== e.id && eOggetto(x) && arredo(x)?.uso === 'riga' ? capi(x) : []))
    for (const c of capi(libero)) for (const q of punti) if (distanza(c, q) < 12 / o.k) return { ...libero, x: libero.x + q.x - c.x, y: libero.y + q.y - c.y }
  }
  const a = accosta(libero, bordi(doc, new Set([e.id])), 9 / o.k)
  const passo = passoGriglia(o.k).passo
  const asse = (v: number, s: number | null) => (s !== null ? v + s : o.griglia ? arrotonda(v, passo) : v)
  return { ...libero, x: asse(libero.x, a.dx), y: asse(libero.y, a.dy) }
}

/**
 * Oggetto con le misure nuove: il bordo opposto a (sx, sy) sta fermo (0 = si
 * allarga da tutte e due le parti). Le file e i blocchi prendono pezzi interi.
 */
export function ridimensiona(e: Oggetto, larghezza: number, profondita: number, sx: number, sy: number): Oggetto {
  const a = arredo(e)
  const m = a && a.uso !== 'fisso' ? misuraArredo(a.id, larghezza, profondita) : { larghezza, profondita }
  const c = ruota({ x: e.x + (sx * (m.larghezza - e.larghezza)) / 2, y: e.y + (sy * (m.profondita - e.profondita)) / 2 }, { x: e.x, y: e.y }, e.rotazione)
  return { ...e, ...m, x: Math.round(c.x * 1e4) / 1e4, y: Math.round(c.y * 1e4) / 1e4 }
}

/** Sposta un elemento di (dx, dy) metri */
export function sposta(e: Elemento, dx: number, dy: number): Elemento {
  const s = (p: Punto) => ({ x: p.x + dx, y: p.y + dy })
  if (ePoligonale(e)) return { ...e, punti: e.punti.map(s) }
  if (e.tipo === 'quota') return { ...e, a: s(e.a), b: s(e.b) }
  if (e.tipo === 'struttura') return spostaStruttura(e, dx, dy)
  return { ...e, x: e.x + dx, y: e.y + dy }
}

/** Punto di riferimento dell'elemento (quello che si aggancia alla griglia quando lo si sposta) */
export function riferimento(e: Elemento): Punto {
  if (ePoligonale(e)) return e.punti[0]
  if (e.tipo === 'quota') return e.a
  if (e.tipo === 'struttura') return e.nodi[0]
  return { x: e.x, y: e.y }
}

