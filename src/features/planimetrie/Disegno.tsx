import { createContext, memo, useContext, type ReactNode } from 'react'
import { centroStruttura, dettaglioStruttura, giunti, latiStruttura, moduli, puntoSostegno, testoAltezze, viaLato, type GiuntoNodo, type LatoMondo } from './allestimento'
import { applica } from './americane/spazio'
import { arredo } from './arredi'
import { SimboloArredo } from './SimboloArredo'
import {
  APERTURE,
  SIMBOLI,
  ZONE,
  angoliOggetto,
  area,
  distanza,
  eOggetto,
  gradi,
  metri,
  metriQuadri,
  type Apparecchio,
  type Documento,
  type Livello,
  type Oggetto,
  type Parete,
  type Punto,
  type Quota,
  type Struttura,
  type Testo,
  type Voce,
  type Zona,
} from './modello'
import { disponi, larghezzaTesto, type Ingombro, type Scritta } from './scritte'
import { FormaApparecchio, FormaSostegno, Montante, TrattoAmericana, TrattoCurvo } from './Simboli'

/**
 * Disegno della planimetria in SVG, in METRI (1 unità = 1 m).
 * Chi lo usa mette il gruppo in scala (editor, anteprima, esportazione).
 * Colori "da carta": uguali sullo schermo e in stampa.
 *
 * pxPerM = quanti pixel di uscita vale un metro: serve per tenere testi e
 * linee sottili della stessa grandezza a ogni zoom. ui = quanto è grande
 * un "pixel di interfaccia" in uscita (1 sullo schermo, di più nei file).
 */

export const CARTA = '#ffffff'
export const INCHIOSTRO = '#1f2937'
const GRIGIO = '#6b7280'
const MISURA = '#334155'
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif'

type Props = {
  doc: Documento
  pxPerM: number
  ui?: number
  /** link dell'immagine di riferimento (se null non si disegna) */
  sfondoUrl?: string | null
  /** lunghezze dei muri e superfici delle zone */
  misure?: boolean
  /** aree di tocco e data-id per l'editor */
  interattivo?: boolean
  /** livello che si sta modificando: solo i suoi elementi si toccano */
  attivo?: Livello
  /** livello disegnato in trasparenza (quello che non si sta modificando) */
  tenue?: Livello | null
  /** false = senza strutture e apparecchi */
  allestimento?: boolean
  /** scritte più grandi (1,2 sugli schermi grandi: si guardano da più lontano) */
  carattere?: number
  /** anteprima piccola: solo nomi di oggetti e zone, niente sigle */
  miniatura?: boolean
  /** muro scelto: le sue misure le mostra l'editor, da toccare per cambiarle */
  senzaMisure?: string | null
  /** true = le strutture nascoste non si disegnano (nell'editor; nei file ci sono sempre) */
  nascondi?: boolean
}

/** Quanto sono ingrandite le scritte */
const Carattere = createContext(1)
/** Dove va una scritta, per chiave (null = non c'è posto) */
type Posto = (chiave: string) => Punto | null

/** Angolo di un testo lungo un segmento, sempre leggibile (mai capovolto) */
function angoloDritto(a: Punto, b: Punto): number {
  let g = gradi(Math.atan2(b.y - a.y, b.x - a.x))
  if (g > 90) g -= 180
  if (g <= -90) g += 180
  return g
}

/**
 * Scritta di grandezza fissa sullo schermo. Il testo si compone in pixel
 * (font-size normale) e poi si rimpicciolisce con scale(u): con un
 * font-size minuscolo in metri Chrome sovrappone le lettere.
 */
function Etichetta({ p, testo, u, dim = 11, angolo = 0, colore = INCHIOSTRO, grassetto = false }: { p: Punto | null; testo: string; u: number; dim?: number; angolo?: number; colore?: string; grassetto?: boolean }) {
  const f = useContext(Carattere)
  if (!p) return null
  return (
    <text
      transform={`translate(${p.x} ${p.y})${angolo ? ` rotate(${angolo})` : ''} scale(${u * f})`}
      fontSize={dim}
      fontFamily={FONT}
      fontWeight={grassetto ? 700 : 500}
      textAnchor="middle"
      dominantBaseline="central"
      fill={colore}
      stroke={CARTA}
      strokeWidth={3}
      strokeLinejoin="round"
      paintOrder="stroke"
      pointerEvents="none"
    >
      {testo}
    </text>
  )
}

function misureLati(id: string, { punti, chiusa, spessore }: Parete, u: number, f: number, verificata: boolean): (Scritta & { angolo: number })[] {
  // verso esterno: dipende dal senso in cui è stato disegnato il perimetro
  let s = 0
  for (let i = 0; i < punti.length; i++) {
    const a = punti[i]
    const b = punti[(i + 1) % punti.length]
    s += a.x * b.y - b.x * a.y
  }
  const verso = chiusa && s < 0 ? -1 : 1
  const lati = chiusa ? punti.length : punti.length - 1
  const testi: (Scritta & { angolo: number })[] = []
  for (let i = 0; i < lati; i++) {
    const a = punti[i]
    const b = punti[(i + 1) % punti.length]
    const l = distanza(a, b)
    if (l < 40 * u) continue // lato troppo corto per scriverci sopra
    const nx = ((b.y - a.y) / l) * verso
    const ny = (-(b.x - a.x) / l) * verso
    const d = spessore / 2 + 9 * u * f
    const posti = [0.5, 0.35, 0.65].flatMap((k) => [1, -1].map((v) => ({ x: a.x + (b.x - a.x) * k + nx * d * v, y: a.y + (b.y - a.y) * k + ny * d * v })))
    testi.push({ chiave: `${id}:${i}`, testo: metri(l, verificata), dim: 10.5 * f, posti, angolo: angoloDritto(a, b) })
  }
  return testi
}

function DisegnoParete({ p, u, misure, verificata, interattivo, posto }: { p: Parete; u: number; misure: boolean; verificata: boolean; interattivo: boolean; posto: Posto }) {
  const pts = p.punti.map((q) => `${q.x},${q.y}`).join(' ')
  const Forma = p.chiusa ? 'polygon' : 'polyline'
  return (
    <g data-id={interattivo ? p.id : undefined}>
      <Forma
        points={pts}
        fill="none"
        stroke={INCHIOSTRO}
        strokeWidth={Math.max(p.spessore, 2 * u)}
        strokeLinejoin="miter"
        strokeMiterlimit={8}
        strokeLinecap={p.chiusa ? undefined : 'square'}
        pointerEvents="none"
      />
      {interattivo && <Forma points={pts} fill="none" stroke="transparent" strokeWidth={Math.max(p.spessore, 22 * u)} pointerEvents="stroke" />}
      {misure && misureLati(p.id, p, u, 1, verificata).map((m) => <Etichetta key={m.chiave} p={posto(m.chiave)} testo={m.testo} u={u} dim={10.5} angolo={m.angolo} colore={MISURA} />)}
    </g>
  )
}

/** I tratti dritti dei muri: le scritte ci stanno accanto, non sopra (gli obliqui si lasciano stare) */
function ingombriParete(p: Parete, u: number): Ingombro[] {
  return p.punti.flatMap((a, i) => {
    const b = p.punti[i + 1] ?? (p.chiusa ? p.punti[0] : null)
    if (!b) return []
    const l = Math.abs(b.x - a.x)
    const h = Math.abs(b.y - a.y)
    if (Math.min(l, h) > 0.02 * Math.max(l, h)) return []
    // (+2 px: «disponi» li toglie)
    const s = Math.max(p.spessore, 2 * u) + 2 * u
    return [{ id: p.id, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, l: l + s, h: h + s }]
  })
}

/** Palco, auto, sedie, transenne: i nomi delle zone ci stanno accanto (sui tetti no: lì sotto c'è posto) */
function ingombroArredo(o: Oggetto): Ingombro[] {
  const a = arredo(o)
  if (o.tipo !== 'palco' && (!a || a.copertura)) return []
  const xs = angoliOggetto(o).map((p) => p.x)
  const ys = angoliOggetto(o).map((p) => p.y)
  return [{ id: o.id, x: o.x, y: o.y, l: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }]
}

/** I lati dritti e orizzontali o verticali di un'americana */
function ingombriStruttura(s: Struttura, sezione: number, u: number): Ingombro[] {
  return latiStruttura(s).flatMap((x) => {
    const r = x.stesa
    if (!r) return []
    const l = Math.abs(r.b.x - r.a.x)
    const h = Math.abs(r.b.y - r.a.y)
    if (Math.min(l, h) > 0.02 * Math.max(l, h)) return []
    return [{ id: s.id, x: (r.a.x + r.b.x) / 2, y: (r.a.y + r.b.y) / 2, l: l + sezione + 2 * u, h: h + sezione + 2 * u }]
  })
}

function centro(punti: Punto[]): Punto {
  const s = punti.reduce((a, p) => ({ x: a.x + p.x, y: a.y + p.y }), { x: 0, y: 0 })
  return { x: s.x / punti.length, y: s.y / punti.length }
}

/** Nome e superficie della zona: al centro, o in un angolo libero se sopra ci sono apparecchi */
function scritteZona(z: Zona, u: number, f: number, misure: boolean, verificata: boolean): Scritta {
  const c = centro(z.punti)
  const nome = z.etichetta || ZONE[z.genere].nome
  const sup = misure ? metriQuadri(area(z.punti), verificata) : ''
  const testo = nome.length > sup.length ? nome : sup
  const ys = z.punti.map((q) => q.y)
  const xs = z.punti.map((q) => q.x)
  const mh = (misure ? 17 : 10) * u * f
  const ml = (larghezzaTesto(testo, 12 * f) / 2 + 4) * u
  const [su, giu, sx, dx] = [Math.min(...ys) + mh, Math.max(...ys) - mh, Math.min(...xs) + ml, Math.max(...xs) - ml]
  // prima i posti dentro la zona, poi quelli appena fuori
  const posti = [c, { x: c.x, y: su }, { x: c.x, y: giu }, { x: sx, y: su }, { x: dx, y: su }, { x: sx, y: giu }, { x: dx, y: giu }, { x: sx, y: c.y }, { x: dx, y: c.y }, { x: dx + 2 * ml, y: c.y }, { x: sx - 2 * ml, y: c.y }, { x: c.x, y: su - 2 * mh }, { x: c.x, y: giu + 2 * mh }]
  return { chiave: z.id, testo, dim: 12 * f, righe: misure ? 2 : 1, posti, sempre: true }
}

function DisegnoZona({ z, u, misure, verificata, interattivo, posto }: { z: Zona; u: number; misure: boolean; verificata: boolean; interattivo: boolean; posto: Posto }) {
  const f = useContext(Carattere)
  const colore = ZONE[z.genere].colore
  const c = posto(z.id) ?? centro(z.punti)
  const nome = z.etichetta || ZONE[z.genere].nome
  return (
    <g data-id={interattivo ? z.id : undefined}>
      <polygon
        points={z.punti.map((q) => `${q.x},${q.y}`).join(' ')}
        fill={colore}
        fillOpacity={0.13}
        stroke={colore}
        strokeWidth={1.6 * u}
        strokeDasharray={`${7 * u} ${4 * u}`}
        pointerEvents={interattivo ? 'visiblePainted' : 'none'}
      />
      <Etichetta p={{ x: c.x, y: c.y - (misure ? 7 * u * f : 0) }} testo={nome} u={u} dim={12} colore={colore} grassetto />
      {misure && <Etichetta p={{ x: c.x, y: c.y + 8 * u * f }} testo={metriQuadri(area(z.punti), verificata)} u={u} dim={10.5} colore={MISURA} />}
    </g>
  )
}

function Freccia({ da, a, u, colore, spessore = 2 }: { da: Punto; a: Punto; u: number; colore: string; spessore?: number }) {
  const ang = Math.atan2(a.y - da.y, a.x - da.x)
  const l = Math.min(0.35, distanza(da, a) * 0.45)
  const p1 = { x: a.x - l * Math.cos(ang - 0.45), y: a.y - l * Math.sin(ang - 0.45) }
  const p2 = { x: a.x - l * Math.cos(ang + 0.45), y: a.y - l * Math.sin(ang + 0.45) }
  return (
    <g stroke={colore} strokeWidth={spessore * u} strokeLinecap="round" strokeLinejoin="round" fill="none">
      <line x1={da.x} y1={da.y} x2={a.x} y2={a.y} />
      <polyline points={`${p1.x},${p1.y} ${a.x},${a.y} ${p2.x},${p2.y}`} />
    </g>
  )
}

/** Simbolo dell'oggetto in coordinate locali (centro in 0,0, non ruotato) */
export function Simbolo({ o, u }: { o: Oggetto; u: number }) {
  const w = o.larghezza
  const d = o.profondita
  const x0 = -w / 2
  const y0 = -d / 2
  const linea = 1.5 * u
  switch (o.tipo) {
    case 'porta': {
      const m = o.specchio ? -1 : 1
      const cerniera = { x: (-w / 2) * m, y: d / 2 }
      return (
        <>
          <rect x={x0} y={y0} width={w} height={d} fill={CARTA} />
          <line x1={x0} y1={y0} x2={x0} y2={-y0} stroke={INCHIOSTRO} strokeWidth={linea} />
          <line x1={-x0} y1={y0} x2={-x0} y2={-y0} stroke={INCHIOSTRO} strokeWidth={linea} />
          <line x1={cerniera.x} y1={cerniera.y} x2={cerniera.x} y2={cerniera.y + w} stroke={INCHIOSTRO} strokeWidth={2 * u} />
          <path
            d={`M ${cerniera.x} ${cerniera.y + w} A ${w} ${w} 0 0 ${o.specchio ? 1 : 0} ${(w / 2) * m} ${d / 2}`}
            fill="none"
            stroke={INCHIOSTRO}
            strokeWidth={u}
            strokeDasharray={`${4 * u} ${3 * u}`}
          />
        </>
      )
    }
    case 'finestra':
      return (
        <>
          <rect x={x0} y={y0} width={w} height={d} fill={CARTA} stroke={INCHIOSTRO} strokeWidth={linea} />
          <line x1={x0} y1={-d / 6} x2={-x0} y2={-d / 6} stroke={INCHIOSTRO} strokeWidth={u} />
          <line x1={x0} y1={d / 6} x2={-x0} y2={d / 6} stroke={INCHIOSTRO} strokeWidth={u} />
        </>
      )
    case 'colonna':
      return <ellipse rx={w / 2} ry={d / 2} fill={GRIGIO} stroke={INCHIOSTRO} strokeWidth={linea} />
    case 'pilastro':
      return <rect x={x0} y={y0} width={w} height={d} fill={GRIGIO} stroke={INCHIOSTRO} strokeWidth={linea} />
    case 'ostacolo':
      if (arredo(o)) return <SimboloArredo modello={o.modello} larghezza={w} profondita={d} u={u} />
      return (
        <>
          <rect x={x0} y={y0} width={w} height={d} fill="#d1d5db" stroke={INCHIOSTRO} strokeWidth={linea} />
          <path d={`M ${x0} ${y0} L ${-x0} ${-y0} M ${-x0} ${y0} L ${x0} ${-y0}`} stroke={INCHIOSTRO} strokeWidth={u} />
        </>
      )
    case 'palco':
      return (
        <>
          <rect x={x0} y={y0} width={w} height={d} fill="#e5e7eb" stroke={INCHIOSTRO} strokeWidth={linea} />
          <line x1={x0} y1={-y0} x2={-x0} y2={-y0} stroke={INCHIOSTRO} strokeWidth={4 * u} />
        </>
      )
    case 'scala': {
      const gradini: ReactNode[] = []
      const n = Math.min(60, Math.floor(d / 0.3))
      for (let i = 1; i <= n; i++) {
        const y = y0 + (d * i) / (n + 1)
        gradini.push(<line key={i} x1={x0} y1={y} x2={-x0} y2={y} stroke={INCHIOSTRO} strokeWidth={u} />)
      }
      return (
        <>
          <rect x={x0} y={y0} width={w} height={d} fill={CARTA} stroke={INCHIOSTRO} strokeWidth={linea} />
          {gradini}
          <Freccia da={{ x: 0, y: -y0 - Math.min(0.3, d * 0.1) }} a={{ x: 0, y: y0 + Math.min(0.3, d * 0.1) }} u={u} colore={INCHIOSTRO} spessore={1.6} />
        </>
      )
    }
    case 'uscita':
      return (
        <>
          <rect x={x0} y={y0} width={w} height={d} fill="#16a34a" />
          <Freccia da={{ x: 0, y: y0 }} a={{ x: 0, y: y0 - 0.9 }} u={u} colore="#16a34a" spessore={3} />
        </>
      )
    case 'accesso':
      return (
        <>
          <rect x={x0} y={y0} width={w} height={d} fill="#2563eb" />
          <Freccia da={{ x: 0, y: y0 - 0.95 }} a={{ x: 0, y: y0 - 0.1 }} u={u} colore="#2563eb" spessore={3} />
        </>
      )
  }
}

/** Area di tocco: tutto l'ingombro disegnato (con l'arco della porta e le frecce) */
function AreaTocco({ o }: { o: Oggetto }) {
  const w = o.larghezza
  const d = o.profondita
  let y0 = -d / 2
  let y1 = d / 2
  if (o.tipo === 'porta') y1 += w
  if (o.tipo === 'uscita' || o.tipo === 'accesso') y0 -= 1
  return <rect x={-w / 2 - 0.1} y={y0 - 0.1} width={w + 0.2} height={y1 - y0 + 0.2} fill="transparent" />
}

function etichettaOggetto(o: Oggetto): string {
  if (o.etichetta) return o.etichetta
  if (o.tipo === 'palco') return 'PALCO'
  if (o.tipo === 'uscita') return 'USCITA'
  return ''
}

function scritteOggetto(o: Oggetto, u: number, f: number, americane: Ingombro[]): Scritta | null {
  const testo = etichettaOggetto(o)
  if (!testo) return null
  // le scritte di aperture e oggetti piccoli vanno fuori, verso "dentro" (+y)
  const fuori = APERTURE.has(o.tipo) || Math.min(o.larghezza, o.profondita) < 30 * u
  const r = (o.rotazione * Math.PI) / 180
  const a = (dx: number, dy: number) => ({ x: o.x + dx * Math.cos(r) - dy * Math.sin(r), y: o.y + dx * Math.sin(r) + dy * Math.cos(r) })
  let posti = [a(0, 0), a(0, -o.profondita / 4), a(0, o.profondita / 4)]
  if (fuori) {
    // di fianco a un muro verticale la scritta è lunga: più lontana, così non ci finisce sopra
    const l = larghezzaTesto(testo, 11 * f) / 2
    const m = (Math.abs(Math.sin(r)) * l + Math.abs(Math.cos(r)) * 7 * f + 3) * u
    const dentro = o.profondita / 2 + m
    const primo = dentro + (o.tipo === 'porta' ? o.larghezza : 0)
    posti = [a(0, primo), ...(APERTURE.has(o.tipo) ? [18, 36, 54].map((k) => a(0, primo + k * u * f)) : []), a(0, -dentro - (o.tipo === 'uscita' ? 34 * u : 0)), a(0, dentro + 16 * u * f)]
  }
  return { chiave: o.id, testo, dim: 11 * f, posti, sempre: true, evita: fuori ? americane : undefined }
}

function DisegnoOggetto({ o, u, interattivo, posto }: { o: Oggetto; u: number; interattivo: boolean; posto: Posto }) {
  const testo = etichettaOggetto(o)
  return (
    <g data-id={interattivo ? o.id : undefined}>
      <g transform={`translate(${o.x} ${o.y}) rotate(${o.rotazione})`} pointerEvents={interattivo ? undefined : 'none'}>
        <Simbolo o={o} u={u} />
        {interattivo && <AreaTocco o={o} />}
      </g>
      {testo && <Etichetta p={posto(o.id)} testo={testo} u={u} dim={11} colore={o.tipo === 'uscita' ? '#15803d' : INCHIOSTRO} grassetto={o.tipo === 'palco' || o.tipo === 'uscita'} />}
    </g>
  )
}

function DisegnoQuota({ q, u, verificata, interattivo }: { q: Quota; u: number; verificata: boolean; interattivo: boolean }) {
  const l = distanza(q.a, q.b)
  const ang = Math.atan2(q.b.y - q.a.y, q.b.x - q.a.x)
  // trattino obliquo a 45° alle estremità, come nei disegni tecnici
  const t = 6 * u
  const tx = t * Math.cos(ang + Math.PI / 4)
  const ty = t * Math.sin(ang + Math.PI / 4)
  const nx = -Math.sin(ang)
  const ny = Math.cos(ang)
  const verso = angoloDritto(q.a, q.b) === gradi(ang) ? -1 : 1
  const f = useContext(Carattere)
  const m = { x: (q.a.x + q.b.x) / 2 + nx * 9 * u * f * verso, y: (q.a.y + q.b.y) / 2 + ny * 9 * u * f * verso }
  return (
    <g data-id={interattivo ? q.id : undefined}>
      <g stroke={MISURA} strokeWidth={1.2 * u} pointerEvents="none">
        <line x1={q.a.x} y1={q.a.y} x2={q.b.x} y2={q.b.y} />
        <line x1={q.a.x - tx} y1={q.a.y - ty} x2={q.a.x + tx} y2={q.a.y + ty} strokeWidth={2 * u} />
        <line x1={q.b.x - tx} y1={q.b.y - ty} x2={q.b.x + tx} y2={q.b.y + ty} strokeWidth={2 * u} />
      </g>
      {interattivo && <line x1={q.a.x} y1={q.a.y} x2={q.b.x} y2={q.b.y} stroke="transparent" strokeWidth={22 * u} />}
      {l > 0 && <Etichetta p={m} testo={q.etichetta || metri(l, verificata)} u={u} dim={11} angolo={angoloDritto(q.a, q.b)} colore={MISURA} grassetto />}
    </g>
  )
}

function DisegnoTesto({ t, interattivo }: { t: Testo; interattivo: boolean }) {
  // composto a 100 px e rimpicciolito all'altezza in metri (vedi Etichetta)
  return (
    <text
      data-id={interattivo ? t.id : undefined}
      transform={`translate(${t.x} ${t.y})${t.rotazione ? ` rotate(${t.rotazione})` : ''} scale(${t.altezza / 100})`}
      fontSize={100}
      fontFamily={FONT}
      fontWeight={600}
      textAnchor="middle"
      dominantBaseline="central"
      fill={INCHIOSTRO}
    >
      {t.etichetta}
    </text>
  )
}

const angoloLato = (l: LatoMondo) => {
  const ang = l.direzione(0.5)
  return ang > 90 || ang < -90 ? ang + 180 : ang
}
const nomeStruttura = (s: Struttura, elenco: Voce[]) => {
  const d = dettaglioStruttura(s, elenco)
  return `${s.nome} · ${testoAltezze(d.altezze)}${d.avvisi.length ? ' ⚠' : ''}`
}
/** Metri del lato come si vede dall'alto */
const lungoInPianta = (l: LatoMondo) => {
  if (l.piatto) return l.lunghezza
  const r = l.stesa
  return r ? distanza(r.a, r.b) : l.lunghezza
}
/** La sua misura: di un arco in piedi si vede la corda, la misura è quella lungo la curva */
const testoLungo = (l: LatoMondo, verificata: boolean) => `${!l.piatto && l.curva && l.stesa ? 'arco ' : ''}${metri(l.lunghezza, verificata)}`

/** Nome (fuori), sigle dei sostegni (verso l'esterno) e lunghezze dei lati (dentro) */
function scritteStruttura(s: Struttura, voci: Map<string, Voce>, u: number, f: number, misure: boolean, verificata: boolean): { nome: Scritta; sostegni: Scritta[]; misure: Scritta[] } {
  const elenco = [...voci.values()]
  const sez = Math.max(voci.get(s.voce)?.larghezza ?? 0.29, 6 * u)
  const latiM = latiStruttura(s)
  const centro = centroStruttura(s)
  /** punto lungo il lato, spostato di «d» verso fuori (verso 1) o dentro (−1) */
  const accanto = (l: LatoMondo, t: number, d: number, verso: 1 | -1): Punto => {
    const q = l.punto(t)
    const dir = (l.direzione(t) * Math.PI) / 180
    const n = { x: -Math.sin(dir), y: Math.cos(dir) }
    const segno = ((q.x - centro.x) * n.x + (q.y - centro.y) * n.y < 0 ? -1 : 1) * verso
    return { x: q.x + n.x * d * segno, y: q.y + n.y * d * segno }
  }
  // nome: accanto ai lati più lunghi, fuori o dentro. Mai lontano: sembrerebbe il nome di un'altra
  const testo = nomeStruttura(s, elenco)
  const meta = (larghezzaTesto(testo, 11 * f) / 2) * u
  const lunghi = [...latiM].sort((a, b) => lungoInPianta(b) - lungoInPianta(a))
  const distacco = (l: LatoMondo) => {
    const dir = (l.direzione(0.5) * Math.PI) / 180
    // accanto a un lato verticale la scritta (orizzontale) va scostata di mezza larghezza
    return sez / 2 + Math.abs(Math.sin(dir)) * meta + 12 * u * f
  }
  const nome: Scritta = {
    chiave: `${s.id}:nome`,
    testo,
    dim: 11 * f,
    posti: lunghi.slice(0, 4).flatMap((l) => [0.5, 0.25, 0.75, 0.05, 0.95].flatMap((t) => ([1, -1] as const).map((v) => accanto(l, t, distacco(l), v)))),
  }
  const sostegni = s.sostegni.flatMap((x): Scritta[] => {
    const t = voci.get(x.voce)
    if (!t || !s.lati[x.lato]) return []
    const p = puntoSostegno(s, x)
    const d = (t.simbolo === 'elevatrice' ? Math.max(t.larghezza / 2, sez) : sez) + 12 * u * f
    const base = Math.atan2(p.y - centro.y, p.x - centro.x)
    return [{ chiave: `${s.id}:s:${x.id}`, testo: `${t.sigla}.${x.numero}`, dim: 9.5 * f, di: x.id, posti: [0, 1, -1, 2, -2, 3, -3, 4].map((k) => ({ x: p.x + Math.cos(base + (k * Math.PI) / 4) * d, y: p.y + Math.sin(base + (k * Math.PI) / 4) * d })) }]
  })
  const lunghezze = misure
    ? latiM
        .filter((l) => lungoInPianta(l) >= 50 * u)
        .map((l): Scritta => {
          const o = sez / 2 + 9 * u * f
          return {
            chiave: `${s.id}:m${l.i}`,
            testo: testoLungo(l, verificata),
            dim: 10 * f,
            angolo: angoloLato(l),
            posti: ([-1, 1] as const).flatMap((v) => [0.5, 0.35, 0.65, 0.2, 0.8].map((t) => accanto(l, t, o, v))),
            facoltativa: true,
          }
        })
    : []
  return { nome, sostegni, misure: lunghezze }
}

const MANCA = '#dc2626'
const DA_CORREGGERE = '#d97706'

/**
 * Il pezzo su un nodo, com'è girato davvero: un cubo è un quadrato, un angolo
 * ha i suoi bracci lunghi quanto dice il catalogo. Dove nessun pezzo va bene
 * resta un cerchio rosso; arancione se è un giunto contato male da prima.
 */
function Giunto({ g, s, sez, c, u }: { g: GiuntoNodo; s: Struttura; sez: number; c: string; u: number }) {
  const p = s.nodi[g.nodo]
  // i lati che salgono dritti dall'alto non hanno braccio: lì si vede il montante
  const bracci = g.lati.flatMap((l) => {
    const d = viaLato(s, l.lato, l.capo).d
    const piano = Math.hypot(d[0], d[1])
    return piano < 0.02 ? [] : [{ x: d[0] / piano, y: -d[1] / piano, k: l.ingombro * piano }]
  })
  const segno = g.tipo === 'manca' ? MANCA : g.tipo === 'vecchio' ? DA_CORREGGERE : null
  const tinta = segno ?? c
  const h = sez / 2
  if (g.cubo) {
    const x = g.incastro ? applica(g.incastro.giro, [1, 0, 0]) : null
    const giro = x && Math.abs(x[2]) < 0.5 ? gradi(Math.atan2(-x[1], x[0])) : gradi(Math.atan2(bracci[0]?.y ?? 0, bracci[0]?.x ?? 1))
    const lato = sez * 1.05
    return (
      <g pointerEvents="none">
        <rect x={p.x - lato / 2} y={p.y - lato / 2} width={lato} height={lato} transform={`rotate(${giro} ${p.x} ${p.y})`} fill={c} fillOpacity={0.55} stroke={tinta} strokeWidth={u} />
        {segno && <Segno p={p} r={sez * 0.95} colore={segno} u={u} />}
      </g>
    )
  }
  // i bracci si sovrappongono sul nodo: un tracciato solo, così la tinta è una
  const punto = (b: { x: number; y: number }, lungo: number, largo: number) => `${p.x + b.x * lungo - b.y * largo},${p.y + b.y * lungo + b.x * largo}`
  const forma = bracci.map((b) => {
    const k = Math.max(b.k, h)
    return `M${punto(b, -h * 0.4, -h)}L${punto(b, k, -h)}L${punto(b, k, h)}L${punto(b, -h * 0.4, h)}Z`
  })
  return (
    <g pointerEvents="none">
      <path d={forma.join('')} fill={tinta} fillOpacity={0.34} />
      {bracci.map((b, i) => (
        <path key={i} d={`M${punto(b, Math.max(b.k, h), -h)}L${punto(b, Math.max(b.k, h), h)}`} stroke={tinta} strokeWidth={1.8 * u} fill="none" />
      ))}
      {segno && <Segno p={p} r={sez * 0.95} colore={segno} u={u} />}
    </g>
  )
}

/** Cerchio con «!»: qui c'è un giunto da guardare */
function Segno({ p, r, colore, u }: { p: Punto; r: number; colore: string; u: number }) {
  const dim = Math.max(r * 1.1, 11 * u)
  return (
    <>
      <circle cx={p.x} cy={p.y} r={Math.max(r, 10 * u)} fill="#ffffff" fillOpacity={0.8} stroke={colore} strokeWidth={2.2 * u} />
      <text x={p.x} y={p.y} fontSize={dim} fontWeight={800} fill={colore} textAnchor="middle" dominantBaseline="central">
        !
      </text>
    </>
  )
}

/**
 * Struttura vista dall'alto: lati col traliccio (anche curvi), cubi e angoli
 * sui nodi, sostegni (torri, torri elevatrici, motori) con la loro sigla,
 * nome con la quota (⚠ se c'è qualcosa da controllare) e lunghezze dei lati.
 */
function DisegnoStruttura({ s, voci, u, misure, verificata, interattivo, posto }: { s: Struttura; voci: Map<string, Voce>; u: number; misure: boolean; verificata: boolean; interattivo: boolean; posto: Posto }) {
  const voce = voci.get(s.voce) ?? null
  const elenco = [...voci.values()]
  const sez = Math.max(voce?.larghezza ?? 0.29, 6 * u)
  const c = voce?.colore ?? GRIGIO
  const latiM = latiStruttura(s)
  const g = giunti(s, voce, elenco)
  return (
    <g data-id={interattivo ? s.id : undefined}>
      {latiM.map((l) => {
        const r = l.stesa
        if (!r)
          return (
            <g key={l.i} pointerEvents="none">
              <TrattoCurvo l={l} s={sez} c={c} u={u} />
            </g>
          )
        const L = distanza(r.a, r.b)
        const montante = !l.piatto && L < sez / 2
        return (
          <g key={l.i} transform={`translate(${r.a.x} ${r.a.y}) rotate(${montante ? l.direzione(0.5) : gradi(Math.atan2(r.b.y - r.a.y, r.b.x - r.a.x))})`} pointerEvents="none">
            {montante ? <Montante s={sez} c={c} u={u} /> : <TrattoAmericana L={L} s={sez} c={c} u={u} />}
          </g>
        )
      })}
      {g.map((x, i) => x && <Giunto key={`g${i}`} g={x} s={s} sez={sez} c={c} u={u} />)}
      {s.sostegni.map((x) => {
        const t = voci.get(x.voce)
        if (!t || !s.lati[x.lato]) return null
        const p = puntoSostegno(s, x)
        return (
          <g key={x.id} pointerEvents="none">
            <g transform={`translate(${p.x} ${p.y})`}>
              <FormaSostegno simbolo={t.simbolo} s={sez} c={t.colore} u={u} ingombro={t.larghezza} />
            </g>
            <Etichetta p={posto(`${s.id}:s:${x.id}`)} testo={`${t.sigla}.${x.numero}`} u={u} dim={9.5} colore={t.colore} grassetto />
          </g>
        )
      })}
      {interattivo &&
        latiM.map((l) => (
          <polyline
            key={`h${l.i}`}
            points={l
              .punti()
              .map((q) => `${q.x},${q.y}`)
              .join(' ')}
            fill="none"
            stroke="transparent"
            strokeWidth={Math.max(sez, 22 * u)}
            strokeLinecap={l.piatto ? undefined : 'round'}
            pointerEvents="stroke"
          />
        ))}
      <Etichetta p={posto(`${s.id}:nome`)} testo={nomeStruttura(s, elenco)} u={u} dim={11} colore={c} grassetto />
      {misure &&
        latiM.map((l) => {
          if (lungoInPianta(l) < 50 * u) return null
          return <Etichetta key={`m${l.i}`} p={posto(`${s.id}:m${l.i}`)} testo={testoLungo(l, verificata)} u={u} dim={10} angolo={angoloLato(l)} colore={c} />
        })}
    </g>
  )
}

const siglaApparecchio = (a: Apparecchio, voce: Voce) => `${voce.sigla}.${a.numero}${a.quantita > 1 && voce.simbolo !== 'ledwall' ? ` ×${a.quantita}` : ''}${a.etichetta ? ` ${a.etichetta}` : ''}`

/** Larghezza e profondità disegnate: mai più piccole di quello che si vede e si tocca */
function misureSimbolo(a: Apparecchio, voce: Voce, u: number) {
  return { w: Math.max(a.larghezza, 12 * u), d: Math.max(a.profondita, (SIMBOLI[voce.simbolo].superficie ? 6 : 12) * u) }
}

/** Quanto occupa il simbolo, già girato */
function ingombroApparecchio(a: Apparecchio, voce: Voce, u: number): Ingombro {
  const { w, d } = misureSimbolo(a, voce, u)
  const r = (a.rotazione * Math.PI) / 180
  const c = Math.abs(Math.cos(r))
  const n = Math.abs(Math.sin(r))
  return { id: a.id, x: a.x, y: a.y, l: w * c + d * n, h: w * n + d * c }
}

/** Sigla: dietro (dalla parte opposta al fronte), se no davanti o di fianco */
function scritteApparecchio(a: Apparecchio, voce: Voce, u: number, f: number): Scritta {
  const testo = siglaApparecchio(a, voce)
  const { l, h } = ingombroApparecchio(a, voce, u)
  const su = h / 2 + 9 * u * f
  const lato = l / 2 + (larghezzaTesto(testo, 10 * f) / 2 + 2) * u
  const r = (a.rotazione * Math.PI) / 180
  const giri: Punto[] = [
    { x: 0, y: -su },
    { x: lato, y: 0 },
    { x: 0, y: su },
    { x: -lato, y: 0 },
  ]
  // si comincia dal lato «dietro» più vicino alla rotazione, poi l'opposto, poi i fianchi
  const k = ((Math.round(r / (Math.PI / 2)) % 4) + 4) % 4
  const posti = [k, k + 2, k + 1, k + 3].map((i) => ({ x: a.x + giri[i % 4].x, y: a.y + giri[i % 4].y }))
  // un ledwall è largo: la sigla può stare lungo tutto il bordo, anche una riga più in là
  if (SIMBOLI[voce.simbolo].superficie)
    for (const k of [0, 14]) for (const t of [0.25, -0.25, 0.45, -0.45, 0]) for (const v of [1, -1]) posti.push(l >= h ? { x: a.x + l * t, y: a.y + v * (su + k * u * f) } : { x: a.x + v * (lato + k * u * f), y: a.y + h * t })
  return { chiave: a.id, testo, dim: 10 * f, posti, di: a.id }
}

/** Apparecchio: simbolo del suo genere nel colore del tipo, con sigla e numero */
function DisegnoApparecchio({ a, voce, u, interattivo, posto }: { a: Apparecchio; voce: Voce; u: number; interattivo: boolean; posto: Posto }) {
  const { w, d } = misureSimbolo(a, voce, u)
  return (
    <g data-id={interattivo ? a.id : undefined}>
      <g transform={`translate(${a.x} ${a.y}) rotate(${a.rotazione})`} pointerEvents={interattivo ? undefined : 'none'}>
        <FormaApparecchio simbolo={voce.simbolo} w={w} d={d} c={voce.colore} u={u} moduli={voce.simbolo === 'ledwall' ? moduli(a, voce).l : 0} />
        {interattivo && <rect x={-w / 2 - 6 * u} y={-d / 2 - 6 * u} width={w + 12 * u} height={d + 12 * u} fill="transparent" />}
      </g>
      <Etichetta p={posto(a.id)} testo={siglaApparecchio(a, voce)} u={u} dim={10} colore={voce.colore} grassetto />
    </g>
  )
}

export const Disegno = memo(function Disegno({ doc, pxPerM, ui = 1, sfondoUrl, misure = true, interattivo = false, attivo, tenue = null, allestimento = true, nascondi = false, carattere = 1, miniatura = false, senzaMisure = null }: Props) {
  const u = ui / pxPerM
  const v = doc.scalaVerificata
  const s = doc.sfondo
  // in modifica si toccano solo gli elementi del livello attivo
  const tocca = (l: Livello) => interattivo && (!attivo || attivo === l)
  const opac = (l: Livello) => (tenue === l ? 0.3 : undefined)
  const zone = doc.elementi.filter((e): e is Zona => e.tipo === 'zona')
  const pareti = doc.elementi.filter((e): e is Parete => e.tipo === 'parete')
  const oggetti = doc.elementi.filter(eOggetto)
  // dal basso: palchi, tetti (gazebo, tendoni), gli altri oggetti, poi le aperture (che "tagliano" il muro)
  const strato = (o: Oggetto) => (APERTURE.has(o.tipo) ? 3 : o.tipo === 'palco' ? 0 : arredo(o)?.copertura ? 1 : 2)
  const ordinati = [...oggetti].sort((a, b) => strato(a) - strato(b))
  const voci = new Map(doc.voci.map((x) => [x.id, x]))
  const strutture = allestimento ? doc.elementi.filter((e): e is Struttura => e.tipo === 'struttura' && !(nascondi && e.nascosta) && e.lati.length > 0) : []
  // dall'alto: prima quello che sta più in basso
  const apparecchi = allestimento ? doc.elementi.filter((e): e is Apparecchio => e.tipo === 'apparecchio').sort((a, b) => a.quota - b.quota) : []
  // dove va ogni scritta: prima le più importanti, che prendono i posti migliori
  const f = carattere
  const perStruttura = strutture.map((x) => scritteStruttura(x, voci, u, f, misure, v))
  const conVoce = apparecchi.flatMap((a) => {
    const voce = voci.get(a.voce)
    return voce ? [{ a, voce }] : []
  })
  const americane = strutture.flatMap((x) => ingombriStruttura(x, voci.get(x.voce)?.larghezza ?? 0.29, u))
  const mappa = disponi(
    [
      ...doc.elementi.flatMap((e): Scritta[] =>
        e.tipo === 'testo'
          ? [{ chiave: e.id, testo: e.etichetta, dim: e.altezza / u, angolo: e.rotazione, posti: [e], sempre: true }]
          : e.tipo === 'quota'
            ? [{ chiave: e.id, testo: e.etichetta || metri(distanza(e.a, e.b), v), dim: 11 * f, angolo: angoloDritto(e.a, e.b), posti: [{ x: (e.a.x + e.b.x) / 2, y: (e.a.y + e.b.y) / 2 }], sempre: true }]
            : [],
      ),
      ...oggetti.flatMap((o) => scritteOggetto(o, u, f, americane) ?? []),
      ...zone.map((z) => scritteZona(z, u, f, misure, v)),
      // in miniatura le sigle sono puntini illeggibili: bastano i simboli
      ...(miniatura ? [] : [...perStruttura.map((x) => x.nome), ...perStruttura.flatMap((x) => x.sostegni), ...conVoce.map(({ a, voce }) => scritteApparecchio(a, voce, u, f))]),
      ...(misure ? pareti.filter((p) => p.id !== senzaMisure).flatMap((p) => misureLati(p.id, p, u, f, v)) : []),
      ...(miniatura ? [] : perStruttura.flatMap((x) => x.misure)),
    ],
    [...conVoce.filter((x) => !SIMBOLI[x.voce.simbolo].superficie).map(({ a, voce }) => ingombroApparecchio(a, voce, u)), ...pareti.flatMap((p) => ingombriParete(p, u)), ...oggetti.flatMap(ingombroArredo)],
    u,
    // nei file (ui > 1) c'è tutto: lì non si può ingrandire per leggere
    ui <= 1,
  )
  const posto: Posto = (k) => mappa.get(k) ?? null
  const ia = tocca('ambiente')
  const il = tocca('allestimento')
  return (
    <Carattere.Provider value={f}>
    <g>
      {s && s.visibile && sfondoUrl && (
        <image
          href={sfondoUrl}
          x={s.x}
          y={s.y}
          width={s.larghezzaPx * s.metriPerPixel}
          height={s.altezzaPx * s.metriPerPixel}
          opacity={s.opacita}
          preserveAspectRatio="none"
          pointerEvents="none"
        />
      )}
      <g opacity={opac('ambiente')}>
        {zone.map((z) => (
          <DisegnoZona posto={posto} key={z.id} z={z} u={u} misure={misure} verificata={v} interattivo={ia} />
        ))}
        {pareti.map((p) => (
          <DisegnoParete posto={posto} key={p.id} p={p} u={u} misure={misure && p.id !== senzaMisure} verificata={v} interattivo={ia} />
        ))}
        {ordinati.map((o) => (
          <DisegnoOggetto posto={posto} key={o.id} o={o} u={u} interattivo={ia} />
        ))}
      </g>
      {(strutture.length > 0 || apparecchi.length > 0) && (
        <g opacity={opac('allestimento')}>
          {strutture.map((x) => (
            <DisegnoStruttura posto={posto} key={x.id} s={x} voci={voci} u={u} misure={misure} verificata={v} interattivo={il} />
          ))}
          {apparecchi.map((a) => {
            const voce = voci.get(a.voce)
            return voce ? <DisegnoApparecchio posto={posto} key={a.id} a={a} voce={voce} u={u} interattivo={il} /> : null
          })}
        </g>
      )}
      <g opacity={opac('ambiente')}>
        {doc.elementi.map((e) =>
          e.tipo === 'quota' ? (
            <DisegnoQuota key={e.id} q={e} u={u} verificata={v} interattivo={ia} />
          ) : e.tipo === 'testo' ? (
            <DisegnoTesto key={e.id} t={e} interattivo={ia} />
          ) : null,
        )}
      </g>
    </g>
    </Carattere.Provider>
  )
})
