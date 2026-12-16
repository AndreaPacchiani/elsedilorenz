import { ruota, distanza, eOggetto, APERTURE, ePoligonale, angoliOggetto, proiezioneSegmento, type Documento, type Oggetto, type Parete, type Poligonale, type Punto } from './modello'

/**
 * Stanze e zone che si allargano tirando i muri: un lato si spinge avanti e
 * indietro e quelli accanto si allungano da soli, così gli angoli retti restano
 * retti. Porte e finestre seguono il loro muro. Niente React: solo conti.
 */

const meno = (a: Punto, b: Punto): Punto => ({ x: a.x - b.x, y: a.y - b.y })
const croce = (a: Punto, b: Punto) => a.x * b.y - a.y * b.x
const scalare = (a: Punto, b: Punto) => a.x * b.x + a.y * b.y
const pulito = (p: Punto): Punto => ({ x: Math.round(p.x * 1e4) / 1e4, y: Math.round(p.y * 1e4) / 1e4 })
const versore = (a: Punto, b: Punto): Punto => {
  const l = distanza(a, b) || 1
  return { x: (b.x - a.x) / l, y: (b.y - a.y) / l }
}

export const eChiusa = (e: Poligonale) => e.tipo === 'zona' || e.chiusa
export const quantiLati = (e: Poligonale) => (eChiusa(e) ? e.punti.length : e.punti.length - 1)

/** Lato i: da dove a dove, direzione e normale (a destra andando da a verso b) */
export function lato(e: Poligonale, i: number): { a: Punto; b: Punto; u: Punto; n: Punto; l: number } {
  const a = e.punti[i]
  const b = e.punti[(i + 1) % e.punti.length]
  const u = versore(a, b)
  return { a, b, u, n: { x: -u.y, y: u.x }, l: distanza(a, b) }
}

/** È un rettangolo (anche ruotato)? */
export function rettangolo(e: Poligonale): boolean {
  if (!eChiusa(e) || e.punti.length !== 4) return false
  return [0, 1, 2, 3].every((i) => Math.abs(scalare(lato(e, i).u, lato(e, (i + 1) % 4).u)) < 0.01)
}

/** L'angolo i è retto? (gli estremi di un muro aperto no) */
export function angoloRetto(e: Poligonale, i: number): boolean {
  const n = e.punti.length
  if (!eChiusa(e) && (i === 0 || i === n - 1)) return false
  return Math.abs(scalare(lato(e, (i - 1 + n) % n).u, lato(e, i).u)) < 0.02
}

/** Forma cambiata; da[k] = da quale lato di prima viene il lato k (serve a porte e finestre) */
export type Cambiata<T extends Poligonale = Poligonale> = { el: T; da: number[] }

const uguale = <T extends Poligonale>(el: T): Cambiata<T> => ({ el, da: Array.from({ length: quantiLati(el) }, (_, i) => i) })

/** Nessun lato si è girato al contrario o è sparito */
function sana(prima: Poligonale, dopo: Poligonale, da: number[]): boolean {
  return da.every((v, k) => {
    const l = lato(dopo, k)
    return l.l >= 0.05 && (v < 0 || scalare(l.u, lato(prima, v).u) > 0)
  })
}

/**
 * Spinge il lato i di d metri lungo la sua normale. I lati accanto si
 * allungano o si accorciano senza girare. Se uno è in linea con lui nasce un
 * gradino a squadra: così si fanno nicchie e rientranze. Se la forma si
 * rovescerebbe non cambia niente.
 */
export function spingiLato<T extends Poligonale>(e: T, i: number, d: number): Cambiata<T> {
  if (Math.abs(d) < 1e-9) return uguale(e)
  const n = e.punti.length
  const m = quantiLati(e)
  const { a, b, u, n: nor } = lato(e, i)
  const sa = { x: a.x + nor.x * d, y: a.y + nor.y * d }
  const sb = { x: b.x + nor.x * d, y: b.y + nor.y * d }
  const chiusa = eChiusa(e)
  const vicino = (j: number): 'manca' | 'linea' | number => (j < 0 || j >= m ? (chiusa ? ((j % m) + m) % m : 'manca') : j)
  /** dove il lato spostato incontra il vicino */
  const incontro = (j: number | 'manca' | 'linea', p: Punto): Punto | 'gradino' => {
    if (typeof j !== 'number') return p
    const v = lato(e, j)
    const k = croce(u, v.u)
    if (Math.abs(k) < 0.03) return 'gradino'
    const t = croce(meno(v.a, p), v.u) / k
    return { x: p.x + u.x * t, y: p.y + u.y * t }
  }
  const pa = incontro(vicino(i - 1), sa)
  const pb = incontro(vicino(i + 1), sb)
  const punti: Punto[] = []
  const da: number[] = []
  for (let k = 0; k < n; k++) {
    if (k === i) {
      if (pa === 'gradino') {
        punti.push(a, pulito(sa))
        da.push(-1, i)
      } else {
        punti.push(pulito(pa))
        da.push(i)
      }
    } else if (k === (i + 1) % n) {
      if (pb === 'gradino') {
        punti.push(pulito(sb), b)
        da.push(-1, k)
      } else {
        punti.push(pulito(pb))
        da.push(k)
      }
    } else {
      punti.push(e.punti[k])
      da.push(k)
    }
  }
  const el = { ...e, punti }
  const lati = da.slice(0, quantiLati(el))
  return sana(e, el, lati) ? { el, da: lati } : uguale(e)
}

/**
 * Trascina un angolo fino a p. Se è retto resta retto: si spostano i due muri
 * che ci arrivano. Altrimenti (o con «libero») va dove lo si porta.
 */
export function trascinaAngolo<T extends Poligonale>(e: T, i: number, p: Punto, libero: boolean): Cambiata<T> {
  if (libero || !angoloRetto(e, i)) return { el: { ...e, punti: e.punti.map((q, k) => (k === i ? p : q)) }, da: uguale(e).da }
  const n = e.punti.length
  const v = meno(p, e.punti[i])
  const prec = (i - 1 + n) % n
  const inLinea = (j: number, verso: number) => {
    const k = j + verso
    if (!eChiusa(e) && (k < 0 || k >= quantiLati(e))) return false
    return Math.abs(croce(lato(e, j).u, lato(e, (k + n) % n).u)) < 0.03
  }
  // un muro che prosegue dritto farebbe nascere un gradino: lì l'angolo è libero
  if (inLinea(prec, -1) || inLinea(i, 1)) return trascinaAngolo(e, i, p, true)
  const r1 = spingiLato(e, prec, scalare(v, lato(e, prec).n))
  return { el: spingiLato(r1.el, i, scalare(v, lato(e, i).n)).el, da: r1.da }
}

/** Il lato i lungo L: il punto da cui parte sta fermo e si sposta il muro dopo */
export function scriviLato<T extends Poligonale>(e: T, i: number, L: number): Cambiata<T> {
  const { b, u, l } = lato(e, i)
  if (!(L > 0) || l < 1e-6) return uguale(e)
  const d = { x: u.x * (L - l), y: u.y * (L - l) }
  const n = e.punti.length
  const sposta = (indici: (k: number) => boolean): Cambiata<T> => ({ el: { ...e, punti: e.punti.map((q, k) => (indici(k) ? pulito({ x: q.x + d.x, y: q.y + d.y }) : q)) }, da: uguale(e).da })
  // muro aperto: quello che viene dopo si sposta tutto insieme
  if (!eChiusa(e)) return sposta((k) => k > i)
  const j = (i + 1) % n
  const dopo = lato(e, j)
  if (Math.abs(croce(u, dopo.u)) > 0.03) {
    // quanto va spinto il muro dopo perché questo diventi lungo L
    const r = spingiLato(e, j, scalare(d, dopo.n))
    if (Math.abs(lato(r.el, i).l - L) < 0.002) return r
  }
  const r = { el: { ...e, punti: e.punti.map((q, k) => (k === j ? pulito({ x: b.x + d.x, y: b.y + d.y }) : q)) }, da: uguale(e).da }
  return sana(e, r.el, r.da) ? r : uguale(e)
}

/** Una parte di l, a mezzi metri se c'è posto: 4,5 m si legge meglio di 4,33 */
const tonda = (l: number, parte: number) => (l >= 4 ? Math.round(l * parte * 2) / 2 : l * parte)

/** Nicchia (dentro = rientranza) nel terzo di mezzo del lato i, profonda al massimo 1 m */
export function nicchia<T extends Poligonale>(e: T, i: number, dentro: boolean): Cambiata<T> {
  const { a, b, l } = lato(e, i)
  const in_ = (t: number) => pulito({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
  const s = tonda(l, 1 / 3) / l
  const punti = [...e.punti.slice(0, i + 1), in_(s), in_(1 - s), ...e.punti.slice(i + 1)]
  const da = uguale(e).da.flatMap((k) => (k === i ? [i, i, i] : [k]))
  const r = spingiLato({ ...e, punti }, i + 1, (dentro ? 1 : -1) * versoDentro(e) * Math.min(1, l / 3))
  return { el: r.el, da: r.da.map((k) => (k < 0 ? -1 : da[k])) }
}

/** La stanza senza il muro i: resta un muro aperto che comincia dopo */
export function togliLato(e: Parete, i: number): Cambiata<Parete> {
  const n = e.punti.length
  const giro = Array.from({ length: n }, (_, k) => (i + 1 + k) % n)
  return { el: { ...e, chiusa: false, punti: giro.map((k) => e.punti[k]) }, da: giro.slice(0, -1) }
}

/** Punto in più a metà del lato i */
export function spezza<T extends Poligonale>(e: T, i: number): Cambiata<T> {
  const { a, b } = lato(e, i)
  return { el: { ...e, punti: [...e.punti.slice(0, i + 1), pulito({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }), ...e.punti.slice(i + 1)] }, da: uguale(e).da.flatMap((k) => (k === i ? [i, i] : [k])) }
}

/** Da che parte della normale sta l'interno: 1 o -1 */
export function versoDentro(e: Poligonale): number {
  let s = 0
  e.punti.forEach((a, i) => (s += croce(a, e.punti[(i + 1) % e.punti.length])))
  return s >= 0 ? 1 : -1
}

// ---------------------------------------------------------------------
// Porte e finestre seguono il muro
// ---------------------------------------------------------------------

/** Porte, finestre, uscite e accessi che stanno nel muro, con il lato e quanto distano dal suo inizio */
export function apertureDi(doc: Documento, p: Parete): { o: Oggetto; lato: number; s: number }[] {
  const m = quantiLati(p)
  return doc.elementi.flatMap((o) => {
    if (!eOggetto(o) || !APERTURE.has(o.tipo)) return []
    let meglio: { lato: number; s: number; d: number } | null = null
    for (let i = 0; i < m; i++) {
      const { a, b, u, l } = lato(p, i)
      const dir = ruota({ x: 1, y: 0 }, { x: 0, y: 0 }, o.rotazione)
      if (Math.abs(croce(dir, u)) > 0.2) continue
      const pr = proiezioneSegmento(o, a, b)
      if (pr.d <= p.spessore / 2 + 0.1 && (!meglio || pr.d < meglio.d)) meglio = { lato: i, s: pr.t * l, d: pr.d }
    }
    return meglio ? [{ o, lato: meglio.lato, s: meglio.s }] : []
  })
}

/**
 * Il muro «prima» diventa «dopo» (null = tolto): porte e finestre restano dove
 * sono lungo il loro lato, e se il lato si sposta vanno con lui.
 */
export function trasformaParete(doc: Documento, prima: Parete, dopo: Parete | null, da?: number[]): Documento {
  const ap = apertureDi(doc, prima)
  if (!dopo) {
    const via = new Set([prima.id, ...ap.map((x) => x.o.id)])
    return { ...doc, elementi: doc.elementi.filter((e) => !via.has(e.id)) }
  }
  const origine = da ?? uguale(dopo).da
  const mosse = new Map<string, Oggetto>()
  for (const { o, lato: i } of ap) {
    let meglio: { p: Punto; g: number; d: number } | null = null
    const vecchio = lato(prima, i)
    origine.forEach((v, k) => {
      if (v !== i || k >= quantiLati(dopo)) return
      const n = lato(dopo, k)
      // stesso punto lungo il muro, anche se il muro si è spostato di lato
      const spinta = scalare(meno(n.a, vecchio.a), n.n)
      const q = { x: o.x + n.n.x * spinta, y: o.y + n.n.y * spinta }
      const pr = proiezioneSegmento(q, n.a, n.b)
      const m = Math.min(o.larghezza / 2, n.l / 2)
      const s = Math.min(Math.max(pr.t * n.l, m), n.l - m)
      const p = pulito({ x: n.a.x + n.u.x * s, y: n.a.y + n.u.y * s })
      const giro = (Math.atan2(croce(vecchio.u, n.u), scalare(vecchio.u, n.u)) * 180) / Math.PI
      if (!meglio || pr.d < meglio.d) meglio = { p, g: giro, d: pr.d }
    })
    const x = meglio as { p: Punto; g: number; d: number } | null
    if (x) mosse.set(o.id, { ...o, ...x.p, rotazione: Math.round((o.rotazione + x.g) * 100) / 100, profondita: dopo.spessore })
  }
  return { ...doc, elementi: doc.elementi.map((e) => (e.id === prima.id ? dopo : (mosse.get(e.id) ?? e))) }
}

/** Tutto il muro (o la stanza) spostato, con le sue porte e finestre */
export function spostaParete(doc: Documento, p: Parete, dx: number, dy: number): Documento {
  const ap = new Set(apertureDi(doc, p).map((x) => x.o.id))
  const s = (q: Punto) => ({ x: q.x + dx, y: q.y + dy })
  return { ...doc, elementi: doc.elementi.map((e) => (e.id === p.id ? { ...p, punti: p.punti.map(s) } : ap.has(e.id) && eOggetto(e) ? { ...e, ...s(e) } : e)) }
}

// ---------------------------------------------------------------------
// Raddrizzare i muri quasi dritti
// ---------------------------------------------------------------------

/** Oltre questi gradi un muro è inclinato apposta */
const QUASI_DRITTO = 10

/** Di quanti gradi il lato è fuori dall'asse più vicino (0 = dritto) */
function fuoriAsse(a: Punto, b: Punto): number {
  const dx = Math.abs(b.x - a.x)
  const dy = Math.abs(b.y - a.y)
  return (Math.atan2(Math.min(dx, dy), Math.max(dx, dy)) * 180) / Math.PI
}

/** Il lato più storto tra quelli quasi dritti, in gradi (0 = niente da raddrizzare) */
export function quantoStorto(e: Poligonale): number {
  // una stanza tonda ha tanti lati corti: non è storta
  if (e.punti.length > 12) return 0
  return Math.max(0, ...Array.from({ length: quantiLati(e) }, (_, i) => fuoriAsse(lato(e, i).a, lato(e, i).b)).filter((g) => g > 0.02 && g <= QUASI_DRITTO))
}

/**
 * Lati quasi orizzontali o verticali messi proprio dritti. Quelli inclinati
 * davvero restano. solo = raddrizza solo quel lato (gli altri già dritti restano tali).
 */
export function raddrizza<T extends Poligonale>(e: T, solo?: number): T {
  const n = e.punti.length
  const gx = e.punti.map((_, i) => i)
  const gy = [...gx]
  const unisci = (g: number[], a: number, b: number) => {
    const da = Math.max(g[a], g[b])
    const verso = Math.min(g[a], g[b])
    g.forEach((v, i) => v === da && (g[i] = verso))
  }
  for (let i = 0; i < quantiLati(e); i++) {
    const { a, b } = lato(e, i)
    if (fuoriAsse(a, b) > (solo === undefined || solo === i ? QUASI_DRITTO : 0.02)) continue
    unisci(Math.abs(b.x - a.x) >= Math.abs(b.y - a.y) ? gy : gx, i, (i + 1) % n)
  }
  const dopo = { ...e, punti: e.punti.map((_, i) => pulito({ x: e.punti[gx[i]].x, y: e.punti[gy[i]].y })) }
  return sana(e, dopo, uguale(e).da) ? dopo : e
}

/** Raddrizza il muro (o la zona) nel disegno: porte e finestre seguono, e i muri attaccati ai suoi punti restano attaccati */
export function raddrizzaNelDisegno(doc: Documento, e: Poligonale): Documento {
  const dopo = raddrizza(e)
  if (dopo === e) return doc
  const cambia = (d: Documento, prima: Poligonale, poi: Poligonale): Documento =>
    prima.tipo === 'parete' && poi.tipo === 'parete' ? trasformaParete(d, prima, poi) : { ...d, elementi: d.elementi.map((x) => (x.id === prima.id ? poi : x)) }
  let d = cambia(doc, e, dopo)
  if (e.tipo !== 'parete') return d
  for (const x of doc.elementi) {
    if (x.id === e.id || x.tipo !== 'parete') continue
    const punti = x.punti.map((q) => dopo.punti[e.punti.findIndex((v) => distanza(v, q) < 0.001)] ?? q)
    if (punti.some((q, i) => q !== x.punti[i])) d = cambia(d, x, { ...x, punti })
  }
  return d
}

// ---------------------------------------------------------------------
// Forme pronte
// ---------------------------------------------------------------------

export type FormaStanza = 'rettangolo' | 'elle' | 'u' | 'tonda'
export const FORME_STANZA: Record<FormaStanza, string> = { rettangolo: 'Rettangolo', elle: 'A L', u: 'A U', tonda: 'Tonda' }

/** Punti della forma dentro il rettangolo (x, y, l, h), in senso orario */
export function puntiForma(forma: FormaStanza, x: number, y: number, l: number, h: number): Punto[] {
  const p = (a: number, b: number) => pulito({ x: x + l * a, y: y + h * b })
  const mx = tonda(l, 0.5) / l
  const my = tonda(h, 0.5) / h
  const t = tonda(l, 1 / 3) / l
  if (forma === 'elle') return [p(0, 0), p(1, 0), p(1, my), p(mx, my), p(mx, 1), p(0, 1)]
  if (forma === 'u') return [p(0, 0), p(1, 0), p(1, 1), p(1 - t, 1), p(1 - t, my), p(t, my), p(t, 1), p(0, 1)]
  if (forma === 'tonda') return Array.from({ length: 32 }, (_, i) => p(0.5 + Math.sin((i * Math.PI) / 16) / 2, 0.5 - Math.cos((i * Math.PI) / 16) / 2))
  return [p(0, 0), p(1, 0), p(1, 1), p(0, 1)]
}

// ---------------------------------------------------------------------
// Accostare: i bordi di muri e oggetti attirano quello che si trascina
// ---------------------------------------------------------------------

export type Bordi = { x: number[]; y: number[] }
/** Ruotato di 0, 90, 180 o 270 gradi? */
export const dritto = (g: number) => Math.abs(Math.sin((g * Math.PI) / 90)) < 0.01

/** Linee verticali (x) e orizzontali (y) a cui accostarsi: le due facce dei muri e i lati degli oggetti dritti */
export function bordi(doc: Documento, escludi: Set<string>): Bordi {
  const b: Bordi = { x: [], y: [] }
  for (const e of doc.elementi) {
    if (escludi.has(e.id)) continue
    if (e.tipo === 'parete') {
      for (let i = 0; i < quantiLati(e); i++) {
        const { a, u } = lato(e, i)
        if (Math.abs(u.x) < 0.005) b.x.push(a.x - e.spessore / 2, a.x + e.spessore / 2)
        else if (Math.abs(u.y) < 0.005) b.y.push(a.y - e.spessore / 2, a.y + e.spessore / 2)
      }
    } else if (eOggetto(e) && !APERTURE.has(e.tipo) && dritto(e.rotazione)) {
      const [p, , q] = angoliOggetto(e)
      b.x.push(p.x, q.x)
      b.y.push(p.y, q.y)
    }
  }
  return b
}

/** Linee dei muri (l'asse, non le facce): un muro tirato si allinea agli altri */
export function assi(doc: Documento, escludi: string): Bordi {
  const b: Bordi = { x: [], y: [] }
  for (const e of doc.elementi) if (e.id !== escludi && ePoligonale(e)) for (const p of e.punti) {
    b.x.push(p.x)
    b.y.push(p.y)
  }
  return b
}

/** Lo scarto più piccolo tra i valori e le linee, se sta entro la tolleranza (altrimenti null) */
export function scarto(valori: number[], linee: number[], tolleranza: number): number | null {
  let best: number | null = null
  for (const v of valori) for (const l of linee) if (Math.abs(l - v) <= tolleranza && (best === null || Math.abs(l - v) < Math.abs(best))) best = l - v
  return best
}

/** Il punto portato sulle linee vicine, una direzione per volta (x, y: se si è accostato) */
export function accostaPunto(p: Punto, b: Bordi, tolleranza: number): { p: Punto; x: boolean; y: boolean } {
  const dx = scarto([p.x], b.x, tolleranza)
  const dy = scarto([p.y], b.y, tolleranza)
  return { p: { x: p.x + (dx ?? 0), y: p.y + (dy ?? 0) }, x: dx !== null, y: dy !== null }
}

/** Di quanto correggere lo spostamento di un oggetto perché si accosti a muri e oggetti vicini (null = non c'è niente da accostare) */
export function accosta(o: Oggetto, b: Bordi, tolleranza: number): { dx: number | null; dy: number | null } {
  if (APERTURE.has(o.tipo) || !dritto(o.rotazione)) return { dx: null, dy: null }
  const [p, , q] = angoliOggetto(o)
  return { dx: scarto([p.x, q.x], b.x, tolleranza), dy: scarto([p.y, q.y], b.y, tolleranza) }
}

/** Baricentro della forma: lì sta la maniglia per spostarla tutta */
export function centroForma(e: Poligonale): Punto {
  let s = 0
  let x = 0
  let y = 0
  const o = e.punti[0]
  e.punti.forEach((p, i) => {
    const a = meno(p, o)
    const b = meno(e.punti[(i + 1) % e.punti.length], o)
    const k = croce(a, b)
    s += k
    x += (a.x + b.x) * k
    y += (a.y + b.y) * k
  })
  return Math.abs(s) < 1e-6 ? o : { x: o.x + x / (3 * s), y: o.y + y / (3 * s) }
}
