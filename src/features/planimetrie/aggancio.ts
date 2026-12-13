import { centroStruttura, ruotaStruttura, spostaNodo, spostaStruttura } from './allestimento'
import {
  APERTURE,
  distanza,
  eOggetto,
  ePoligonale,
  eRuotabile,
  gradi,
  proiezioneSegmento,
  puntoLato,
  riquadro,
  puntiLato,
  ruota,
  type Documento,
  type Elemento,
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

const arrotonda = (v: number, passo: number) => Math.round(v / passo) * passo

export type Guida = 'vertice' | 'angolo' | 'griglia' | 'muro' | null

type OpzioniAggancio = {
  k: number
  griglia: boolean
  /** punto da cui parte il segmento in disegno (per gli angoli a 45°) */
  da?: Punto | null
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
  }
  return v
}

export function aggancia(doc: Documento, p: Punto, o: OpzioniAggancio): { p: Punto; guida: Guida } {
  const raggio = 14 / o.k
  let migliore: Punto | null = null
  let dMin = raggio
  for (const v of [...vertici(doc, o.escludi, o.livello), ...(o.extra ?? [])]) {
    const d = distanza(p, v)
    if (d < dMin) {
      dMin = d
      migliore = v
    }
  }
  if (migliore) return { p: { ...migliore }, guida: 'vertice' }

  const { passo } = passoGriglia(o.k)
  if (o.da) {
    const l = distanza(o.da, p)
    if (l > 0) {
      const ang = Math.atan2(p.y - o.da.y, p.x - o.da.x)
      const a45 = Math.round(ang / (Math.PI / 4)) * (Math.PI / 4)
      if (Math.abs(ang - a45) < (6 * Math.PI) / 180) {
        const len = o.griglia ? Math.max(passo, arrotonda(l, passo)) : l
        const q = { x: o.da.x + Math.cos(a45) * len, y: o.da.y + Math.sin(a45) * len }
        // gli zeri di cos/sin non sono esatti: si ripuliscono
        return { p: { x: Math.abs(q.x - o.da.x) < 1e-9 ? o.da.x : q.x, y: Math.abs(q.y - o.da.y) < 1e-9 ? o.da.y : q.y }, guida: 'angolo' }
      }
    }
  }
  if (o.griglia) return { p: { x: arrotonda(p.x, passo), y: arrotonda(p.y, passo) }, guida: 'griglia' }
  return { p, guida: null }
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
  | { tipo: 'larghezza' | 'profondita' | 'rotazione'; p: Punto }
  | { tipo: 'estremo'; quale: 'a' | 'b'; p: Punto }

/** Maniglie dell'elemento selezionato, in metri */
export function maniglie(e: Elemento, k: number): Maniglia[] {
  if (ePoligonale(e)) {
    const m: Maniglia[] = e.punti.map((p, i) => ({ tipo: 'vertice', i, p }))
    const n = e.tipo === 'zona' || e.chiusa ? e.punti.length : e.punti.length - 1
    for (let i = 0; i < n; i++) {
      const a = e.punti[i]
      const b = e.punti[(i + 1) % e.punti.length]
      // il "+" in mezzo al lato solo se c'è spazio
      if (distanza(a, b) * k > 56) m.push({ tipo: 'medio', i, p: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } })
    }
    return m
  }
  if (e.tipo === 'quota') return [{ tipo: 'estremo', quale: 'a', p: e.a }, { tipo: 'estremo', quale: 'b', p: e.b }]
  if (e.tipo === 'struttura') {
    // nodi, «+» a metà dei lati e, sopra, la maniglia per ruotare tutto il blocco
    const m: Maniglia[] = e.nodi.map((p, i) => ({ tipo: 'vertice', i, p }))
    e.lati.forEach((l, i) => {
      const a = e.nodi[l.a]
      const b = e.nodi[l.b]
      if (distanza(a, b) * k > 56) m.push({ tipo: 'medio', i, p: puntoLato(a, b, l.curva, 0.5) })
    })
    const r = riquadro(e.lati.flatMap((l) => puntiLato(e.nodi[l.a], e.nodi[l.b], l.curva)))
    if (r) m.push({ tipo: 'rotazione', p: { x: (r.minX + r.maxX) / 2, y: r.minY - 40 / k } })
    return m
  }
  if (eOggetto(e)) {
    const c = { x: e.x, y: e.y }
    return [
      { tipo: 'larghezza', p: ruota({ x: e.x + e.larghezza / 2, y: e.y }, c, e.rotazione) },
      { tipo: 'profondita', p: ruota({ x: e.x, y: e.y + e.profondita / 2 }, c, e.rotazione) },
      { tipo: 'rotazione', p: ruota({ x: e.x, y: e.y - e.profondita / 2 - 30 / k }, c, e.rotazione) },
    ]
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
    if (centro && distanza(centro, p) <= d) continue
    // a parità i vertici vincono sui "+"
    if (d < dMin - (m.tipo === 'medio' ? 1e-6 : 0)) {
      dMin = d
      best = m
    }
  }
  return best
}

const minimo = 0.05

/** Elemento modificato trascinando la maniglia fino a p (già agganciato dove serve) */
export function trascinaManiglia(e: Elemento, m: Maniglia, p: Punto, opz: { griglia: boolean; fine: boolean }): Elemento {
  if (ePoligonale(e) && m.tipo === 'vertice') {
    const punti = e.punti.map((q, i) => (i === m.i ? p : q))
    return { ...e, punti }
  }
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
    const loc = ruota(p, { x: e.x, y: e.y }, -e.rotazione)
    const passo = opz.griglia ? 0.05 : 0.01
    if (m.tipo === 'larghezza') return { ...e, larghezza: Math.max(minimo, arrotonda(Math.abs(loc.x - e.x) * 2, passo)) }
    if (m.tipo === 'profondita') return { ...e, profondita: Math.max(minimo, arrotonda(Math.abs(loc.y - e.y) * 2, passo)) }
    if (m.tipo === 'rotazione') {
      const g = gradi(Math.atan2(p.y - e.y, p.x - e.x)) + 90
      return { ...e, rotazione: normaleAngolo(arrotonda(g, opz.fine ? 1 : 15)) }
    }
  }
  return e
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

