import { memo, type ReactNode } from 'react'
import { centroStruttura, dettaglioStruttura, giunti, latiStruttura, moduli, puntoSostegno } from './allestimento'
import {
  APERTURE,
  SIMBOLI,
  ZONE,
  area,
  distanza,
  eOggetto,
  gradi,
  metri,
  metriQuadri,
  direzioneLato,
  puntiLato,
  puntoLato,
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
import { FormaApparecchio, FormaSostegno, TrattoAmericana, TrattoCurvo } from './Simboli'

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
  /** true = le strutture nascoste non si disegnano (nell'editor; nei file ci sono sempre) */
  nascondi?: boolean
}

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
function Etichetta({ x, y, testo, u, dim = 11, angolo = 0, colore = INCHIOSTRO, grassetto = false }: { x: number; y: number; testo: string; u: number; dim?: number; angolo?: number; colore?: string; grassetto?: boolean }) {
  return (
    <text
      transform={`translate(${x} ${y})${angolo ? ` rotate(${angolo})` : ''} scale(${u})`}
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

function MisureLati({ punti, chiusa, scostamento, u, verificata }: { punti: Punto[]; chiusa: boolean; scostamento: number; u: number; verificata: boolean }) {
  // verso esterno: dipende dal senso in cui è stato disegnato il perimetro
  let s = 0
  for (let i = 0; i < punti.length; i++) {
    const a = punti[i]
    const b = punti[(i + 1) % punti.length]
    s += a.x * b.y - b.x * a.y
  }
  const verso = chiusa && s < 0 ? -1 : 1
  const lati = chiusa ? punti.length : punti.length - 1
  const testi: ReactNode[] = []
  for (let i = 0; i < lati; i++) {
    const a = punti[i]
    const b = punti[(i + 1) % punti.length]
    const l = distanza(a, b)
    if (l < 40 * u) continue // lato troppo corto per scriverci sopra
    const nx = ((b.y - a.y) / l) * verso
    const ny = (-(b.x - a.x) / l) * verso
    const d = scostamento + 9 * u
    const x = (a.x + b.x) / 2 + nx * d
    const y = (a.y + b.y) / 2 + ny * d
    testi.push(<Etichetta key={i} x={x} y={y} testo={metri(l, verificata)} u={u} dim={10.5} angolo={angoloDritto(a, b)} colore={MISURA} />)
  }
  return <>{testi}</>
}

function DisegnoParete({ p, u, misure, verificata, interattivo }: { p: Parete; u: number; misure: boolean; verificata: boolean; interattivo: boolean }) {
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
      {misure && <MisureLati punti={p.punti} chiusa={p.chiusa} scostamento={p.spessore / 2} u={u} verificata={verificata} />}
    </g>
  )
}

function centro(punti: Punto[]): Punto {
  const s = punti.reduce((a, p) => ({ x: a.x + p.x, y: a.y + p.y }), { x: 0, y: 0 })
  return { x: s.x / punti.length, y: s.y / punti.length }
}

function DisegnoZona({ z, u, misure, verificata, interattivo }: { z: Zona; u: number; misure: boolean; verificata: boolean; interattivo: boolean }) {
  const colore = ZONE[z.genere].colore
  const c = centro(z.punti)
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
      <Etichetta x={c.x} y={c.y - (misure ? 7 * u : 0)} testo={nome} u={u} dim={12} colore={colore} grassetto />
      {misure && <Etichetta x={c.x} y={c.y + 8 * u} testo={metriQuadri(area(z.punti), verificata)} u={u} dim={10.5} colore={MISURA} />}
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
function Simbolo({ o, u }: { o: Oggetto; u: number }) {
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

function DisegnoOggetto({ o, u, interattivo }: { o: Oggetto; u: number; interattivo: boolean }) {
  const testo = etichettaOggetto(o)
  // le scritte di aperture e oggetti piccoli vanno fuori, verso "dentro" (+y)
  const fuori = APERTURE.has(o.tipo) || Math.min(o.larghezza, o.profondita) < 30 * u
  let pos = { x: o.x, y: o.y }
  if (fuori) {
    const sp = o.profondita / 2 + (o.tipo === 'porta' ? o.larghezza : 0) + 10 * u
    const r = (o.rotazione * Math.PI) / 180
    pos = { x: o.x - Math.sin(r) * sp, y: o.y + Math.cos(r) * sp }
  }
  return (
    <g data-id={interattivo ? o.id : undefined}>
      <g transform={`translate(${o.x} ${o.y}) rotate(${o.rotazione})`} pointerEvents={interattivo ? undefined : 'none'}>
        <Simbolo o={o} u={u} />
        {interattivo && <AreaTocco o={o} />}
      </g>
      {testo && <Etichetta x={pos.x} y={pos.y} testo={testo} u={u} dim={11} colore={o.tipo === 'uscita' ? '#15803d' : INCHIOSTRO} grassetto={o.tipo === 'palco' || o.tipo === 'uscita'} />}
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
  const m = { x: (q.a.x + q.b.x) / 2 + nx * 9 * u * verso, y: (q.a.y + q.b.y) / 2 + ny * 9 * u * verso }
  return (
    <g data-id={interattivo ? q.id : undefined}>
      <g stroke={MISURA} strokeWidth={1.2 * u} pointerEvents="none">
        <line x1={q.a.x} y1={q.a.y} x2={q.b.x} y2={q.b.y} />
        <line x1={q.a.x - tx} y1={q.a.y - ty} x2={q.a.x + tx} y2={q.a.y + ty} strokeWidth={2 * u} />
        <line x1={q.b.x - tx} y1={q.b.y - ty} x2={q.b.x + tx} y2={q.b.y + ty} strokeWidth={2 * u} />
      </g>
      {interattivo && <line x1={q.a.x} y1={q.a.y} x2={q.b.x} y2={q.b.y} stroke="transparent" strokeWidth={22 * u} />}
      {l > 0 && <Etichetta x={m.x} y={m.y} testo={q.etichetta || metri(l, verificata)} u={u} dim={11} angolo={angoloDritto(q.a, q.b)} colore={MISURA} grassetto />}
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

/**
 * Struttura vista dall'alto: lati col traliccio (anche curvi), cubi e angoli
 * sui nodi, sostegni (torri, torri elevatrici, motori) con la loro sigla,
 * nome con la quota (⚠ se c'è qualcosa da controllare) e lunghezze dei lati.
 */
function DisegnoStruttura({ s, voci, u, misure, verificata, interattivo }: { s: Struttura; voci: Map<string, Voce>; u: number; misure: boolean; verificata: boolean; interattivo: boolean }) {
  const voce = voci.get(s.voce) ?? null
  const elenco = [...voci.values()]
  const sez = Math.max(voce?.larghezza ?? 0.29, 6 * u)
  const c = voce?.colore ?? GRIGIO
  const latiM = latiStruttura(s)
  const g = giunti(s, voce, elenco)
  const avvisi = dettaglioStruttura(s, elenco).avvisi.length
  const centro = centroStruttura(s)
  // nome dal lato più lungo, verso l'esterno
  let lungo = latiM[0]
  for (const l of latiM) if (l.lunghezza > lungo.lunghezza) lungo = l
  const mezzo = puntoLato(lungo.a, lungo.b, lungo.curva, 0.5)
  const dir = (direzioneLato(lungo.a, lungo.b, lungo.curva, 0.5) * Math.PI) / 180
  let nx = -Math.sin(dir)
  let ny = Math.cos(dir)
  if ((mezzo.x - centro.x) * nx + (mezzo.y - centro.y) * ny < 0) {
    nx = -nx
    ny = -ny
  }
  const off = sez / 2 + 12 * u
  const titolo = `${s.nome} · ↑ ${metri(s.quota)}${avvisi ? ' ⚠' : ''}`
  return (
    <g data-id={interattivo ? s.id : undefined}>
      {latiM.map((l) =>
        l.curva === 0 ? (
          <g key={l.i} transform={`translate(${l.a.x} ${l.a.y}) rotate(${gradi(Math.atan2(l.b.y - l.a.y, l.b.x - l.a.x))})`} pointerEvents="none">
            <TrattoAmericana L={distanza(l.a, l.b)} s={sez} c={c} u={u} />
          </g>
        ) : (
          <g key={l.i} pointerEvents="none">
            <TrattoCurvo a={l.a} b={l.b} curva={l.curva} s={sez} c={c} u={u} />
          </g>
        ),
      )}
      {g.map((tipo, i) => {
        if (!tipo) return null
        const p = s.nodi[i]
        const l = s.lati.find((x) => x.a === i || x.b === i)
        const ang = l ? direzioneLato(s.nodi[l.a], s.nodi[l.b], l.curva, l.a === i ? 0 : 1) : 0
        const lato = tipo === 'cubo' ? sez * 1.05 : sez
        return (
          <rect
            key={`g${i}`}
            x={p.x - lato / 2}
            y={p.y - lato / 2}
            width={lato}
            height={lato}
            transform={`rotate(${ang} ${p.x} ${p.y})`}
            fill={c}
            fillOpacity={tipo === 'cubo' ? 0.55 : 0.3}
            stroke={c}
            strokeWidth={u}
            pointerEvents="none"
          />
        )
      })}
      {s.sostegni.map((x) => {
        const t = voci.get(x.voce)
        if (!t || !s.lati[x.lato]) return null
        const p = puntoSostegno(s, x)
        const dx = p.x - centro.x
        const dy = p.y - centro.y
        const dl = Math.hypot(dx, dy) || 1
        const d = (t.simbolo === 'elevatrice' ? Math.max(t.larghezza / 2, sez) : sez) + 12 * u
        return (
          <g key={x.id} pointerEvents="none">
            <g transform={`translate(${p.x} ${p.y})`}>
              <FormaSostegno simbolo={t.simbolo} s={sez} c={t.colore} u={u} ingombro={t.larghezza} />
            </g>
            <Etichetta x={p.x + (dx / dl) * d} y={p.y + (dy / dl) * d} testo={`${t.sigla}.${x.numero}`} u={u} dim={9.5} colore={t.colore} grassetto />
          </g>
        )
      })}
      {interattivo &&
        latiM.map((l) => (
          <polyline
            key={`h${l.i}`}
            points={puntiLato(l.a, l.b, l.curva)
              .map((q) => `${q.x},${q.y}`)
              .join(' ')}
            fill="none"
            stroke="transparent"
            strokeWidth={Math.max(sez, 22 * u)}
            pointerEvents="stroke"
          />
        ))}
      <Etichetta x={mezzo.x + nx * off} y={mezzo.y + ny * off} testo={titolo} u={u} dim={11} colore={c} grassetto />
      {misure &&
        latiM.map((l) => {
          if (l.lunghezza < 50 * u) return null
          const q = puntoLato(l.a, l.b, l.curva, 0.5)
          const d0 = (direzioneLato(l.a, l.b, l.curva, 0.5) * Math.PI) / 180
          let mx = -Math.sin(d0)
          let my = Math.cos(d0)
          // le misure dentro, il nome fuori
          if ((q.x - centro.x) * mx + (q.y - centro.y) * my > 0) {
            mx = -mx
            my = -my
          }
          const o = sez / 2 + 9 * u
          const ang = gradi(d0)
          return <Etichetta key={`m${l.i}`} x={q.x + mx * o} y={q.y + my * o} testo={metri(l.lunghezza, verificata)} u={u} dim={10} angolo={ang > 90 || ang < -90 ? ang + 180 : ang} colore={c} />
        })}
    </g>
  )
}

/** Apparecchio: simbolo del suo genere nel colore del tipo, con sigla e numero */
function DisegnoApparecchio({ a, voce, u, interattivo }: { a: Apparecchio; voce: Voce; u: number; interattivo: boolean }) {
  const superficie = SIMBOLI[voce.simbolo].superficie
  const w = Math.max(a.larghezza, 12 * u)
  const d = Math.max(a.profondita, (superficie ? 6 : 12) * u)
  const r = (a.rotazione * Math.PI) / 180
  // scritta dietro (dalla parte opposta al fronte)
  const sp = d / 2 + 9 * u
  const pos = { x: a.x + Math.sin(r) * sp, y: a.y - Math.cos(r) * sp }
  const testo = `${voce.sigla}.${a.numero}${a.quantita > 1 && voce.simbolo !== 'ledwall' ? ` ×${a.quantita}` : ''}${a.etichetta ? ` ${a.etichetta}` : ''}`
  return (
    <g data-id={interattivo ? a.id : undefined}>
      <g transform={`translate(${a.x} ${a.y}) rotate(${a.rotazione})`} pointerEvents={interattivo ? undefined : 'none'}>
        <FormaApparecchio simbolo={voce.simbolo} w={w} d={d} c={voce.colore} u={u} moduli={voce.simbolo === 'ledwall' ? moduli(a, voce).l : 0} />
        {interattivo && <rect x={-w / 2 - 6 * u} y={-d / 2 - 6 * u} width={w + 12 * u} height={d + 12 * u} fill="transparent" />}
      </g>
      <Etichetta x={pos.x} y={pos.y} testo={testo} u={u} dim={10} colore={voce.colore} grassetto />
    </g>
  )
}

export const Disegno = memo(function Disegno({ doc, pxPerM, ui = 1, sfondoUrl, misure = true, interattivo = false, attivo, tenue = null, allestimento = true, nascondi = false }: Props) {
  const u = ui / pxPerM
  const v = doc.scalaVerificata
  const s = doc.sfondo
  // in modifica si toccano solo gli elementi del livello attivo
  const tocca = (l: Livello) => interattivo && (!attivo || attivo === l)
  const opac = (l: Livello) => (tenue === l ? 0.3 : undefined)
  const zone = doc.elementi.filter((e): e is Zona => e.tipo === 'zona')
  const pareti = doc.elementi.filter((e): e is Parete => e.tipo === 'parete')
  const oggetti = doc.elementi.filter(eOggetto)
  // prima gli oggetti, poi le aperture (che "tagliano" il muro)
  const ordinati = [...oggetti.filter((o) => !APERTURE.has(o.tipo)), ...oggetti.filter((o) => APERTURE.has(o.tipo))]
  const voci = new Map(doc.voci.map((x) => [x.id, x]))
  const strutture = allestimento ? doc.elementi.filter((e): e is Struttura => e.tipo === 'struttura' && !(nascondi && e.nascosta) && e.lati.length > 0) : []
  // dall'alto: prima quello che sta più in basso
  const apparecchi = allestimento ? doc.elementi.filter((e): e is Apparecchio => e.tipo === 'apparecchio').sort((a, b) => a.quota - b.quota) : []
  const ia = tocca('ambiente')
  const il = tocca('allestimento')
  return (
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
          <DisegnoZona key={z.id} z={z} u={u} misure={misure} verificata={v} interattivo={ia} />
        ))}
        {pareti.map((p) => (
          <DisegnoParete key={p.id} p={p} u={u} misure={misure} verificata={v} interattivo={ia} />
        ))}
        {ordinati.map((o) => (
          <DisegnoOggetto key={o.id} o={o} u={u} interattivo={ia} />
        ))}
      </g>
      {(strutture.length > 0 || apparecchi.length > 0) && (
        <g opacity={opac('allestimento')}>
          {strutture.map((x) => (
            <DisegnoStruttura key={x.id} s={x} voci={voci} u={u} misure={misure} verificata={v} interattivo={il} />
          ))}
          {apparecchi.map((a) => {
            const voce = voci.get(a.voce)
            return voce ? <DisegnoApparecchio key={a.id} a={a} voce={voce} u={u} interattivo={il} /> : null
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
  )
})
