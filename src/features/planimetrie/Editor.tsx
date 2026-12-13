import {
  Box,
  ChevronLeft,
  Cloud,
  CloudCheck,
  CloudOff,
  Ellipsis,
  LoaderCircle,
  Map as IconaMappa,
  Redo2,
  TriangleAlert,
  Undo2,
} from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as PE, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { Pulsante } from '../../components/ui/Pulsante'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { useOnline } from '../../lib/online'
import { useAuth } from '../auth/useAuth'
import { messaggioErrore } from '../inventario/azioni'
import { useUrlFoto } from '../inventario/foto'
import { SchermataErrore } from '../inventario/SchermataErrore'
import { useLavoro } from '../lavori/dati'
import {
  aggancia,
  manigliaVicina,
  maniglie,
  passoGriglia,
  riferimento,
  sposta,
  suMuro,
  trascinaManiglia,
  type Guida,
  type Maniglia,
} from './aggancio'
import { PannelloAllestimento, type VistaPannello } from './PannelloAllestimento'
import {
  appesiA,
  cambiaTipo,
  centroStruttura,
  dettaglioStruttura,
  famigliaDi,
  nascosti,
  posaStruttura,
  ruotaStruttura,
  nuovaStruttura,
  nuovoApparecchio,
  nuovoSostegno,
  prossimoNumero,
  puntoSostegno,
  quotaAppeso,
  quotaIniziale,
  sostegniAiNodi,
  spezzaLato,
  strutturaVicina,
  suStruttura,
  trasforma,
  type MappaLati,
} from './allestimento'
import { cambiaSfondo, leggiPlanimetria, usePlanimetria, type Planimetria } from './dati'
import { Disegno } from './Disegno'
import {
  applicaScala,
  applicaScalaSfondo,
  distanza,
  eOggetto,
  ePoligonale,
  metri,
  nuovaParete,
  nuovaQuota,
  nuovaZona,
  nuovoOggetto,
  nuovoTesto,
  puntiElemento,
  puntiLato,
  riquadro,
  riquadroDocumento,
  stanzaRettangolare,
  angoliOggetto,
  eRuotabile,
  SIMBOLI,
  SOSTEGNI,
  trovaVoce,
  VERSIONE_DOCUMENTO,
  type Documento,
  type Elemento,
  type Livello,
  type Punto,
  type Struttura,
  type Voce,
} from './modello'
import { BarraDisegno, BarraStrumenti, MenuEditor, Proprieta, type OpzioniStruttura, type Strumento } from './Pannelli'
import { cancellaBozza, leggiBozza, useSalvataggio, type StatoSalvataggio } from './salvataggio'

// three.js pesa: si scarica solo quando si apre la vista 3D
const Vista3d = lazy(() => import('./Vista3d'))

/**
 * Editor della planimetria, a tutto schermo.
 * - un dito trascina il foglio (o l'elemento selezionato), due dita zoomano;
 * - con gli strumenti di disegno il dito punta: si vede la misura mentre si
 *   trascina, il punto si mette quando si alza il dito;
 * - rotella o pizzico del trackpad: zoom; scorrimento a due dita: sposta.
 * I dipendenti vedono la planimetria in sola lettura.
 */

type Vista = { x: number; y: number; k: number }

type Gesto =
  | { tipo: 'attesa'; id: number; inizio: Punto; bersaglio: string | null; maniglia: Maniglia | null; /** elementi sotto il dito, dal più alto */ sotto: string[] }
  | { tipo: 'pan'; id: number; ultimo: Punto }
  | { tipo: 'sposta'; id: number; inizio: Punto; prima: Documento; el: Elemento; appeso: boolean }
  /** el: l'elemento da trascinare (per una struttura col «+» è già spezzato: «mappa» dice dove finiscono gli appesi) */
  | { tipo: 'maniglia'; id: number; maniglia: Maniglia; prima: Documento; el: Elemento; mappa?: MappaLati }
  | { tipo: 'mira'; id: number }
  | { tipo: 'pinch'; d0: number; k0: number; m0: Punto; prima: Documento }
  | { tipo: 'sfondo'; id: number; inizio: Punto; prima: Documento }

const K_MIN = 0.3
const K_MAX = 3000
const SOGLIA_TOCCO = 8

/** Vista che mostra tutto il disegno (o 20 × 14 m se è vuoto) */
function vistaAdatta(d: Documento, dim: { l: number; h: number }): Vista {
  const r = riquadroDocumento(d) ?? { minX: 0, minY: 0, maxX: 20, maxY: 14 }
  const bw = Math.max(r.maxX - r.minX, 2)
  const bh = Math.max(r.maxY - r.minY, 2)
  const margine = 48
  const k = Math.min(K_MAX, Math.max(K_MIN, Math.min((dim.l - margine * 2) / bw, (dim.h - margine * 2) / bh)))
  return { k, x: dim.l / 2 - ((r.minX + r.maxX) / 2) * k, y: dim.h / 2 - ((r.minY + r.maxY) / 2) * k }
}

// ---------------------------------------------------------------------
// Storia (annulla / ripeti)
// ---------------------------------------------------------------------

function useStoria(iniziale: Documento) {
  const [s, setS] = useState({ passato: [] as Documento[], presente: iniziale, futuro: [] as Documento[] })
  return {
    doc: s.presente,
    puoAnnullare: s.passato.length > 0,
    puoRipetere: s.futuro.length > 0,
    /** nuova versione nella storia (prima = da dove si è partiti, se diverso dal presente) */
    applica: useCallback((d: Documento, prima?: Documento) => {
      setS((v) => {
        const base = prima ?? v.presente
        if (d === base) return { ...v, presente: d }
        return { passato: [...v.passato, base].slice(-150), presente: d, futuro: [] }
      })
    }, []),
    /** cambio provvisorio (durante un trascinamento) */
    anteprima: useCallback((d: Documento) => setS((v) => ({ ...v, presente: d })), []),
    annulla: useCallback(
      () =>
        setS((v) => (v.passato.length ? { passato: v.passato.slice(0, -1), presente: v.passato[v.passato.length - 1], futuro: [v.presente, ...v.futuro] } : v)),
      [],
    ),
    ripeti: useCallback(
      () => setS((v) => (v.futuro.length ? { passato: [...v.passato, v.presente], presente: v.futuro[0], futuro: v.futuro.slice(1) } : v)),
      [],
    ),
  }
}

// ---------------------------------------------------------------------
// Pagina: caricamento, bozza locale, editor
// ---------------------------------------------------------------------

export function EditorPlanimetria() {
  const { id: lavoroId = '', pid = '' } = useParams()
  const naviga = useNavigate()
  const online = useOnline()
  const q = usePlanimetria(pid)
  const [giro, setGiro] = useState(0)

  const indietro = (
    <button type="button" onClick={() => naviga(-1)} aria-label="Indietro" className="vetro m-3 flex size-11 items-center justify-center rounded-full">
      <ChevronLeft className="size-6" />
    </button>
  )
  if (q.isError && !q.data) {
    return (
      <div className="min-h-dvh pt-safe">
        {indietro}
        <SchermataErrore errore={q.error} riprova={() => void q.refetch()} />
      </div>
    )
  }
  if (q.data === null || (q.data && q.data.lavoro_id !== lavoroId)) {
    return (
      <div className="min-h-dvh pt-safe">
        {indietro}
        <StatoVuoto icona={<IconaMappa />} titolo="Planimetria non trovata" testo="Forse è stata eliminata." />
      </div>
    )
  }
  // con la rete si aspetta la versione vera (non quella dell'elenco), per non partire da una revisione vecchia
  if (!q.data || (q.isPlaceholderData && online)) {
    return (
      <div className="min-h-dvh pt-safe">
        {indietro}
        <div className="mx-4 h-[70dvh] animate-pulse rounded-2xl bg-superficie" />
      </div>
    )
  }
  return (
    <Avvio
      key={`${pid}-${giro}`}
      p={q.data}
      ricarica={async () => {
        cancellaBozza(pid)
        await q.refetch()
        setGiro((g) => g + 1)
      }}
    />
  )
}

type Iniziale = { documento: Documento; nome: string; revisione: number }

function Avvio({ p, ricarica }: { p: Planimetria; ricarica: () => Promise<void> }) {
  const { admin } = useAuth()
  const [scelta, setScelta] = useState<Iniziale | 'chiedi'>(() => {
    const server = { documento: p.documento, nome: p.nome, revisione: p.revisione }
    if (!admin) return server
    const b = leggiBozza(p.id)
    if (!b) return server
    if (b.revisione === p.revisione) return { documento: b.documento, nome: b.nome, revisione: p.revisione }
    return 'chiedi'
  })

  if (scelta === 'chiedi') {
    const b = leggiBozza(p.id)
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6 pt-safe">
        <TriangleAlert className="size-10 text-fuori" />
        <h1 className="text-2xl font-bold">Modifiche non salvate</h1>
        <p className="text-testo-tenue">
          Su questo dispositivo ci sono modifiche a «{p.nome}» non ancora salvate
          {b?.quando ? ` (${new Date(b.quando).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' })})` : ''}, ma nel frattempo la
          planimetria è stata salvata da un altro dispositivo.
        </p>
        <Pulsante pieno onClick={() => setScelta(b ? { documento: b.documento, nome: b.nome, revisione: p.revisione } : { documento: p.documento, nome: p.nome, revisione: p.revisione })}>
          Tieni le mie modifiche
        </Pulsante>
        <Pulsante
          pieno
          variante="secondario"
          onClick={() => {
            cancellaBozza(p.id)
            setScelta({ documento: p.documento, nome: p.nome, revisione: p.revisione })
          }}
        >
          Usa la versione salvata
        </Pulsante>
      </div>
    )
  }
  // disegno salvato da un'app più nuova: questa versione non lo sa modificare senza perdere pezzi
  const piuNuova = p.versioneDocumento > VERSIONE_DOCUMENTO
  return <Editor p={p} iniziale={scelta} modificabile={admin && !piuNuova} piuNuova={piuNuova} ricarica={ricarica} />
}

// ---------------------------------------------------------------------
// Editor
// ---------------------------------------------------------------------

function IconaStato({ stato }: { stato: StatoSalvataggio }) {
  const voci: Record<StatoSalvataggio, { testo: string; icona: ReactNode; classe: string }> = {
    salvato: { testo: 'Salvato', icona: <CloudCheck className="size-4" />, classe: 'text-testo-tenue' },
    modifiche: { testo: 'Modificato', icona: <Cloud className="size-4" />, classe: 'text-testo-tenue' },
    salvataggio: { testo: 'Salvataggio…', icona: <LoaderCircle className="size-4 animate-spin" />, classe: 'text-testo-tenue' },
    offline: { testo: 'Senza rete: salvato sul telefono', icona: <CloudOff className="size-4" />, classe: 'text-fuori' },
    errore: { testo: 'Non salvato: riprovo', icona: <CloudOff className="size-4" />, classe: 'text-guasto' },
    conflitto: { testo: 'Conflitto', icona: <TriangleAlert className="size-4" />, classe: 'text-guasto' },
  }
  const v = voci[stato]
  return (
    <span className={`flex items-center gap-1 text-[12px] ${v.classe}`} role="status">
      {v.icona}
      <span className="max-w-[9rem] truncate">{v.testo}</span>
    </span>
  )
}

function Editor({ p, iniziale, modificabile, piuNuova, ricarica }: { p: Planimetria; iniziale: Iniziale; modificabile: boolean; piuNuova: boolean; ricarica: () => Promise<void> }) {
  const naviga = useNavigate()
  const lavoro = useLavoro(p.lavoro_id)
  const storia = useStoria(iniziale.documento)
  const { doc, applica, anteprima } = storia
  const [nome, setNome] = useState(iniziale.nome)
  const [sfondoPath, setSfondoPath] = useState(p.sfondo_path)
  const sfondoUrl = useUrlFoto(sfondoPath)
  const salvataggio = useSalvataggio(p, { documento: doc, nome }, modificabile, iniziale.revisione)

  const [strumento, setStrumentoGrezzo] = useState<Strumento>(() =>
    modificabile && p.documento.sfondo && !p.documento.scalaVerificata && p.documento.elementi.length === 0 ? { tipo: 'scala' } : { tipo: 'seleziona' },
  )
  const [selezione, setSelezione] = useState<string | null>(null)
  const [vertice, setVertice] = useState<number | null>(null)
  const [bozza, setBozza] = useState<Punto[]>([])
  const [cursore, setCursore] = useState<{ p: Punto; guida: Guida } | null>(null)
  const [calibra, setCalibra] = useState<{ a: Punto; b: Punto } | null>(null)
  const [nuovoTestoIn, setNuovoTestoIn] = useState<Punto | null>(null)
  const [griglia, setGriglia] = useState(true)
  const [misure, setMisure] = useState(true)
  const [menu, setMenu] = useState(false)
  // livello che si modifica: l'ambiente (muri, porte…) o l'allestimento (americane, luci…)
  const [livello, setLivelloGrezzo] = useState<Livello>(() => (iniziale.documento.voci.length ? 'allestimento' : 'ambiente'))
  const [pannello, setPannello] = useState<VistaPannello | null>(null)
  const [vista3d, setVista3d] = useState(false)
  const [mostraAllestimento, setMostraAllestimento] = useState(true)
  const [opzStruttura, setOpzStruttura] = useState<OpzioniStruttura>({ quota: 5, sostegno: null })

  const svg = useRef<SVGSVGElement>(null)
  const [dim, setDim] = useState<{ l: number; h: number } | null>(null)
  const [vista, setVista] = useState<Vista | null>(null)
  const gesto = useRef<Gesto | null>(null)
  const puntatori = useRef(new Map<number, Punto>())

  const el = selezione ? (doc.elementi.find((e) => e.id === selezione) ?? null) : null
  /** struttura bloccata: non si sposta e non ha maniglie */
  const fermo = el?.tipo === 'struttura' && el.bloccata
  // strutture nascoste (e i loro appesi): non si vedono e non si toccano mentre si lavora
  const daNascondere = useMemo(() => nascosti(doc), [doc])
  const docVisibile = useMemo(() => (daNascondere.size ? { ...doc, elementi: doc.elementi.filter((e) => !daNascondere.has(e.id)) } : doc), [doc, daNascondere])

  const setStrumento = useCallback((s: Strumento) => {
    setStrumentoGrezzo(s)
    setBozza([])
    setCalibra(null)
    setNuovoTestoIn(null)
    setCursore(null)
    if (s.tipo !== 'seleziona') {
      setSelezione(null)
      setVertice(null)
    }
  }, [])

  const setLivello = (l: Livello) => {
    setStrumento({ tipo: 'seleziona' })
    setSelezione(null)
    setVertice(null)
    setLivelloGrezzo(l)
    if (l === 'allestimento') setMostraAllestimento(true)
  }

  /** tipo dell'allestimento che si sta mettendo */
  const voceAttiva: Voce | null = strumento.tipo === 'struttura' || strumento.tipo === 'sostegno' || strumento.tipo === 'apparecchio' ? trovaVoce(doc, strumento.voce) : null
  const usaVoce = (voce: Voce) => {
    setLivelloGrezzo('allestimento')
    setMostraAllestimento(true)
    setStrumento(voce.famiglia !== 'struttura' ? { tipo: 'apparecchio', voce: voce.id } : SOSTEGNI.has(voce.simbolo) ? { tipo: 'sostegno', voce: voce.id } : { tipo: 'struttura', voce: voce.id })
  }

  // ----- dimensioni e vista iniziale -----
  const docIniziale = useRef(doc)
  useEffect(() => {
    const nodo = svg.current
    if (!nodo) return
    const ro = new ResizeObserver(([e]) => {
      const d = { l: e.contentRect.width, h: e.contentRect.height }
      setDim(d)
      // alla prima misura del foglio: si mostra tutto il disegno
      setVista((w) => w ?? vistaAdatta(docIniziale.current, d))
    })
    ro.observe(nodo)
    return () => ro.disconnect()
  }, [])

  const adatta = (d: Documento = doc) => {
    if (dim) setVista(vistaAdatta(d, dim))
  }

  const v = vista ?? { x: 0, y: 0, k: 30 }
  const aSchermo = (q: Punto) => ({ x: q.x * v.k + v.x, y: q.y * v.k + v.y })
  const aMondo = (s: Punto) => ({ x: (s.x - v.x) / v.k, y: (s.y - v.y) / v.k })

  const zoom = useCallback((fattore: number, c: Punto) => {
    setVista((w) => {
      if (!w) return w
      const k = Math.min(K_MAX, Math.max(K_MIN, w.k * fattore))
      const f = k / w.k
      return { k, x: c.x - (c.x - w.x) * f, y: c.y - (c.y - w.y) * f }
    })
  }, [])

  // rotella (non passiva: deve bloccare lo scorrimento della pagina)
  useEffect(() => {
    const nodo = svg.current
    if (!nodo) return
    const ruota = (e: WheelEvent) => {
      e.preventDefault()
      const r = nodo.getBoundingClientRect()
      const c = { x: e.clientX - r.left, y: e.clientY - r.top }
      const unita = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1
      const mouse = e.deltaX === 0 && Math.abs(e.deltaY * unita) >= 50 && Number.isInteger(e.deltaY)
      if (e.ctrlKey || mouse) zoom(Math.exp((-e.deltaY * unita) / (e.ctrlKey ? 100 : 500)), c)
      else setVista((w) => (w ? { ...w, x: w.x - e.deltaX * unita, y: w.y - e.deltaY * unita } : w))
    }
    nodo.addEventListener('wheel', ruota, { passive: false })
    return () => nodo.removeEventListener('wheel', ruota)
  }, [zoom])

  // ----- modifiche -----
  const sostituisci = (d: Documento, id: string, nuovo: Elemento): Documento => ({ ...d, elementi: d.elementi.map((e) => (e.id === id ? nuovo : e)) })
  const aggiungi = (nuovo: Elemento, seleziona = true) => {
    applica({ ...doc, elementi: [...doc.elementi, nuovo] })
    if (seleziona) {
      setStrumentoGrezzo({ tipo: 'seleziona' })
      setSelezione(nuovo.id)
      setVertice(null)
    }
  }
  const elimina = useCallback(
    (id: string) => {
      const x = doc.elementi.find((e) => e.id === id)
      if (x?.tipo === 'struttura' && x.bloccata) {
        toast.error(`${x.nome} è bloccata: sbloccala per eliminarla`)
        return
      }
      applica({ ...doc, elementi: doc.elementi.filter((e) => e.id !== id) })
      setSelezione(null)
      setVertice(null)
    },
    [applica, doc],
  )

  /** Modifica dal pannello delle proprietà */
  const cambiaElemento = (nuovo: Elemento) => {
    const vecchio = doc.elementi.find((e) => e.id === nuovo.id)
    // una struttura si porta dietro gli apparecchi appesi
    if (vecchio?.tipo === 'struttura' && nuovo.tipo === 'struttura') applica(trasforma(doc, vecchio, nuovo))
    else applica(sostituisci(doc, nuovo.id, nuovo))
  }

  /** Punto agganciato per gli strumenti di disegno */
  const puntoDisegno = (m: Punto): { p: Punto; guida: Guida } => {
    if ((strumento.tipo === 'apparecchio' && voceAttiva && !SIMBOLI[voceAttiva.simbolo].superficie) || strumento.tipo === 'sostegno') {
      // vicino a una struttura si appende sul suo asse (un sostegno anche sui nodi)
      const st = strutturaVicina(docVisibile, m, v.k)
      if (st) {
        if (strumento.tipo === 'sostegno') {
          const nodo = st.struttura.nodi.find((n) => distanza(n, m) < 14 / v.k)
          if (nodo) return { p: nodo, guida: 'vertice' }
        }
        return { p: st.punto, guida: 'muro' }
      }
      if (strumento.tipo === 'sostegno') return { p: m, guida: null }
    }
    const da =
      strumento.tipo === 'parete' || strumento.tipo === 'zona' || strumento.tipo === 'struttura'
        ? (bozza[bozza.length - 1] ?? null)
        : strumento.tipo === 'quota' && bozza.length === 1
          ? bozza[0]
          : null
    // calibrando sull'immagine non si aggancia alla griglia (conta il punto preciso)
    return aggancia(doc, m, { k: v.k, griglia: griglia && strumento.tipo !== 'scala', da, extra: bozza, livello })
  }

  /** Mette una struttura con i punti disegnati (e un sostegno su ogni angolo, se scelto) */
  const mettiStruttura = (punti: Punto[], chiusa: boolean) => {
    if (!voceAttiva) return
    let s = nuovaStruttura(doc, voceAttiva, punti, chiusa, opzStruttura.quota)
    const sostegno = opzStruttura.sostegno ? trovaVoce(doc, opzStruttura.sostegno) : null
    if (sostegno) s = sostegniAiNodi(doc, s, sostegno)
    applica({ ...doc, elementi: [...doc.elementi, s] })
    toast.success(`${s.nome} messa: puoi disegnarne un’altra o toccare Fine`)
  }

  /** Mette la struttura di «Nuova struttura» con il centro in p, e la seleziona */
  const posaModello = (pronta: Struttura, p: Punto) => {
    const s = posaStruttura(doc, pronta, p)
    aggiungi(s)
    const d = dettaglioStruttura(s, doc.voci)
    toast.success(`${s.nome} messa: ${d.testo}`)
  }
  /** Centro dello schermo sulla pianta (agganciato alla griglia) */
  const centroSchermo = () => aggancia(doc, aMondo({ x: (dim?.l ?? 0) / 2, y: (dim?.h ?? 0) / 2 }), { k: v.k, griglia: true }).p

  /** La struttura «prima» diventa «dopo», con gli apparecchi appesi */
  const trasformaStruttura = (prima: Struttura, dopo: Struttura, mappa?: MappaLati) => applica(trasforma(doc, prima, dopo, mappa))

  /** Chiude la parete o la zona in disegno */
  const concludi = useCallback(
    (chiudi: boolean) => {
      if (strumento.tipo === 'parete') {
        if (bozza.length >= 2) aggiungi(nuovaParete(bozza, chiudi && bozza.length >= 3))
      } else if (strumento.tipo === 'zona') {
        if (bozza.length >= 3) aggiungi(nuovaZona(bozza, strumento.genere))
        else toast.error('Una zona ha almeno 3 punti')
      } else if (strumento.tipo === 'struttura') {
        if (bozza.length >= 2) mettiStruttura(bozza, chiudi && bozza.length >= 3)
      }
      setBozza([])
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [strumento, bozza, doc],
  )

  /** Il dito si è alzato su questo punto (strumenti di disegno) */
  function metti(m: Punto) {
    const { p: q } = puntoDisegno(m)
    switch (strumento.tipo) {
      case 'parete':
      case 'struttura':
      case 'zona': {
        const ultimo = bozza[bozza.length - 1]
        if (ultimo && distanza(ultimo, q) < 1e-6) return
        if (bozza.length >= 3 && distanza(bozza[0], q) < 1e-6) {
          if (strumento.tipo === 'parete') aggiungi(nuovaParete(bozza, true))
          else if (strumento.tipo === 'struttura') mettiStruttura(bozza, true)
          else aggiungi(nuovaZona(bozza, strumento.genere))
          setBozza([])
          return
        }
        setBozza([...bozza, q])
        return
      }
      case 'stanza':
      case 'quota':
      case 'scala': {
        if (!bozza.length) {
          setBozza([q])
          return
        }
        const a = bozza[0]
        setBozza([])
        if (distanza(a, q) < 0.01) return
        if (strumento.tipo === 'stanza') {
          aggiungi(stanzaRettangolare(Math.min(a.x, q.x), Math.min(a.y, q.y), Math.abs(q.x - a.x), Math.abs(q.y - a.y)))
        } else if (strumento.tipo === 'quota') aggiungi(nuovaQuota(a, q))
        else setCalibra({ a, b: q })
        return
      }
      case 'oggetto': {
        const o = suMuro(nuovoOggetto(strumento.oggetto, q), doc, v.k)
        aggiungi(o)
        return
      }
      case 'testo':
        setNuovoTestoIn(q)
        return
      case 'apparecchio': {
        if (!voceAttiva) return
        // resta lo stesso strumento: si mettono più apparecchi uno dopo l'altro
        const st = SIMBOLI[voceAttiva.simbolo].superficie ? null : strutturaVicina(docVisibile, q, v.k)
        let a = nuovoApparecchio(voceAttiva, q, prossimoNumero(doc, voceAttiva.id), 0)
        a = { ...a, quota: st ? quotaAppeso(st.struttura, a) : quotaIniziale(doc, voceAttiva, q) }
        applica({ ...doc, elementi: [...doc.elementi, a] })
        return
      }
      case 'modello':
        posaModello(strumento.struttura, q)
        return
      case 'sostegno': {
        if (!voceAttiva) return
        // resta lo strumento: si mettono più sostegni uno dopo l'altro
        const st = strutturaVicina(docVisibile, q, v.k)
        if (!st) {
          toast.error('Tocca una struttura: il sostegno va sotto l’americana')
          return
        }
        const s = st.struttura
        if (s.bloccata) {
          toast.error(`${s.nome} è bloccata: sbloccala per aggiungere sostegni`)
          return
        }
        const x = nuovoSostegno(doc, s, voceAttiva, q, v.k)
        if (!x) return
        const p = puntoSostegno(s, x)
        if (s.sostegni.some((y) => distanza(puntoSostegno(s, y), p) < 0.05)) {
          toast.error('Qui c’è già un sostegno')
          return
        }
        applica(sostituisci(doc, s.id, { ...s, sostegni: [...s.sostegni, x] }))
        return
      }
    }
  }

  // ----- puntatore -----
  const posizione = (e: { clientX: number; clientY: number }): Punto => {
    const r = svg.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }

  function giu(e: PE<SVGSVGElement>) {
    if (e.button !== 0 && e.pointerType === 'mouse' && e.button !== 1) return
    svg.current?.setPointerCapture(e.pointerId)
    const s = posizione(e)
    puntatori.current.set(e.pointerId, s)

    if (puntatori.current.size === 2) {
      // secondo dito: zoom; si annulla quello che stava facendo il primo
      const g = gesto.current
      const prima = g && (g.tipo === 'sposta' || g.tipo === 'maniglia' || g.tipo === 'sfondo') ? g.prima : doc
      if (prima !== doc) anteprima(prima)
      const [a, b] = [...puntatori.current.values()]
      const c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      gesto.current = { tipo: 'pinch', d0: Math.max(10, distanza(a, b)), k0: v.k, m0: aMondo(c), prima }
      setCursore(null)
      return
    }
    if (puntatori.current.size > 2) return

    // tasto centrale del mouse: sempre spostamento del foglio
    if (e.button === 1) {
      gesto.current = { tipo: 'pan', id: e.pointerId, ultimo: s }
      return
    }
    if (modificabile && strumento.tipo === 'sfondo') {
      if (doc.sfondo) gesto.current = { tipo: 'sfondo', id: e.pointerId, inizio: aMondo(s), prima: doc }
      return
    }
    if (modificabile && strumento.tipo !== 'seleziona') {
      if (calibra || nuovoTestoIn) return
      gesto.current = { tipo: 'mira', id: e.pointerId }
      setCursore(puntoDisegno(aMondo(s)))
      return
    }
    const m = aMondo(s)
    const bersaglio = (e.target as Element).closest?.('[data-id]')?.getAttribute('data-id') ?? null
    const maniglia = modificabile && el && !fermo ? manigliaVicina(el, m, v.k) : null
    const sotto = [
      ...new Set(
        document
          .elementsFromPoint(e.clientX, e.clientY)
          .map((n) => n.closest('[data-id]')?.getAttribute('data-id'))
          .filter((x): x is string => !!x),
      ),
    ]
    gesto.current = { tipo: 'attesa', id: e.pointerId, inizio: s, bersaglio, maniglia, sotto }
  }

  function muovi(e: PE<SVGSVGElement>) {
    const s = posizione(e)
    const g = gesto.current
    if (puntatori.current.has(e.pointerId)) puntatori.current.set(e.pointerId, s)

    if (!g) {
      // mouse senza tasti premuti: anteprima del punto
      if (e.pointerType === 'mouse' && modificabile && strumento.tipo !== 'seleziona' && strumento.tipo !== 'sfondo' && !calibra && !nuovoTestoIn) setCursore(puntoDisegno(aMondo(s)))
      return
    }
    if (g.tipo === 'pinch') {
      if (puntatori.current.size < 2) return
      const [a, b] = [...puntatori.current.values()]
      const c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      const k = Math.min(K_MAX, Math.max(K_MIN, (g.k0 * distanza(a, b)) / g.d0))
      setVista({ k, x: c.x - g.m0.x * k, y: c.y - g.m0.y * k })
      return
    }
    if (g.id !== e.pointerId) return
    if (g.tipo === 'mira') {
      setCursore(puntoDisegno(aMondo(s)))
      return
    }
    if (g.tipo === 'attesa') {
      if (distanza(s, g.inizio) < (e.pointerType === 'mouse' ? 3 : SOGLIA_TOCCO)) return
      if (g.maniglia && el) {
        let elemento = el
        let man = g.maniglia
        // il "+" a metà lato aggiunge un punto e lo trascina
        let mappa: MappaLati | undefined
        if (man.tipo === 'medio' && ePoligonale(el)) {
          const punti = [...el.punti]
          punti.splice(man.i + 1, 0, man.p)
          elemento = { ...el, punti }
          man = { tipo: 'vertice', i: man.i + 1, p: man.p }
          setVertice(man.i)
        } else if (man.tipo === 'medio' && el.tipo === 'struttura') {
          // il lato diventa due: il punto nuovo è l'ultimo nodo
          const r = spezzaLato(el, man.i)
          elemento = r.struttura
          mappa = r.mappa
          man = { tipo: 'vertice', i: el.nodi.length, p: man.p }
          setVertice(man.i)
        } else if (man.tipo === 'vertice') setVertice(man.i)
        gesto.current = { tipo: 'maniglia', id: g.id, maniglia: man, prima: doc, el: elemento, mappa }
      } else if (modificabile && g.bersaglio && g.bersaglio === selezione && el && !fermo) {
        // una struttura si porta dietro gli apparecchi appesi; un apparecchio appeso si può staccare
        const appeso = el.tipo === 'apparecchio' && doc.elementi.some((a) => a.tipo === 'struttura' && appesiA(doc, a).some((x) => x.id === el.id))
        gesto.current = { tipo: 'sposta', id: g.id, inizio: aMondo(g.inizio), prima: doc, el, appeso }
      } else {
        gesto.current = { tipo: 'pan', id: g.id, ultimo: g.inizio }
      }
      muovi(e)
      return
    }
    if (g.tipo === 'pan') {
      const dx = s.x - g.ultimo.x
      const dy = s.y - g.ultimo.y
      g.ultimo = s
      setVista((w) => (w ? { ...w, x: w.x + dx, y: w.y + dy } : w))
      return
    }
    const m = aMondo(s)
    if (g.tipo === 'sfondo') {
      const sf = g.prima.sfondo
      if (sf) anteprima({ ...g.prima, sfondo: { ...sf, x: sf.x + m.x - g.inizio.x, y: sf.y + m.y - g.inizio.y } })
      return
    }
    if (g.tipo === 'sposta') {
      let dx = m.x - g.inizio.x
      let dy = m.y - g.inizio.y
      const r0 = riferimento(g.el)
      if (griglia) {
        const { passo } = passoGriglia(v.k)
        dx = Math.round((r0.x + dx) / passo) * passo - r0.x
        dy = Math.round((r0.y + dy) / passo) * passo - r0.y
      }
      let nuovo = sposta(g.el, dx, dy)
      if (eOggetto(nuovo)) nuovo = suMuro(nuovo, g.prima, v.k)
      if (nuovo.tipo === 'apparecchio') {
        const voce = trovaVoce(g.prima, nuovo.voce)
        const visibile = { ...g.prima, elementi: g.prima.elementi.filter((x) => !daNascondere.has(x.id)) }
        const appeso = voce && !SIMBOLI[voce.simbolo].superficie ? suStruttura(nuovo, visibile, v.k) : nuovo
        if (appeso !== nuovo) nuovo = appeso
        // staccato dalla struttura torna a terra (o sul palco)
        else if (g.appeso && voce) nuovo = { ...nuovo, quota: quotaIniziale(g.prima, voce, nuovo) }
      }
      const prima = g.el
      anteprima(prima.tipo === 'struttura' && nuovo.tipo === 'struttura' ? trasforma(g.prima, prima, nuovo) : sostituisci(g.prima, g.el.id, nuovo))
      return
    }
    if (g.tipo === 'maniglia') {
      const agganciato = g.maniglia.tipo === 'vertice' || g.maniglia.tipo === 'estremo' ? aggancia(g.prima, m, { k: v.k, griglia, escludi: g.el.id }).p : m
      const nuovo = trascinaManiglia(g.el, g.maniglia, agganciato, { griglia, fine: e.shiftKey || !griglia })
      // la struttura com'era nel documento: da lì si ritrovano gli appesi
      const prima = g.prima.elementi.find((x) => x.id === g.el.id)
      anteprima(prima?.tipo === 'struttura' && nuovo.tipo === 'struttura' ? trasforma(g.prima, prima, nuovo, g.mappa) : sostituisci(g.prima, g.el.id, nuovo))
    }
  }

  function su(e: PE<SVGSVGElement>, annullato = false) {
    puntatori.current.delete(e.pointerId)
    const g = gesto.current
    if (!g) return
    if (g.tipo === 'pinch') {
      if (puntatori.current.size === 0) gesto.current = null
      return
    }
    if (g.id !== e.pointerId) return
    gesto.current = null
    if (annullato) {
      if (g.tipo === 'sposta' || g.tipo === 'maniglia' || g.tipo === 'sfondo') anteprima(g.prima)
      setCursore(null)
      return
    }
    if (g.tipo === 'mira') {
      metti(aMondo(posizione(e)))
      if (e.pointerType !== 'mouse') setCursore(null)
      return
    }
    if (g.tipo === 'sposta' || g.tipo === 'maniglia' || g.tipo === 'sfondo') {
      applica(doc, g.prima)
      return
    }
    if (g.tipo === 'attesa') {
      // tocco senza movimento: selezione
      if (g.maniglia?.tipo === 'vertice') {
        setVertice(g.maniglia.i === vertice ? null : g.maniglia.i)
        return
      }
      if (g.maniglia) return
      // un altro tocco su quello già selezionato prende quello sotto
      // (es. il sub sotto il line array appeso nello stesso punto)
      const i = g.bersaglio && g.bersaglio === selezione ? g.sotto.indexOf(g.bersaglio) : -1
      setSelezione(i >= 0 && g.sotto.length > 1 ? g.sotto[(i + 1) % g.sotto.length] : g.bersaglio)
      setVertice(null)
    }
  }

  // ----- tastiera -----
  useEffect(() => {
    const tasto = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, select, [contenteditable="true"]')) return
      // con un pannello o la vista 3D aperti i tasti sono loro (Esc li chiude)
      if (t.closest('[role="dialog"]') || document.querySelector('[role="dialog"]')) return
      if (!modificabile) return
      const ctrl = e.ctrlKey || e.metaKey
      if (ctrl && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) storia.ripeti()
        else storia.annulla()
      } else if (ctrl && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        storia.ripeti()
      } else if (e.key === 'Escape') {
        if (bozza.length) setBozza([])
        else if (strumento.tipo !== 'seleziona') setStrumento({ tipo: 'seleziona' })
        else setSelezione(null)
      } else if (e.key === 'Enter' && bozza.length) {
        concludi(false)
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selezione) {
        // (una struttura bloccata non si elimina: lo dice «elimina»)
        e.preventDefault()
        elimina(selezione)
      }
    }
    window.addEventListener('keydown', tasto)
    return () => window.removeEventListener('keydown', tasto)
  }, [modificabile, storia, bozza, strumento, selezione, elimina, concludi, setStrumento])

  // ----- calibrazione -----
  function applicaCalibrazione(reale: number, soloImmagine: boolean) {
    if (!calibra) return
    const misurata = distanza(calibra.a, calibra.b)
    if (!(reale > 0) || !(misurata > 0)) return
    const f = reale / misurata
    if (soloImmagine && doc.sfondo) {
      // il disegno è già giusto: si ingrandisce solo l'immagine, tenendo fermo il primo punto
      applica(applicaScalaSfondo(doc, f, calibra.a))
    } else {
      applica(applicaScala(doc, f))
      setVista((w) => (w ? { ...w, k: w.k / f } : w))
    }
    setCalibra(null)
    setStrumento({ tipo: 'seleziona' })
    toast.success('Scala impostata: tutte le misure sono state ricalcolate')
  }

  // ----- griglia -----
  const { passo, forte } = passoGriglia(v.k)
  const lp = passo * v.k
  const lf = forte * v.k

  const anteprimaDisegno = useMemo(() => {
    if (!cursore && !bozza.length) return null
    const pts = cursore ? [...bozza, cursore.p] : bozza
    return pts
  }, [bozza, cursore])

  const S = aSchermo
  const strumentoDisegno = modificabile && strumento.tipo !== 'seleziona'

  // misura del segmento in disegno, sopra il dito
  let misuraCorrente: { testo: string; dove: Punto } | null = null
  if (cursore && anteprimaDisegno && anteprimaDisegno.length >= 2) {
    const a = anteprimaDisegno[anteprimaDisegno.length - 2]
    const b = anteprimaDisegno[anteprimaDisegno.length - 1]
    const sb = S(b)
    if (strumento.tipo === 'stanza') {
      misuraCorrente = { testo: `${metri(Math.abs(b.x - a.x), doc.scalaVerificata)} × ${metri(Math.abs(b.y - a.y), doc.scalaVerificata)}`, dove: { x: sb.x, y: sb.y - 44 } }
    } else {
      misuraCorrente = { testo: metri(distanza(a, b), doc.scalaVerificata || strumento.tipo === 'scala'), dove: { x: sb.x, y: sb.y - 44 } }
    }
  }

  const stato = salvataggio.stato

  return (
    <div className="fixed inset-0 flex flex-col bg-sfondo">
      {/* Barra in alto */}
      <header className="pt-safe z-20 border-b border-bordo bg-superficie/95 backdrop-blur-lg">
        <div className="flex items-center gap-1 px-1.5 py-1.5">
          <button type="button" onClick={() => naviga(-1)} aria-label="Indietro" className="flex size-11 shrink-0 items-center justify-center rounded-full text-primario active:bg-superficie-2">
            <ChevronLeft className="size-7" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[16px] leading-tight font-semibold">{nome}</p>
            {modificabile ? <IconaStato stato={stato} /> : <p className="text-[12px] text-testo-tenue">Sola lettura</p>}
          </div>
          {modificabile && (
            <>
              <button type="button" onClick={storia.annulla} disabled={!storia.puoAnnullare} aria-label="Annulla" className="flex size-11 items-center justify-center rounded-full text-primario active:bg-superficie-2 disabled:opacity-30">
                <Undo2 className="size-5" />
              </button>
              <button type="button" onClick={storia.ripeti} disabled={!storia.puoRipetere} aria-label="Ripeti" className="flex size-11 items-center justify-center rounded-full text-primario active:bg-superficie-2 disabled:opacity-30">
                <Redo2 className="size-5" />
              </button>
            </>
          )}
          <button type="button" onClick={() => setVista3d(true)} aria-label="Vista 3D" className="flex size-11 items-center justify-center rounded-full text-primario active:bg-superficie-2">
            <Box className="size-5" />
          </button>
          <button type="button" onClick={() => setMenu(true)} aria-label="Altre azioni" className="flex size-11 items-center justify-center rounded-full text-primario active:bg-superficie-2">
            <Ellipsis className="size-6" />
          </button>
        </div>
      </header>

      {piuNuova && (
        <div role="alert" className="z-10 flex items-center gap-2 bg-amber-100 px-4 py-2 text-sm text-amber-900">
          <TriangleAlert className="size-4 shrink-0" />
          <span>Questa planimetria è stata salvata con una versione più nuova dell’app: aggiorna l’app (chiudila e riaprila) per modificarla.</span>
        </div>
      )}
      {stato === 'conflitto' && (
        <div role="alert" className="z-10 flex flex-wrap items-center gap-2 bg-guasto/15 px-4 py-2 text-sm text-guasto">
          <span className="min-w-0 flex-1">Un altro dispositivo ha salvato questa planimetria. Le tue modifiche sono al sicuro su questo telefono.</span>
          <button
            type="button"
            className="rounded-full bg-guasto px-3 py-1.5 font-semibold text-white"
            onClick={async () => {
              try {
                const attuale = await leggiPlanimetria(p.id)
                if (!attuale) {
                  toast.error('La planimetria è stata eliminata')
                  return
                }
                await salvataggio.sovrascrivi(attuale.revisione)
              } catch (e) {
                toast.error(messaggioErrore(e))
              }
            }}
          >
            Tieni la mia
          </button>
          <button type="button" className="rounded-full bg-guasto/20 px-3 py-1.5 font-semibold" onClick={() => void ricarica()}>
            Carica l’altra
          </button>
        </div>
      )}

      {/* Foglio di disegno */}
      <div className="relative min-h-0 flex-1 overflow-hidden bg-[#f4f5f7]">
        <svg
          ref={svg}
          className={`absolute inset-0 size-full touch-none select-none ${strumentoDisegno ? 'cursor-crosshair' : ''}`}
          onPointerDown={giu}
          onPointerMove={muovi}
          onPointerUp={(e) => su(e)}
          onPointerCancel={(e) => su(e, true)}
          onPointerLeave={(e) => {
            if (e.pointerType === 'mouse' && !gesto.current) setCursore(null)
          }}
          onDoubleClick={() => {
            if (bozza.length >= 2 && (strumento.tipo === 'parete' || strumento.tipo === 'struttura')) concludi(false)
          }}
          onContextMenu={(e) => e.preventDefault()}
        >
          <defs>
            <pattern id="pl-griglia" width={lp} height={lp} patternUnits="userSpaceOnUse" x={v.x} y={v.y}>
              <path d={`M ${lp} 0 L 0 0 0 ${lp}`} fill="none" stroke="#dfe3e8" strokeWidth={1} />
            </pattern>
            <pattern id="pl-griglia-forte" width={lf} height={lf} patternUnits="userSpaceOnUse" x={v.x} y={v.y}>
              <path d={`M ${lf} 0 L 0 0 0 ${lf}`} fill="none" stroke="#c3cad3" strokeWidth={1} />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="#ffffff" />
          {lp >= 6 && <rect width="100%" height="100%" fill="url(#pl-griglia)" pointerEvents="none" />}
          {lf >= 6 && lf < 4000 && <rect width="100%" height="100%" fill="url(#pl-griglia-forte)" pointerEvents="none" />}

          {vista && (
            <g transform={`translate(${v.x} ${v.y}) scale(${v.k})`}>
              <Disegno
                doc={docVisibile}
                pxPerM={v.k}
                sfondoUrl={sfondoUrl.data}
                misure={misure}
                interattivo={!strumentoDisegno}
                attivo={livello}
                tenue={livello === 'ambiente' ? 'allestimento' : null}
                allestimento={mostraAllestimento || livello === 'allestimento'}
              />
            </g>
          )}

          {/* Selezione e maniglie (in pixel dello schermo) */}
          {el && <Selezione el={el} S={S} k={v.k} vertice={vertice} modificabile={modificabile && !fermo} />}

          {/* Struttura da mettere: segue il dito (o sta al centro dello schermo) */}
          {vista && strumento.tipo === 'modello' && modificabile && (
            <g transform={`translate(${v.x} ${v.y}) scale(${v.k})`} opacity={0.6} pointerEvents="none">
              <Disegno doc={{ ...doc, elementi: [posaStruttura(doc, strumento.struttura, cursore?.p ?? centroSchermo())] }} pxPerM={v.k} misure={misure} />
            </g>
          )}

          {/* Disegno in corso */}
          {anteprimaDisegno && anteprimaDisegno.length > 0 && (
            <AnteprimaDisegno punti={anteprimaDisegno} S={S} strumento={strumento} colore={voceAttiva?.colore} />
          )}
          {calibra && (
            <g pointerEvents="none">
              <line {...linea(S(calibra.a), S(calibra.b))} stroke="#d97706" strokeWidth={3} />
              <circle cx={S(calibra.a).x} cy={S(calibra.a).y} r={6} fill="#d97706" />
              <circle cx={S(calibra.b).x} cy={S(calibra.b).y} r={6} fill="#d97706" />
            </g>
          )}
          {cursore && strumentoDisegno && (
            <g pointerEvents="none">
              {cursore.guida === 'vertice' ? (
                <rect x={S(cursore.p).x - 7} y={S(cursore.p).y - 7} width={14} height={14} fill="none" stroke="#2563eb" strokeWidth={2} />
              ) : (
                <circle cx={S(cursore.p).x} cy={S(cursore.p).y} r={6} fill="#2563eb" fillOpacity={0.25} stroke="#2563eb" strokeWidth={2} />
              )}
              <line x1={S(cursore.p).x - 14} y1={S(cursore.p).y} x2={S(cursore.p).x + 14} y2={S(cursore.p).y} stroke="#2563eb" strokeWidth={1} />
              <line x1={S(cursore.p).x} y1={S(cursore.p).y - 14} x2={S(cursore.p).x} y2={S(cursore.p).y + 14} stroke="#2563eb" strokeWidth={1} />
            </g>
          )}
          {misuraCorrente && (
            <g pointerEvents="none">
              <text
                x={misuraCorrente.dove.x}
                y={misuraCorrente.dove.y}
                textAnchor="middle"
                fontSize={15}
                fontWeight={700}
                fill="#1e3a8a"
                stroke="#ffffff"
                strokeWidth={4}
                paintOrder="stroke"
                fontFamily="system-ui, sans-serif"
              >
                {misuraCorrente.testo}
              </text>
            </g>
          )}
        </svg>

        {/* Avvisi sopra il foglio */}
        <div className="pointer-events-none absolute inset-x-0 top-2 flex flex-col items-center gap-1.5 px-3">
          {/* Livello: ambiente o allestimento */}
          <div className="pointer-events-auto flex rounded-full bg-superficie/95 p-1 shadow-lg ring-1 ring-bordo" role="group" aria-label="Livello">
            {(
              [
                ['ambiente', 'Ambiente'],
                ['allestimento', 'Allestimento'],
              ] as const
            ).map(([l, t]) => (
              <button
                key={l}
                type="button"
                aria-pressed={livello === l}
                onClick={() => setLivello(l)}
                className={`rounded-full px-3.5 py-1.5 text-[13px] font-semibold ${livello === l ? 'bg-primario text-white' : 'text-testo-tenue'}`}
              >
                {t}
              </button>
            ))}
          </div>
          {!doc.scalaVerificata && (doc.sfondo || doc.elementi.length > 0) && (
            <button
              type="button"
              disabled={!modificabile}
              onClick={() => setStrumento({ tipo: 'scala' })}
              className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1.5 text-[13px] font-semibold text-amber-900 shadow"
            >
              <TriangleAlert className="size-4" /> Scala non verificata: misure indicative{modificabile ? ' · Imposta' : ''}
            </button>
          )}
          <span className="rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-medium text-white">Griglia {metri(passo)}</span>
        </div>

      </div>

      {/* Pannelli in basso */}
      {modificabile && strumento.tipo !== 'seleziona' && (
        <BarraDisegno
          key={strumento.tipo === 'struttura' || strumento.tipo === 'sostegno' || strumento.tipo === 'apparecchio' ? `${strumento.tipo}-${strumento.voce}` : strumento.tipo}
          ruotaModello={() => strumento.tipo === 'modello' && setStrumentoGrezzo({ tipo: 'modello', struttura: ruotaStruttura(strumento.struttura, 90, strumento.struttura.modello?.centro ?? { x: 0, y: 0 }) })}
          modelloAlCentro={() => strumento.tipo === 'modello' && posaModello(strumento.struttura, centroSchermo())}
          strumento={strumento}
          doc={doc}
          bozza={bozza}
          calibra={calibra}
          nuovoTesto={nuovoTestoIn}
          annullaPunto={() => setBozza(bozza.slice(0, -1))}
          concludi={concludi}
          aggiungiTratto={(dx, dy) => {
            const da = bozza[bozza.length - 1] ?? aggancia(doc, aMondo({ x: (dim?.l ?? 0) / 2, y: (dim?.h ?? 0) / 2 }), { k: v.k, griglia: true }).p
            setBozza([...(bozza.length ? bozza : [da]), { x: da.x + dx, y: da.y + dy }])
          }}
          creaStanza={(l, h) => {
            const c = aggancia(doc, aMondo({ x: (dim?.l ?? 0) / 2, y: (dim?.h ?? 0) / 2 }), { k: v.k, griglia: true }).p
            const nuova = stanzaRettangolare(c.x - l / 2, c.y - h / 2, l, h)
            aggiungi(nuova)
          }}
          applicaCalibrazione={applicaCalibrazione}
          annullaCalibrazione={() => setCalibra(null)}
          creaTesto={(testo) => {
            if (nuovoTestoIn && testo.trim()) aggiungi(nuovoTesto(nuovoTestoIn, testo.trim(), Math.max(0.2, Math.round((16 / v.k) * 10) / 10)))
            setNuovoTestoIn(null)
          }}
          cambiaGenere={(g) => setStrumentoGrezzo({ tipo: 'zona', genere: g })}
          cambiaOggetto={(t) => setStrumentoGrezzo({ tipo: 'oggetto', oggetto: t })}
          fine={() => setStrumento({ tipo: 'seleziona' })}
          voce={voceAttiva}
          messi={voceAttiva ? doc.elementi.filter((e) => e.tipo === 'apparecchio' && e.voce === voceAttiva.id).length : 0}
          struttura={opzStruttura}
          setStruttura={setOpzStruttura}
          cambiaTipo={() => voceAttiva && setPannello({ tipo: 'tipi', famiglia: voceAttiva.famiglia })}
        />
      )}
      {el && strumento.tipo === 'seleziona' && (
        <Proprieta
          el={el}
          doc={doc}
          vertice={vertice}
          verificata={doc.scalaVerificata}
          modificabile={modificabile}
          cambia={cambiaElemento}
          suMuro={(o) => suMuro(o, doc, v.k)}
          suStruttura={(a) => suStruttura(a, docVisibile, v.k)}
          struttura={{
            trasforma: trasformaStruttura,
            applica: (d, id) => {
              applica(d)
              if (id) {
                setSelezione(id)
                setVertice(null)
              }
            },
            mettiSostegno: (t) => usaVoce(t),
            lavoro: lavoro.data ?? null,
            apriTipi: () => setPannello({ tipo: 'tipi', famiglia: 'struttura' }),
            cambiaTipo: () => el.tipo === 'struttura' && setPannello({ tipo: 'tipi', famiglia: 'struttura', attuale: el.voce }),
          }}
          modificaVoce={(id) => setPannello({ tipo: 'voce', id })}
          cambiaTipo={(a) => {
            const f = famigliaDi(doc, a.voce)
            if (f) setPannello({ tipo: 'tipi', famiglia: f, attuale: a.voce })
          }}
          duplica={(copia) => aggiungi(copia.tipo === 'apparecchio' ? { ...copia, numero: prossimoNumero(doc, copia.voce) } : copia)}
          elimina={() => elimina(el.id)}
          chiudi={() => {
            setSelezione(null)
            setVertice(null)
          }}
          setVertice={setVertice}
        />
      )}
      {modificabile && (
        <BarraStrumenti
          strumento={strumento}
          cambia={setStrumento}
          livello={livello}
          famigliaAttiva={voceAttiva?.famiglia ?? null}
          apriTipi={(f) => setPannello({ tipo: 'tipi', famiglia: f })}
          apriPannello={(t) => setPannello({ tipo: t })}
        />
      )}
      {!modificabile && <div className="pb-safe bg-superficie" />}

      {menu && (
        <MenuEditor
          chiudi={() => setMenu(false)}
          p={p}
          lavoro={lavoro.data ?? null}
          doc={doc}
          nome={nome}
          rinomina={setNome}
          modificabile={modificabile}
          sfondoPath={sfondoPath}
          sfondoUrl={sfondoUrl.data ?? null}
          griglia={griglia}
          setGriglia={setGriglia}
          misure={misure}
          setMisure={setMisure}
          adatta={() => adatta()}
          cambiaDoc={(d) => applica(d)}
          cambiaSfondo={async (immagine, nuovoDoc) => {
            let percorso: string | null = null
            await salvataggio.conRevisione(async (rev) => {
              const r = await cambiaSfondo({ id: p.id, lavoro_id: p.lavoro_id, sfondo_path: sfondoPath }, rev, immagine, nuovoDoc)
              percorso = r.sfondo_path
              return r.revisione
            }, { documento: nuovoDoc, nome })
            applica(nuovoDoc)
            setSfondoPath(percorso)
            if (nuovoDoc.sfondo) {
              adatta(nuovoDoc)
              setStrumento({ tipo: 'scala' })
            }
          }}
          imposta={() => setStrumento({ tipo: 'scala' })}
          allinea={() => setStrumento({ tipo: 'sfondo' })}
          apriPannello={(t) => setPannello({ tipo: t })}
          mostraAllestimento={mostraAllestimento}
          setMostraAllestimento={setMostraAllestimento}
        />
      )}

      {pannello && (
        <PannelloAllestimento
          iniziale={pannello}
          doc={doc}
          modificabile={modificabile}
          lavoro={lavoro.data ?? null}
          applica={(d) => applica(d)}
          usa={(v, d) => {
            // dal «Cambia tipo» di un apparecchio selezionato: cambia quello, non si mette niente di nuovo
            // (d è il documento del pannello: con il tipo appena creato dentro)
            const app = pannello.tipo === 'tipi' && pannello.attuale ? d.elementi.find((e) => e.id === selezione) : null
            if (app?.tipo === 'apparecchio') {
              if (app.voce !== v.id) applica(sostituisci(d, app.id, cambiaTipo(d, app, v)))
              toast.success(`Ora è ${v.sigla} · ${v.nome}`)
            } else if (app?.tipo === 'struttura') {
              if (v.simbolo !== 'americana') toast.error('Una struttura è fatta d’americana: scegli un tipo d’americana')
              else {
                if (app.voce !== v.id) applica(sostituisci(d, app.id, { ...app, voce: v.id }))
                toast.success(`${app.nome}: ora è ${v.sigla} · ${v.nome}`)
              }
            } else usaVoce(v)
          }}
          seleziona={(id) => {
            const x = doc.elementi.find((e) => e.id === id)
            setStrumento({ tipo: 'seleziona' })
            setLivelloGrezzo(x?.livello ?? livello)
            setMostraAllestimento(true)
            setSelezione(id)
            setVertice(null)
            // la si porta al centro del foglio (senza cambiare lo zoom)
            if (x?.tipo === 'struttura' && dim) {
              const c = centroStruttura(x)
              setVista((w) => (w ? { ...w, x: dim.l / 2 - c.x * w.k, y: dim.h * 0.4 - c.y * w.k } : w))
            }
          }}
          mettiStruttura={(s, d) => {
            if (d !== doc) applica(d)
            setLivelloGrezzo('allestimento')
            setMostraAllestimento(true)
            setStrumento({ tipo: 'modello', struttura: s })
          }}
          chiudi={() => setPannello(null)}
        />
      )}

      {vista3d && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 text-white">
              <LoaderCircle className="size-8 animate-spin" />
            </div>
          }
        >
          <Vista3d doc={docVisibile} nome={nome} chiudi={() => setVista3d(false)} />
        </Suspense>
      )}
    </div>
  )
}

function linea(a: Punto, b: Punto) {
  return { x1: a.x, y1: a.y, x2: b.x, y2: b.y }
}

const BLU = '#2563eb'

function Selezione({ el, S, k, vertice, modificabile }: { el: Elemento; S: (p: Punto) => Punto; k: number; vertice: number | null; modificabile: boolean }) {
  const cerchi = modificabile ? maniglie(el, k) : []
  let contorno: ReactNode = null
  if (ePoligonale(el)) {
    const pts = el.punti.map((p) => S(p)).map((p) => `${p.x},${p.y}`).join(' ')
    contorno = el.tipo === 'zona' || el.chiusa ? <polygon points={pts} fill="none" stroke={BLU} strokeWidth={2} /> : <polyline points={pts} fill="none" stroke={BLU} strokeWidth={2} />
  } else if (el.tipo === 'quota') {
    contorno = <line {...linea(S(el.a), S(el.b))} stroke={BLU} strokeWidth={2} />
  } else if (el.tipo === 'struttura') {
    const r = riquadro(el.lati.flatMap((l) => puntiLato(el.nodi[l.a], el.nodi[l.b], l.curva)))
    const rot = cerchi.find((m) => m.tipo === 'rotazione')
    contorno = (
      <>
        {el.lati.map((l, i) => (
          <polyline key={i} points={puntiLato(el.nodi[l.a], el.nodi[l.b], l.curva).map((p) => `${S(p).x},${S(p).y}`).join(' ')} fill="none" stroke={BLU} strokeWidth={2} strokeDasharray={el.nascosta ? '6 4' : undefined} />
        ))}
        {r && rot && <line {...linea(S({ x: (r.minX + r.maxX) / 2, y: r.minY }), S(rot.p))} stroke={BLU} strokeWidth={1.5} />}
      </>
    )
  } else if (eRuotabile(el)) {
    const pts = angoliOggetto(el).map(S)
    const alto = S({ x: (angoliOggetto(el)[0].x + angoliOggetto(el)[1].x) / 2, y: (angoliOggetto(el)[0].y + angoliOggetto(el)[1].y) / 2 })
    const rot = cerchi.find((m) => m.tipo === 'rotazione')
    contorno = (
      <>
        <polygon points={pts.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={BLU} strokeWidth={2} strokeDasharray="6 4" />
        {rot && <line {...linea(alto, S(rot.p))} stroke={BLU} strokeWidth={1.5} />}
      </>
    )
  } else {
    const pts = puntiElemento(el).map(S)
    const xs = pts.map((p) => p.x)
    const ys = pts.map((p) => p.y)
    contorno = <rect x={Math.min(...xs) - 4} y={Math.min(...ys) - 4} width={Math.max(...xs) - Math.min(...xs) + 8} height={Math.max(...ys) - Math.min(...ys) + 8} fill="none" stroke={BLU} strokeWidth={1.5} strokeDasharray="6 4" />
  }
  return (
    <g pointerEvents="none">
      {contorno}
      {cerchi.map((m, i) => {
        const s = S(m.p)
        if (m.tipo === 'medio') {
          return (
            <g key={i}>
              <circle cx={s.x} cy={s.y} r={8} fill="#ffffff" stroke={BLU} strokeWidth={1.5} />
              <path d={`M ${s.x - 4} ${s.y} h 8 M ${s.x} ${s.y - 4} v 8`} stroke={BLU} strokeWidth={1.8} />
            </g>
          )
        }
        const attivo = m.tipo === 'vertice' && m.i === vertice
        return <circle key={i} cx={s.x} cy={s.y} r={m.tipo === 'rotazione' ? 9 : 8} fill={attivo ? BLU : '#ffffff'} stroke={BLU} strokeWidth={2.5} />
      })}
    </g>
  )
}

function AnteprimaDisegno({ punti, S, strumento, colore }: { punti: Punto[]; S: (p: Punto) => Punto; strumento: Strumento; colore?: string }) {
  const s = punti.map(S)
  if (strumento.tipo === 'stanza' && s.length === 2) {
    const [a, b] = s
    return <rect x={Math.min(a.x, b.x)} y={Math.min(a.y, b.y)} width={Math.abs(b.x - a.x)} height={Math.abs(b.y - a.y)} fill="#2563eb" fillOpacity={0.08} stroke={BLU} strokeWidth={2.5} pointerEvents="none" />
  }
  const pts = s.map((p) => `${p.x},${p.y}`).join(' ')
  return (
    <g pointerEvents="none">
      {strumento.tipo === 'zona' && s.length >= 3 && <polygon points={pts} fill="#2563eb" fillOpacity={0.08} stroke="none" />}
      <polyline points={pts} fill="none" stroke={strumento.tipo === 'scala' ? '#d97706' : strumento.tipo === 'struttura' ? (colore ?? BLU) : BLU} strokeWidth={strumento.tipo === 'parete' || strumento.tipo === 'struttura' ? 4 : 2.5} strokeDasharray={strumento.tipo === 'zona' ? '8 5' : undefined} />
      {s.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={i === 0 ? 6 : 4} fill="#ffffff" stroke={strumento.tipo === 'scala' ? '#d97706' : BLU} strokeWidth={2} />
      ))}
    </g>
  )
}
