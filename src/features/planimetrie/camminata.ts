import { cimaTorre, lati, latiStruttura, pianoSotto, puntoSostegno } from './allestimento'
import { profilo } from './americane/quote'
import { APERTURE, distanza, eOggetto, riquadroDocumento, ruota, trovaVoce, type Documento, type Oggetto, type Punto } from './modello'
import { arredo } from './arredi'

/**
 * Il giochino «Cammina»: si gira nell'evento in prima persona e si cercano i
 * pass persi. Qui ci sono solo i conti (dove si può passare, a che altezza stanno
 * i piedi); la vista 3D muove la camera. Misure in metri, punti in pianta.
 */
const OCCHI = 1.65
const ALTO = 1.8
const LARGO = 0.25
/** gradino che si sale senza saltare */
const GRADINO = 0.35
const PASSO = 3.6
const CORSA = 7.5
const SALTO = 4.2
const GRAVITA = 10
const QUANTI = 5

/** Una cosa che ferma o su cui si sale: rettangolo girato, da «sotto» a «sopra»; «rampa» = sale verso il retro */
type Cosa = { x: number; y: number; l: number; p: number; gradi: number; sotto: number; sopra: number; rampa?: boolean }

export type Comandi = {
  /** da -1 a 1: la levetta spinta a metà va a metà velocità */
  avanti: number
  lato: number
  /** girarsi coi tasti */
  gira: number
  /** girata di mouse o dito ancora da fare, in radianti (si azzera a ogni passo) */
  giraOra: number
  alzaOra: number
  corri: boolean
  salta: boolean
  pausa: boolean
}
export const fermo = (): Comandi => ({ avanti: 0, lato: 0, gira: 0, giraOra: 0, alzaOra: 0, corri: false, salta: false, pausa: false })

export type Stato = {
  x: number
  y: number
  piedi: number
  /** velocità in pianta e in su */
  vx: number
  vy: number
  vz: number
  /** dove si guarda (radianti, 0 = verso l'alto della pianta) */
  giro: number
  alzata: number
  /** metri fatti, per il passo che dondola */
  strada: number
  tempo: number
  presi: ReadonlySet<number>
}

export type Mondo = {
  partenza: Stato
  pass: { x: number; y: number; z: number }[]
  libero: (p: Punto, piedi: number) => boolean
  terreno: (p: Punto, piedi: number) => number
  folla: (p: Punto) => boolean
}

const FOLLA = new Set(['pubblico', 'seduta'])
const CELLA = 4

function coseDi(doc: Documento): { cose: Cosa[]; folla: Cosa[] } {
  const cose: Cosa[] = []
  const folla: Cosa[] = []
  const varchi = doc.elementi.filter((e): e is Oggetto => eOggetto(e) && APERTURE.has(e.tipo) && e.tipo !== 'finestra')
  const tondo = (p: Punto, d: number, sotto: number, sopra: number) => cose.push({ ...p, l: d, p: d, gradi: 0, sotto, sopra })
  for (const e of doc.elementi) {
    if (e.tipo === 'parete') {
      for (const [a, b] of lati(e.punti, e.chiusa)) {
        const L = distanza(a, b)
        if (L < 0.01) continue
        const gradi = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
        // il muro a pezzi, saltando porte e uscite
        const buchi = varchi
          .map((v) => ruota(v, a, -gradi))
          .flatMap((q, i): [number, number][] => (Math.abs(q.y - a.y) < e.spessore / 2 + 0.3 ? [[q.x - a.x - varchi[i].larghezza / 2, q.x - a.x + varchi[i].larghezza / 2]] : []))
          .filter(([da, fino]) => fino > 0 && da < L)
          .sort((x, y) => x[0] - y[0])
        let da = 0
        for (const [x, y] of [...buchi, [L, L] as [number, number]]) {
          if (x - da > 0.02) {
            const m = (da + Math.min(x, L)) / 2 / L
            cose.push({ x: a.x + (b.x - a.x) * m, y: a.y + (b.y - a.y) * m, l: Math.min(x, L) - da, p: e.spessore, gradi, sotto: 0, sopra: e.altezza })
          }
          da = Math.max(da, y)
        }
      }
    } else if (eOggetto(e)) {
      if (APERTURE.has(e.tipo)) continue
      const base = e.tipo === 'palco' || e.tipo === 'scala' ? 0 : pianoSotto(doc, e)
      const c: Cosa = { x: e.x, y: e.y, l: e.larghezza, p: e.profondita, gradi: e.rotazione, sotto: base, sopra: base + e.altezza, rampa: e.tipo === 'scala' }
      if (FOLLA.has(e.modello ?? '')) folla.push(c)
      else if (e.modello === 'albero') tondo(e, 0.4, base, base + 2)
      else if (!arredo(e)?.copertura) cose.push(c)
    } else if (e.tipo === 'apparecchio') {
      const alto = e.quota + e.alto
      const pila = trovaVoce(doc, e.voce)?.simbolo === 'line-array' ? e.alto * e.quantita : e.alto
      cose.push({ x: e.x, y: e.y, l: e.larghezza, p: e.profondita, gradi: e.rotazione, sotto: alto - pila, sopra: alto })
    } else if (e.tipo === 'struttura') {
      const voce = trovaVoce(doc, e.voce)
      const pr = profilo(e, voce)
      const largo = voce?.larghezza ?? 0.29
      for (const l of latiStruttura(e)) {
        const n = Math.max(1, Math.ceil(distanza(l.punto(0), l.punto(1)) / 0.25), l.curva ? Math.ceil(l.lunghezza / 0.25) : 1)
        for (let i = 0; i < n; i++) {
          const [z0, z1] = [pr.sotto(l.i, i / n), pr.sotto(l.i, (i + 1) / n)]
          tondo(l.punto((i + 0.5) / n), largo, Math.min(z0, z1), Math.max(z0, z1) + (voce?.alto ?? largo))
        }
      }
      for (const s of e.sostegni) {
        const t = trovaVoce(doc, s.voce)
        if (t && t.simbolo !== 'motore') tondo(puntoSostegno(e, s), t.simbolo === 'torre' ? t.larghezza : 0.35, 0, cimaTorre(e, doc.voci, s))
      }
    }
  }
  return { cose, folla }
}

const dentro = (c: Cosa, p: Punto, agio: number): Punto | null => {
  const q = ruota(p, c, -c.gradi)
  const [dx, dy] = [q.x - c.x, q.y - c.y]
  return Math.abs(dx) < c.l / 2 + agio && Math.abs(dy) < c.p / 2 + agio ? { x: dx, y: dy } : null
}
/** altezza della cosa nel suo punto q (una scala sale andando verso il retro) */
const cima = (c: Cosa, q: Punto) => (c.rampa ? c.sotto + (c.sopra - c.sotto) * Math.min(1, Math.max(0.05, 0.5 - q.y / c.p)) : c.sopra)

export function creaMondo(doc: Documento, caso: () => number = Math.random): Mondo {
  const { cose, folla } = coseDi(doc)
  const griglia = new Map<string, Cosa[]>()
  for (const c of cose) {
    const r = Math.hypot(c.l, c.p) / 2 + LARGO
    for (let i = Math.floor((c.x - r) / CELLA); i <= Math.floor((c.x + r) / CELLA); i++)
      for (let j = Math.floor((c.y - r) / CELLA); j <= Math.floor((c.y + r) / CELLA); j++) {
        const k = `${i},${j}`
        const v = griglia.get(k)
        if (v) v.push(c)
        else griglia.set(k, [c])
      }
  }
  const qui = (p: Punto) => griglia.get(`${Math.floor(p.x / CELLA)},${Math.floor(p.y / CELLA)}`) ?? []
  const r = riquadroDocumento(doc, false) ?? { minX: 0, minY: 0, maxX: 20, maxY: 14 }
  const bordo = { minX: r.minX - 8, minY: r.minY - 8, maxX: r.maxX + 8, maxY: r.maxY + 8 }

  const libero = (p: Punto, piedi: number) => {
    if (p.x < bordo.minX || p.x > bordo.maxX || p.y < bordo.minY || p.y > bordo.maxY) return false
    return !qui(p).some((c) => {
      const q = dentro(c, p, LARGO)
      return q && c.sotto < piedi + ALTO && cima(c, q) > piedi + GRADINO
    })
  }
  const terreno = (p: Punto, piedi: number) => {
    let z = 0
    for (const c of qui(p)) {
      const q = dentro(c, p, 0)
      if (q) {
        const h = cima(c, q)
        if (h <= piedi + GRADINO + 1e-6) z = Math.max(z, h)
      }
    }
    return z
  }

  // si parte dall'ingresso (o da sotto il disegno), guardando il centro dell'evento
  const centro = { x: (r.minX + r.maxX) / 2, y: (r.minY + r.maxY) / 2 }
  const ingresso = doc.elementi.find((e): e is Oggetto => eOggetto(e) && e.tipo === 'accesso')
  const palco = doc.elementi.filter((e): e is Oggetto => eOggetto(e) && e.tipo === 'palco').sort((a, b) => b.larghezza * b.profondita - a.larghezza * a.profondita)[0]
  const da = ingresso ?? { x: centro.x, y: r.maxY - Math.min(2, (r.maxY - r.minY) / 6) }
  const L = Math.max(0.1, distanza(da, centro))
  const inizio = { x: da.x + ((centro.x - da.x) / L) * Math.min(2, L / 2), y: da.y + ((centro.y - da.y) / L) * Math.min(2, L / 2) }
  const guarda = palco ?? centro
  // davanti agli occhi niente per qualche metro: non si parte col naso contro una persona
  const bene = (p: Punto) => {
    const D = Math.max(0.1, distanza(p, guarda))
    return [0, 0.5, 1, 1.5, 2, 2.5, 3].every((m) => m > D || libero({ x: p.x + ((guarda.x - p.x) / D) * m, y: p.y + ((guarda.y - p.y) / D) * m }, 0))
  }
  let p0 = inizio
  for (let d = 1; d < 400 && !bene(p0); d++) p0 = { x: inizio.x + Math.cos(d * 2.4) * d * 0.1, y: inizio.y + Math.sin(d * 2.4) * d * 0.1 }
  for (let d = 0; d < 400 && !libero(p0, 0); d++) p0 = { x: inizio.x + Math.cos(d * 2.4) * d * 0.1, y: inizio.y + Math.sin(d * 2.4) * d * 0.1 }

  // tutto quello che si raggiunge a piedi da lì: i pass stanno solo in quei posti
  const passo = Math.max(0.5, Math.max(r.maxX - r.minX, r.maxY - r.minY) / 160)
  const visti = new Map<string, { x: number; y: number; z: number }>([['0,0', { ...p0, z: 0 }]])
  const fila: [number, number][] = [[0, 0]]
  const tratti = Math.ceil(passo / 0.25)
  while (fila.length) {
    const [i, j] = fila.pop()!
    const a = visti.get(`${i},${j}`)!
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = `${i + di},${j + dj}`
      if (visti.has(k)) continue
      let z = a.z
      let va = true
      for (let t = 1; va && t <= tratti; t++) {
        const p = { x: a.x + (di * passo * t) / tratti, y: a.y + (dj * passo * t) / tratti }
        va = libero(p, z)
        if (va) z = terreno(p, z)
      }
      if (!va) continue
      const q = { x: a.x + di * passo, y: a.y + dj * passo, z }
      // fuori dal disegno ci si va, ma lì non c'è niente da cercare
      if (q.x < r.minX || q.x > r.maxX || q.y < r.minY || q.y > r.maxY) continue
      visti.set(k, q)
      fila.push([i + di, j + dj])
    }
  }
  const posti = [...visti.values()]
  const pass: Mondo['pass'] = []
  // sparsi: il più lontano possibile uno dall'altro, scelto tra pochi a caso
  for (let n = 0; n < QUANTI && posti.length > 1; n++) {
    let migliore = posti[0]
    let d = -1
    for (let t = 0; t < 12; t++) {
      const q = posti[Math.floor(caso() * posti.length)]
      const m = Math.min(distanza(q, p0), ...pass.map((x) => distanza(q, x)))
      if (m > d) [migliore, d] = [q, m]
    }
    if (d > 1) pass.push(migliore)
  }
  return {
    partenza: { ...p0, piedi: terreno(p0, 0), vx: 0, vy: 0, vz: 0, giro: Math.atan2(p0.x - guarda.x, p0.y - guarda.y), alzata: 0.05, strada: 0, tempo: 0, presi: new Set() },
    pass,
    libero,
    terreno,
    folla: (p) => folla.some((c) => dentro(c, p, 0)),
  }
}

/** Un attimo di camminata: dt in secondi */
export function cammina(m: Mondo, s: Stato, c: Comandi, dt: number): Stato {
  const giro = s.giro - c.gira * 2.2 * dt - c.giraOra
  const alzata = Math.min(1.2, Math.max(-1.2, s.alzata + c.alzaOra))
  const n = Math.max(1, Math.hypot(c.avanti, c.lato))
  // in mezzo alla folla si va piano
  const v = ((c.corri ? CORSA : PASSO) * (m.folla(s) ? 0.5 : 1)) / n
  // si parte e ci si ferma in un attimo, ma senza scatti
  const presa = 1 - Math.exp(-dt * 14)
  const vx = s.vx + ((-Math.sin(giro) * c.avanti + Math.cos(giro) * c.lato) * v - s.vx) * presa
  const vy = s.vy + ((-Math.cos(giro) * c.avanti - Math.sin(giro) * c.lato) * v - s.vy) * presa
  const dx = vx * dt
  const dy = vy * dt
  const tratti = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.12))
  let { x, y, piedi } = s
  let vz = s.vz
  for (let i = 0; i < tratti; i++) {
    const [a, b] = [x + dx / tratti, y + dy / tratti]
    // contro un ostacolo di sbieco si scivola lungo il bordo
    if (m.libero({ x: a, y: b }, piedi)) [x, y] = [a, b]
    else if (m.libero({ x: a, y }, piedi)) x = a
    else if (m.libero({ x, y: b }, piedi)) y = b
    const t = m.terreno({ x, y }, piedi)
    if (vz <= 0 && t > piedi) piedi = t
  }
  const suolo = m.terreno({ x, y }, piedi)
  const aTerra = piedi <= suolo + 0.02
  if (aTerra && c.salta) vz = SALTO
  // un gradino in giù si scende camminando, il resto è una caduta
  else if (vz <= 0 && piedi - suolo <= GRADINO) {
    piedi = suolo
    vz = 0
  }
  if (vz || piedi > suolo) {
    piedi += vz * dt
    vz -= GRAVITA * dt
    if (piedi <= suolo && vz <= 0) [piedi, vz] = [suolo, 0]
  }
  let { presi } = s
  m.pass.forEach((p, i) => {
    if (!presi.has(i) && distanza(p, { x, y }) < 1.1 && Math.abs(p.z - piedi) < 1.5) presi = new Set([...presi, i])
  })
  return { x, y, piedi, vx, vy, vz, giro, alzata, presi, strada: s.strada + distanza(s, { x, y }), tempo: s.tempo + (s.presi.size < m.pass.length ? dt : 0) }
}

/** Altezza degli occhi, con il passo che dondola appena */
export const occhi = (s: Stato, dondola: boolean) => s.piedi + OCCHI + (dondola && !s.vz ? Math.sin(s.strada * 4.2) * 0.025 : 0)

export type Punteggio = { presi: number; tutti: number; secondi: number; /** il pass più vicino: metri e da che parte (radianti, 0 = davanti) */ vicino: { metri: number; verso: number } | null }
export function punteggio(m: Mondo, s: Stato): Punteggio {
  let vicino: Punteggio['vicino'] = null
  m.pass.forEach((p, i) => {
    const metri = distanza(p, s)
    if (s.presi.has(i) || (vicino && vicino.metri <= metri)) return
    vicino = { metri, verso: s.giro - Math.atan2(s.x - p.x, s.y - p.y) }
  })
  return { presi: s.presi.size, tutti: m.pass.length, secondi: s.tempo, vicino }
}
