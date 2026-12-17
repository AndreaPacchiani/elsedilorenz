import { Maximize, Minus, Plus, SquareStack } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type PointerEvent as PE } from 'react'
import { conMouse } from '../../lib/mouse'
import { latiStruttura, spezzaLato, trasforma, type MappaLati } from './allestimento'
import { profilo } from './americane/quote'
import { per, piu, type V3 } from './americane/spazio'
import { Appesi, ARANCIO, GRIGIO, Misure, Sfondo, Sostegni, Tubi } from './DisegnoLato'
import { altezzaNodo, impostaArco, raggiCurvi } from './inAltezza'
import { metri, trovaVoce, type Documento, type Punto, type Struttura } from './modello'
import { muoviNodi } from './montaggio'
import { Segmenti } from './Segmenti'
import { aggancia, arcoTirato, asseVista, gruppiNodi, guide, misureVista, proietta, tenuta, tieni, tiraArco, type Fianco, type Guida, type PresaArco, type Tenuta, type Uz } from './vistaDiLato'

/**
 * Una struttura vista di lato: qui si cambiano altezze, pendenze e archi, che
 * dall'alto non si vedono. I tubi sono quelli veri, gli stessi del 3D; le
 * maniglie sono quelle della pianta (punti, «+» a metà) più un rombo per gli archi.
 */

const BLU = '#2563eb'
const K_MIN = 4
const K_MAX = 600
const stretto = (k: number) => Math.min(K_MAX, Math.max(K_MIN, k))

type Vista = { x: number; y: number; k: number }
type Maniglia = { tipo: 'nodo'; nodi: number[]; p: Uz } | { tipo: 'arco'; i: number; p: Uz } | { tipo: 'medio'; i: number; p: Uz }
type Trascina = {
  tipo: 'trascina'
  id: number
  /** il disegno com'era: si riparte sempre da lì */
  prima: Documento
  s: Struttura
  vista: Vista
  /** la struttura si vedeva tutta da sola: alla fine torna a vedersi tutta */
  auto: boolean
  da: Punto
} & (
  | { cosa: 'nodo'; nodi: number[]; era: Uz; sotto: number; guide: Guida[]; tenuta: Tenuta | null; mappa?: MappaLati }
  | { cosa: 'arco'; i: number; presa: PresaArco; raggi: number[] }
  | { cosa: 'tutta' }
)
type Attesa = { tipo: 'attesa'; id: number; inizio: Punto; maniglia: Maniglia | null; lato: number | null; mouse: boolean }
type Gesto = Attesa | Trascina | { tipo: 'pan'; id: number; inizio: Punto; vista: Vista } | { tipo: 'pinch'; d: number; c: Punto; vista: Vista }
type Segno = { guide: Guida[]; testo: string }

type Props = {
  doc: Documento
  s: Struttura | null
  strutture: Struttura[]
  scegli: (id: string) => void
  modificabile: boolean
  vertice: number | null
  lato: number | null
  setVertice: (i: number | null) => void
  setLato: (i: number | null) => void
  anteprima: (d: Documento) => void
  /** gesto lasciato perdere */
  rimetti: (d: Documento) => void
  /** gesto finito: prima = com'era all'inizio (per «Annulla») */
  concludi: (prima: Documento) => void
  /** perché quello che si trascina non può andare dov'è il dito */
  urto: string | null
  /** px coperti dai pannelli */
  coperto: { destra: number; basso: number }
}

export function VistaLato(p: Props) {
  if (p.s) return <Fianchi {...p} s={p.s} />
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-white p-8 text-center text-[#1f2937]">
      <div className="max-w-sm">
        <SquareStack className="mx-auto size-9 text-[#6b7280]" />
        <p className="mt-2 text-[16px] font-semibold">Di lato si vede un’americana alla volta</p>
        <p className="mt-1 text-[14px]">{p.strutture.length ? 'Scegline una:' : 'Qui non ce n’è ancora nessuna: mettila dalla pianta, poi torna qui per alzare i punti, inclinarla o farne un arco.'}</p>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {p.strutture.map((x) => (
            <button key={x.id} type="button" onClick={() => p.scegli(x.id)} className="min-h-11 rounded-full bg-[#2563eb] px-4 text-[15px] font-semibold text-white active:opacity-80">
              {x.nome}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

function Fianchi({ doc, s, strutture, scegli, modificabile, vertice, lato, setVertice, setLato, anteprima, rimetti, concludi, urto, coperto }: Props & { s: Struttura }) {
  const svg = useRef<SVGSVGElement>(null)
  const [dim, setDim] = useState<{ l: number; h: number } | null>(null)
  const [fianco, setFianco] = useState<Fianco>('davanti')
  /** vista spostata a mano (altrimenti la struttura si vede tutta, e si riadatta da sola) */
  const [mia, setMia] = useState<{ di: string; v: Vista } | null>(null)
  const [segno, setSegno] = useState<Segno | null>(null)
  /** mentre si trascina la direzione della vista non cambia */
  const [ferma, setFerma] = useState<V3 | null>(null)
  const puntatori = useRef(new Map<number, Punto>())
  const gesto = useRef<Gesto | null>(null)

  useEffect(() => {
    const nodo = svg.current
    if (!nodo) return
    const ro = new ResizeObserver(([e]) => setDim({ l: e.contentRect.width, h: e.contentRect.height }))
    ro.observe(nodo)
    return () => ro.disconnect()
  }, [])

  const voce = trovaVoce(doc, s.voce)
  const u = useMemo(() => ferma ?? asseVista(s, fianco), [ferma, s, fianco])
  const chiave = `${s.id}${fianco}`
  const libera = modificabile && !s.bloccata
  const base = profilo(s, voce).base

  const adattata = useMemo((): Vista => {
    if (!dim) return { x: 0, y: 0, k: 40 }
    const m = misureVista(s, voce, u)
    const l = Math.max(120, dim.l - coperto.destra)
    const h = Math.max(120, dim.h - coperto.basso)
    // al computer in basso a sinistra ci sono i pulsanti dello zoom: i piedi stanno più su
    const [bordo, sopra, sotto] = [l < 500 ? 52 : 120, 134, dim.l >= 1000 ? 96 : 50]
    const k = stretto(Math.min((l - bordo * 2) / Math.max(1, m.maxU - m.minU), (h - sopra - sotto) / (Math.max(m.cima, 2) - m.fondo), 160))
    return { k, x: l / 2 - ((m.minU + m.maxU) / 2) * k, y: h - sotto + m.fondo * k }
  }, [s, voce, u, dim, coperto.destra, coperto.basso])
  const v = mia?.di === chiave ? mia.v : adattata
  const S = (p: Uz): Punto => ({ x: p.u * v.k + v.x, y: v.y - p.z * v.k })
  const mondo = (p: Punto, w: Vista): Uz => ({ u: (p.x - w.x) / w.k, z: (w.y - p.y) / w.k })
  /** un punto della struttura (z sopra il nodo più basso) sullo schermo */
  const P = (p: V3): Punto => S(proietta(u, [p[0], p[1], p[2] + base]))

  const zoom = (f: number, c: Punto) => {
    const k = stretto(v.k * f)
    setMia({ di: chiave, v: { k, x: c.x - ((c.x - v.x) * k) / v.k, y: c.y - ((c.y - v.y) * k) / v.k } })
  }
  const zoomOra = useRef(zoom)
  useEffect(() => {
    zoomOra.current = zoom
  })
  useEffect(() => {
    const nodo = svg.current
    if (!nodo) return
    const ruota = (e: WheelEvent) => {
      e.preventDefault()
      const r = nodo.getBoundingClientRect()
      zoomOra.current(Math.exp((-e.deltaY * (e.deltaMode === 1 ? 16 : 1)) / (e.ctrlKey ? 100 : 500)), { x: e.clientX - r.left, y: e.clientY - r.top })
    }
    nodo.addEventListener('wheel', ruota, { passive: false })
    return () => nodo.removeEventListener('wheel', ruota)
  }, [])

  const nodi = useMemo(() => gruppiNodi(s, u, base), [s, u, base])
  const maniglie = useMemo((): Maniglia[] => {
    if (!libera) return []
    const r: Maniglia[] = []
    const visti: Uz[] = []
    for (const l of latiStruttura(s)) {
      const presa = tiraArco(l, u, base)
      const [a, b] = [proietta(u, l.p(0)), proietta(u, l.p(1))]
      const p = presa?.cima ?? proietta(u, piu(l.p(0.5), [0, 0, base]))
      // due lati uno dietro l'altro: una maniglia sola
      if (visti.some((q) => Math.hypot(q.u - p.u, q.z - p.z) < 0.02)) continue
      visti.push(p)
      if (l.curva ? presa : Math.hypot(a.u - b.u, a.z - b.z) * v.k > 60) r.push({ tipo: l.curva ? 'arco' : 'medio', i: l.i, p })
    }
    return [...r, ...nodi.map((g): Maniglia => ({ tipo: 'nodo', nodi: g.nodi, p: g }))]
  }, [s, libera, u, base, nodi, v.k])

  // ----- gesti -----
  const posizione = (e: PE<SVGSVGElement>): Punto => {
    const r = e.currentTarget.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const manigliaA = (q: Punto, px: number): Maniglia | null => {
    let best: Maniglia | null = null
    let d = px
    for (const m of maniglie) {
      const p = S(m.p)
      // a parità vince il punto
      const x = Math.hypot(p.x - q.x, p.y - q.y) + (m.tipo === 'nodo' ? 0 : 4)
      if (x < d) [best, d] = [m, x]
    }
    return best
  }
  const latoA = (q: Punto, px: number): number | null => {
    let best: number | null = null
    let d = Math.max(px, ((voce?.larghezza ?? 0.29) / 2) * v.k)
    for (const l of latiStruttura(s)) {
      const r = l.vicino((t) => {
        const p = P(l.p(t))
        return Math.hypot(p.x - q.x, p.y - q.y)
      })
      if (r.d < d) [best, d] = [l.i, r.d]
    }
    return best
  }

  const annullaGesto = () => {
    const g = gesto.current
    gesto.current = null
    if (g?.tipo !== 'trascina') return
    rimetti(g.prima)
    setSegno(null)
    setFerma(null)
    if (g.auto) setMia(null)
  }

  const giu = (e: PE<SVGSVGElement>) => {
    if (e.pointerType === 'mouse' && e.button === 2) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const q = posizione(e)
    puntatori.current.set(e.pointerId, q)
    if (puntatori.current.size === 2) {
      // secondo dito: zoom; si annulla quello che stava facendo il primo
      annullaGesto()
      const [a, b] = [...puntatori.current.values()]
      gesto.current = { tipo: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y), c: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, vista: v }
      return
    }
    if (puntatori.current.size > 2) return
    if (e.button === 1) {
      gesto.current = { tipo: 'pan', id: e.pointerId, inizio: q, vista: v }
      return
    }
    const mouse = e.pointerType === 'mouse'
    gesto.current = { tipo: 'attesa', id: e.pointerId, inizio: q, maniglia: manigliaA(q, mouse ? 14 : 24), lato: latoA(q, mouse ? 10 : 18), mouse }
  }

  /** Comincia a trascinare quello che c'era sotto il dito (o il foglio) */
  const inizia = (g: Attesa): Gesto => {
    if (!libera || (!g.maniglia && g.lato === null)) return { tipo: 'pan', id: g.id, inizio: g.inizio, vista: v }
    const comune = { tipo: 'trascina' as const, id: g.id, prima: doc, vista: v, auto: mia?.di !== chiave, da: g.inizio }
    // lo zoom non deve cambiare sotto il dito
    setMia({ di: chiave, v })
    setFerma(u)
    const m = g.maniglia
    if (m?.tipo === 'arco') {
      setLato(m.i)
      return { ...comune, s, cosa: 'arco', i: m.i, presa: tiraArco(latiStruttura(s)[m.i], u, base)!, raggi: raggiCurvi(voce) }
    }
    if (m) {
      // il «+» a metà aggiunge un punto e lo trascina
      const r = m.tipo === 'medio' ? spezzaLato(s, m.i) : null
      const x = r?.struttura ?? s
      const quali = m.tipo === 'nodo' ? m.nodi : [s.nodi.length]
      setVertice(quali[0])
      return { ...comune, s: x, cosa: 'nodo', nodi: quali, era: m.p, sotto: altezzaNodo(x, doc.voci, quali[0]), guide: guide(x, voce, u, profilo(x, voce).base, quali), tenuta: r ? null : tenuta(s, u, base, quali), mappa: r?.mappa }
    }
    return { ...comune, s, cosa: 'tutta' }
  }

  const muovi = (e: PE<SVGSVGElement>) => {
    if (!puntatori.current.has(e.pointerId)) return
    const q = posizione(e)
    puntatori.current.set(e.pointerId, q)
    let g = gesto.current
    if (!g) return
    if (g.tipo === 'pinch') {
      const [a, b] = [...puntatori.current.values()]
      if (!b) return
      const { c: da, vista: w } = g
      const c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      const k = stretto((w.k * Math.hypot(a.x - b.x, a.y - b.y)) / Math.max(1, g.d))
      setMia({ di: chiave, v: { k, x: c.x - ((da.x - w.x) * k) / w.k, y: c.y - ((da.y - w.y) * k) / w.k } })
      return
    }
    if (g.id !== e.pointerId) return
    if (g.tipo === 'attesa') {
      if (Math.hypot(q.x - g.inizio.x, q.y - g.inizio.y) < (g.mouse ? 4 : 8)) return
      g = gesto.current = inizia(g)
    }
    if (g.tipo === 'pan') {
      setMia({ di: chiave, v: { ...g.vista, x: g.vista.x + q.x - g.inizio.x, y: g.vista.y + q.y - g.inizio.y } })
      return
    }
    if (g.tipo === 'trascina') trascina(g, q, e.shiftKey)
  }

  const trascina = (g: Trascina, q: Punto, libero: boolean) => {
    const com0 = g.prima.elementi.find((x) => x.id === g.s.id)
    if (com0?.tipo !== 'struttura') return
    const vicino = 11 / g.vista.k
    const qui = mondo(q, g.vista)
    const inizio = mondo(g.da, g.vista)
    const d = { u: qui.u - inizio.u, z: qui.z - inizio.z }
    let dopo: Struttura
    let mappa: MappaLati | undefined
    if (g.cosa === 'nodo') {
      const preso = aggancia(g.guide, { u: g.era.u + d.u, z: g.era.z + d.z }, { da: g.era, sotto: g.sotto, vicino, libero })
      const a = g.tenuta && !libero ? tieni(preso, g.tenuta, d.z) : preso
      const passo = per(u, a.u - g.era.u)
      // sotto terra non si va
      const r = muoviNodi(g.s, doc.voci, g.nodi, { x: passo[0], y: -passo[1], z: Math.max(a.z, g.era.z - g.sotto) - g.era.z }, libero)
      dopo = r.struttura
      const prima = g.mappa
      mappa = prima
        ? (l, t) => {
            const x = prima(l, t)
            return x && r.mappa(x.lato, x.t)
          }
        : r.mappa
      const n = g.nodi[0]
      setSegno({ guide: a.guide, testo: [n < dopo.nodi.length ? `↑ ${metri(altezzaNodo(dopo, doc.voci, n))}` : '', ...a.guide.map((x) => x.testo), r.chiude ? '' : 'così non si chiude preciso con i pezzi'].filter(Boolean).join(' · ') })
    } else if (g.cosa === 'arco') {
      const a = arcoTirato(g.s, g.i, g.presa, qui, g.raggi, vicino, libero)
      const r = impostaArco(g.s, doc.voci, g.i, a.freccia, a.piano)
      dopo = r.struttura
      mappa = r.mappa
      const gradi = Math.round(a.piano)
      setSegno({ guide: [], testo: [a.freccia > 0.001 ? `${gradi === 90 ? 'arco in alto' : gradi === -90 || gradi === 270 ? 'arco in basso' : 'sporge di'} ${metri(a.freccia)}` : '', a.testo].filter(Boolean).join(' · ') })
    } else {
      const quota = Math.max(0, Math.round((g.s.quota + d.z) * 20) / 20)
      const passo = per(u, Math.round(d.u * 20) / 20)
      const sp = (p: Punto) => ({ x: p.x + passo[0], y: p.y - passo[1] })
      dopo = { ...g.s, quota, nodi: g.s.nodi.map((p) => ({ ...p, ...sp(p) })), modello: g.s.modello && { ...g.s.modello, centro: sp(g.s.modello.centro) } }
      setSegno({ guide: [], testo: `↑ ${metri(quota)}` })
    }
    anteprima(trasforma(g.prima, com0, dopo, mappa))
  }

  const su = (e: PE<SVGSVGElement>, annullato = false) => {
    puntatori.current.delete(e.pointerId)
    const g = gesto.current
    if (!g) return
    if (g.tipo === 'pinch') {
      if (!puntatori.current.size) gesto.current = null
      return
    }
    if (g.id !== e.pointerId) return
    if (annullato) return annullaGesto()
    gesto.current = null
    if (g.tipo === 'trascina') {
      setSegno(null)
      setFerma(null)
      if (g.auto) setMia(null)
      concludi(g.prima)
      return
    }
    if (g.tipo !== 'attesa') return
    // un tocco sceglie: il punto (toccato ancora, quello dietro), il lato, o tutta la struttura
    const m = g.maniglia
    if (m?.tipo === 'nodo') {
      const k = vertice === null ? -1 : m.nodi.indexOf(vertice)
      setVertice(k < 0 ? m.nodi[0] : (m.nodi[k + 1] ?? null))
    } else if (m || g.lato !== null) {
      const i = m ? m.i : g.lato!
      setLato(i === lato ? null : i)
    } else setVertice(null)
  }


  return (
    <div className="absolute inset-0 z-10 bg-white">
      <svg
        ref={svg}
        className="absolute inset-0 size-full touch-none select-none"
        aria-label={`${s.nome} vista di lato`}
        onPointerDown={giu}
        onPointerMove={muovi}
        onPointerUp={(e) => su(e)}
        onPointerCancel={(e) => su(e, true)}
        onContextMenu={(e) => e.preventDefault()}
      >
        <Sfondo doc={doc} u={u} v={v} righe={v.y - 60} />
        <Appesi doc={doc} s={s} u={u} S={S} k={v.k} />
        <g transform={`translate(${v.x} ${v.y}) scale(${v.k})`} pointerEvents="none">
          <Tubi s={s} voci={doc.voci} colore={voce?.colore ?? GRIGIO} u={u} k={v.k} />
        </g>
        <Sostegni s={s} doc={doc} voce={voce} u={u} S={S} k={v.k} terra={v.y} />
        <Misure s={s} P={P} S={S} k={v.k} colore={voce?.colore ?? GRIGIO} verificata={doc.scalaVerificata} nodi={nodi} doc={doc} voce={voce} u={u} largo={(dim?.l ?? 0) - coperto.destra} />

        {lato !== null && s.lati[lato] && (
          <polyline
            pointerEvents="none"
            points={latiStruttura(s)
              [lato].punti3()
              .map(P)
              .map((p) => `${p.x},${p.y}`)
              .join(' ')}
            fill="none"
            stroke={BLU}
            strokeWidth={7}
            strokeOpacity={0.5}
            strokeLinecap="round"
          />
        )}

        {/* a cosa ci si sta agganciando */}
        {segno?.guide.map((g, i) => {
          const [a, b] = [g.mezza ? 0 : -400, 400].map((t) => S({ u: g.u + g.du * t, z: g.z + g.dz * t }))
          return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={ARANCIO} strokeWidth={1.5} strokeDasharray="7 5" pointerEvents="none" />
        })}

        <g pointerEvents="none">
          {maniglie.map((m, i) => {
            const p = S(m.p)
            if (m.tipo === 'medio')
              return (
                <g key={i}>
                  <circle cx={p.x} cy={p.y} r={8} fill="#ffffff" stroke={BLU} strokeWidth={1.5} />
                  <path d={`M ${p.x - 4} ${p.y} h 8 M ${p.x} ${p.y - 4} v 8`} stroke={BLU} strokeWidth={1.8} />
                </g>
              )
            if (m.tipo === 'arco') return <rect key={i} x={p.x - 8} y={p.y - 8} width={16} height={16} rx={2} transform={`rotate(45 ${p.x} ${p.y})`} fill={m.i === lato ? BLU : '#ffffff'} stroke={BLU} strokeWidth={2.5} />
            return <circle key={i} cx={p.x} cy={p.y} r={8.5} fill={vertice !== null && m.nodi.includes(vertice) ? BLU : '#ffffff'} stroke={BLU} strokeWidth={2.5} />
          })}
        </g>
      </svg>

      {/* che struttura, e da che parte la si guarda */}
      <div className="pointer-events-none absolute top-2 left-0 flex flex-col items-center gap-1.5 px-3" style={{ right: coperto.destra }}>
        <div className="pointer-events-auto flex max-w-full items-center gap-1 rounded-full bg-superficie shadow-[0_8px_24px_-8px_var(--c-ombra)] ring-1 ring-bordo">
          {strutture.length > 1 && (
            <select
              aria-label="Struttura da vedere di lato"
              value={s.id}
              onChange={(e) => scegli(e.target.value)}
              className="h-9 max-w-36 min-w-0 truncate rounded-full bg-transparent pr-1 pl-3 text-[14px] font-semibold text-testo outline-none focus-visible:ring-3 focus-visible:ring-primario lg:max-w-64"
            >
              {strutture.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.nome}
                </option>
              ))}
            </select>
          )}
          <Segmenti
            etichetta="Da che parte si guarda"
            opzioni={[
              { valore: 'davanti', etichetta: 'Davanti' },
              { valore: 'fianco', etichetta: 'Di fianco' },
            ]}
            valore={fianco}
            cambia={setFianco}
          />
        </div>
        {urto ? (
          <span className="rounded-full bg-guasto px-3.5 py-1.5 text-[14px] font-semibold text-white shadow-lg" role="status">
            {urto}
          </span>
        ) : segno?.testo ? (
          <span className="rounded-full bg-[#facc15] px-3.5 py-1.5 text-[14px] font-semibold text-[#151922] tabular-nums shadow-lg" role="status">
            {segno.testo}
          </span>
        ) : (
          <span className="max-w-full rounded-2xl bg-black/70 px-3 py-1 text-center text-mini font-medium text-white">
            {s.bloccata ? 'Bloccata: sbloccala per cambiarla' : libera ? conMouse('Trascina i punti; tocca un lato per farne un arco') : 'Sola lettura'}
          </span>
        )}
      </div>

      <div className="absolute bottom-3 left-3 hidden items-center gap-1 rounded-full bg-superficie p-1 text-testo shadow-[0_8px_24px_-8px_var(--c-ombra)] ring-1 ring-bordo lg:flex">
        {[
          { f: 1 / 1.35, nome: 'Rimpicciolisci', icona: <Minus className="size-5" /> },
          { f: 1.35, nome: 'Ingrandisci', icona: <Plus className="size-5" /> },
        ].map((b) => (
          <button key={b.nome} type="button" aria-label={b.nome} title={b.nome} onClick={() => zoom(b.f, { x: ((dim?.l ?? 0) - coperto.destra) / 2, y: (dim?.h ?? 0) / 2 })} className="flex size-11 items-center justify-center rounded-full">
            {b.icona}
          </button>
        ))}
        <button type="button" onClick={() => setMia(null)} className="flex h-11 items-center gap-2 rounded-full px-4 text-[16px] font-semibold">
          <Maximize className="size-5" /> Vedi tutta
        </button>
      </div>
      {mia && (
        <button type="button" onClick={() => setMia(null)} aria-label="Vedi tutta" className="absolute left-3 flex size-11 items-center justify-center rounded-full bg-superficie text-testo shadow-[0_8px_24px_-8px_var(--c-ombra)] ring-1 ring-bordo lg:hidden" style={{ bottom: coperto.basso + 12 }}>
          <Maximize className="size-5" />
        </button>
      )}
    </div>
  )
}
