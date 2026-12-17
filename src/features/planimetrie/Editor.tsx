import {
  ChevronLeft,
  Download,
  Maximize,
  Minus,
  Plus,
  Cloud,
  CloudCheck,
  CloudOff,
  Layers,
  LoaderCircle,
  Map as IconaMappa,
  Redo2,
  Settings2,
  SlidersHorizontal,
  TriangleAlert,
  Undo2,
} from 'lucide-react'
import { angoliSerie } from './americane/catalogo'
import { Fragment, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type PointerEvent as PE, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { consiglioScontro, quotaLibera, scontriDi, scontroNuovo, testoScontri, testoScontro, type Scontro } from './americane/scontri'
import { Pulsante } from '../../components/ui/Pulsante'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { gsap } from '../../lib/animazioni'
import { conMouse } from '../../lib/mouse'
import { useOnline } from '../../lib/online'
import { useTorna } from '../../lib/torna'
import { useAuth } from '../auth/useAuth'
import { messaggioErrore } from '../inventario/azioni'
import { useUrlFoto } from '../inventario/foto'
import { SchermataErrore } from '../inventario/SchermataErrore'
import { useLavoro } from '../lavori/dati'
import {
  aggancia,
  cambiaForma,
  filaTra,
  manigliaVicina,
  maniglie,
  passoGriglia,
  riferimento,
  sposta,
  spostaForma,
  spostaOggetto,
  suMuro,
  tiraBordo,
  tiraForma,
  trascinaManiglia,
  type Guida,
  type Maniglia,
} from './aggancio'
import { arredo, misuraArredo, pezziArredo, testoPezzi } from './arredi'
import { MisureVive } from './MisureVive'
import { VistaLato } from './VistaLato'
import { accosta, accostaPunto, apertureDi, assi, bordi, lato as latoDi, puntiForma, quantiLati, raddrizza, raddrizzaNelDisegno, spostaParete, trasformaParete, type Cambiata } from './stanze'
import { bloccato, conSeguito, nelRiquadro, passoGruppo, riassunto, riquadroGruppo, sceglibili, spostaGruppo, togliGruppo } from './gruppo'
import { PannelloAllestimento, type VistaPannello } from './PannelloAllestimento'
import { AFFIANCATA_DA, creaColonna, Laterale, spazioCoperto } from './contestoLaterale'
import { ColonnaPannelli, PannelloLaterale, type VoceColonna } from './Laterale'
import { Segmenti } from './Segmenti'
import {
  appendibile,
  armaStrutture,
  struttureVicine,
  pianoSotto,
  posaApparecchio,
  strutturaDi,
  testoPosa,
  trascinaApparecchio,
  trasformaOggetto,
  cambiaTipo,
  centroStruttura,
  dettaglioStruttura,
  ePiatta,
  famigliaDi,
  giunti,
  latiStruttura,
  nascosti,
  posaStruttura,
  puntoSuStruttura,
  ruotaStruttura,
  nuovaStruttura,
  nuovaTorre,
  nuovoApparecchio,
  nuovoSostegno,
  misureStruttura,
  prossimoNumero,
  puntoSostegno,
  quotaAppeso,
  quotaIniziale,
  sostegniAiNodi,
  spezzaLato,
  strutturaVicina,
  suStruttura,
  testoMisure,
  trasforma,
  type MappaLati,
  type PuntoStruttura,
} from './allestimento'
import { aggiungiSostegno, arriviTraverso, conAmericana, lunghezzeDritte, mettiTraverso, monta, montabile, pezziVicini, postiTorre, postoVicino, scalaDisegno, pronta, trascinaNodo } from './montaggio'
import { cambiaSfondo, leggiPlanimetria, usePlanimetria, type Planimetria } from './dati'
import { Disegno } from './Disegno'
import {
  applicaScalaSfondo,
  distanza,
  eOggetto,
  ePoligonale,
  metri,
  APERTURE,
  nuovaParete,
  nuovaQuota,
  nuovoArredo,
  nuovaZona,
  nuovoOggetto,
  nuovoTesto,
  puntiElemento,
  proiezioneSegmento,
  riquadro,
  riquadroDocumento,
  angoliOggetto,
  eRuotabile,
  formatta,
  nuovoId,
  SOSTEGNI,
  trovaVoce,
  VERSIONE_DOCUMENTO,
  type Documento,
  type Elemento,
  type Livello,
  type Oggetto,
  type Poligonale,
  type Punto,
  type Struttura,
  type Voce,
} from './modello'
import { BarraDisegno, BarraInsieme, BarraStrumenti, CatalogoOggetti, MenuEditor, Proprieta, type OpzioniStruttura, type Strumento } from './Pannelli'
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
  | { tipo: 'attesa'; id: number; inizio: Punto; bersaglio: string | null; maniglia: Maniglia | null; /** elementi sotto il dito, dal più alto */ sotto: string[]; /** si stanno scegliendo più elementi */ insieme: boolean }
  | { tipo: 'pan'; id: number; ultimo: Punto }
  /** ignora: strutture già sopra l'apparecchio quando lo si è preso (non lo prendono finché il dito non se ne va) */
  | { tipo: 'sposta'; id: number; inizio: Punto; prima: Documento; el: Elemento; ignora: Map<string, number> }
  /** el: l'elemento da trascinare (per una struttura col «+» è già spezzato: «mappa» dice dove finiscono gli appesi) */
  | { tipo: 'maniglia'; id: number; maniglia: Maniglia; prima: Documento; el: Elemento; mappa?: MappaLati }
  /** strumenti di disegno. a = dove si è premuto: trascinando si disegna da lì (stanze, misure, file di transenne) */
  | { tipo: 'mira'; id: number; inizio: Punto; a: Punto; tira: boolean }
  /** tutti gli scelti insieme (tutti = anche quelli che vanno con loro) */
  | { tipo: 'gruppo'; id: number; inizio: Punto; prima: Documento; tutti: Set<string> }
  /** riquadro che sceglie quello che c'è dentro */
  | { tipo: 'riquadro'; id: number; a: Punto }
  | { tipo: 'pinch'; d0: number; k0: number; m0: Punto; prima: Documento }
  | { tipo: 'sfondo'; id: number; inizio: Punto; prima: Documento }

const K_MIN = 0.3
const K_MAX = 3000
const SOGLIA_TOCCO = 8
/** trascinamento per disegnare: un po' di più, così un tocco incerto resta un tocco */
const SOGLIA_DISEGNO = 12

/**
 * Vista che mostra tutto il disegno (o 20 × 14 m se è vuoto) nella parte
 * libera dal pannello; sopra e sotto resta il posto per i pulsanti.
 */
function vistaAdatta(d: Documento, dim: { l: number; h: number }): Vista {
  const r = riquadroDocumento(d) ?? { minX: 0, minY: 0, maxX: 20, maxY: 14 }
  const bw = Math.max(r.maxX - r.minX, 2)
  const bh = Math.max(r.maxY - r.minY, 2)
  const lato = 48
  const grande = dim.h > 480
  const sopra = grande ? 112 : 48
  // sotto ci sono «Vedi tutto» e le sigle più basse
  const sotto = grande ? 92 : 48
  const k = Math.min(K_MAX, Math.max(K_MIN, Math.min((dim.l - lato * 2) / bw, (dim.h - sopra - sotto) / bh)))
  return { k, x: dim.l / 2 - ((r.minX + r.maxX) / 2) * k, y: sopra + (dim.h - sopra - sotto) / 2 - ((r.minY + r.maxY) / 2) * k }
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
    /**
     * Immagine di riferimento cambiata o tolta: il file vecchio non c'è più, quindi
     * «Annulla» non può riportarlo. La nuova vale anche per i disegni di prima
     * (altrimenti tornava la posizione della vecchia immagine sotto quella nuova).
     */
    cambiaImmagine: useCallback((d: Documento) => {
      const con = (x: Documento) => ({ ...x, sfondo: d.sfondo })
      setS((v) => ({ passato: v.passato.map(con), presente: d, futuro: v.futuro.map(con) }))
    }, []),
    /** cambio provvisorio (durante un trascinamento) */
    anteprima: useCallback((d: Documento) => setS((v) => ({ ...v, presente: d })), []),
    /** se = solo se il disegno è ancora questo */
    annulla: useCallback(
      (se?: Documento) =>
        setS((v) => (v.passato.length && (!se || v.presente === se) ? { passato: v.passato.slice(0, -1), presente: v.passato[v.passato.length - 1], futuro: [v.presente, ...v.futuro] } : v)),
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
    <span className={`flex items-center gap-1 text-nota ${v.classe}`} role="status">
      {v.icona}
      <span className="max-w-[9rem] truncate">{v.testo}</span>
    </span>
  )
}

function Editor({ p, iniziale, modificabile, piuNuova, ricarica }: { p: Planimetria; iniziale: Iniziale; modificabile: boolean; piuNuova: boolean; ricarica: () => Promise<void> }) {
  const torna = useTorna()
  const lavoro = useLavoro(p.lavoro_id)
  const storia = useStoria(iniziale.documento)
  const { doc, annulla, applica: scrivi, anteprima: mostra } = storia
  /** quello che si sta trascinando non ci sta: resta all'ultimo posto buono finché il dito non va più in là */
  const [urto, setUrto] = useState<string | null>(null)
  const avvisaScontro = (x: Scontro, d: Documento) => void toast.error(testoScontro(x, d), { id: 'scontro', description: consiglioScontro(x) })
  /**
   * Ogni modifica passa di qui. Se un'americana finirebbe dentro un'altra non si fa
   * niente, si dice perché e torna false.
   */
  const applica = useCallback((d: Documento, prima?: Documento): boolean => {
    const x = scontroNuovo(doc, d)
    if (x) {
      avvisaScontro(x, d)
      return false
    }
    scrivi(d, prima)
    return true
  }, [doc, scrivi])
  /** Come «applica», mentre si trascina. False = non ci sta, il disegno resta com'era */
  const anteprima = (d: Documento): boolean => {
    const x = scontroNuovo(doc, d)
    setUrto(x && testoScontro(x, d))
    if (!x) mostra(d)
    return !x
  }
  /** Trascinamento lasciato perdere: torna tutto com'era */
  const rimetti = (d: Documento) => {
    setUrto(null)
    mostra(d)
  }
  /** Trascinamento finito: resta l'ultimo posto buono */
  const concludiTrascinamento = (prima: Documento) => {
    if (urto) toast.warning(urto, { id: 'scontro', description: 'È rimasta dove c’era posto.' })
    setUrto(null)
    applica(doc, prima)
  }
  const [nome, setNome] = useState(iniziale.nome)
  const [sfondoPath, setSfondoPath] = useState(p.sfondo_path)
  const sfondoUrl = useUrlFoto(sfondoPath)
  const salvataggio = useSalvataggio(p, { documento: doc, nome }, modificabile, iniziale.revisione)

  const [strumento, setStrumentoGrezzo] = useState<Strumento>(() =>
    modificabile && p.documento.sfondo && !p.documento.scalaVerificata && p.documento.elementi.length === 0 ? { tipo: 'scala' } : { tipo: 'seleziona' },
  )
  const [selezione, setSelezione] = useState<string | null>(null)
  /** più elementi scelti insieme (null = se ne sceglie uno alla volta). anche = pure quelli dell'altro livello */
  const [insieme, setInsieme] = useState<{ ids: ReadonlySet<string>; anche: boolean } | null>(null)
  /** riquadro che si sta trascinando per sceglierli (metri) */
  const [riquadroScelta, setRiquadroScelta] = useState<{ a: Punto; b: Punto } | null>(null)
  const [vertice, setVerticeGrezzo] = useState<number | null>(null)
  /** muro scelto della stanza (o lato della zona) */
  const [lato, setLatoGrezzo] = useState<number | null>(null)
  const setVertice = useCallback((i: number | null) => {
    setVerticeGrezzo(i)
    setLatoGrezzo(null)
  }, [])
  const setLato = (i: number | null) => {
    setVerticeGrezzo(null)
    setLatoGrezzo(i)
  }
  /** angoli delle stanze: a squadra (di solito) o liberi */
  const [liberi, setLiberi] = useState(false)
  /** dove è cominciato il trascinamento che disegna */
  const [partenza, setPartenza] = useState<Punto | null>(null)
  const [bozza, setBozza] = useState<Punto[]>([])
  const [cursore, setCursore] = useState<{ p: Punto; guida: Guida } | null>(null)
  /** apparecchio trascinato: struttura che si illumina (dove si appende) e cosa succede lasciandolo */
  const [aggancio, setAggancio] = useState<{ su: string | null; testo: string } | null>(null)
  const [calibra, setCalibra] = useState<{ a: Punto; b: Punto } | null>(null)
  const [nuovoTestoIn, setNuovoTestoIn] = useState<Punto | null>(null)
  const [griglia, setGriglia] = useState(true)
  const [misure, setMisure] = useState(true)
  const [menu, setMenu] = useState<'menu' | 'esporta' | null>(null)
  // livello che si modifica: l'ambiente (muri, porte…) o l'allestimento (americane, luci…)
  const [livello, setLivelloGrezzo] = useState<Livello>(() => (iniziale.documento.voci.length ? 'allestimento' : 'ambiente'))
  const [pannello, setPannello] = useState<VistaPannello | null>(null)
  /** la pagina che si vede nel pannello Allestimento (ci si sposta anche da dentro) */
  const [pagina, setPagina] = useState<VistaPannello | null>(null)
  /** catalogo degli oggetti aperto */
  const [catalogo, setCatalogo] = useState(false)
  /** si guarda dall'alto, una struttura di lato, o in 3D */
  const [veduta, setVeduta] = useState<'pianta' | 'lato' | '3d'>('pianta')
  const inPianta = veduta === 'pianta'
  const [mostraAllestimento, setMostraAllestimento] = useState(true)
  const [opzStruttura, setOpzStruttura] = useState<OpzioniStruttura>({ quota: 5, sostegno: null })

  const svg = useRef<SVGSVGElement>(null)
  const [dim, setDim] = useState<{ l: number; h: number } | null>(null)
  const [vista, setVistaGrezza] = useState<Vista | null>(null)
  /** la vista mostra tutto il disegno e nessuno l'ha ancora spostata: quando si apre un pannello si riadatta */
  const tuttoInVista = useRef(true)
  const setVista = useCallback((n: Vista | null | ((w: Vista | null) => Vista | null)) => {
    tuttoInVista.current = false
    setVistaGrezza(n)
  }, [])
  /** la colonna dei pannelli e il suo posto nella pagina (i pannelli ci vanno con un portale) */
  const [colonna] = useState(creaColonna)
  /** apre il pannello Allestimento su una pagina (se era già aperto, lo porta in vista) */
  const apriPannello = (v: VistaPannello) => {
    setPannello(v)
    colonna.mostra('allestimento')
  }
  const [slot, setSlot] = useState<HTMLDivElement | null>(null)
  const statoColonna = useSyncExternalStore(colonna.ascolta, colonna.get)
  /** quanto disegno coprono il pannello e la barra delle icone (px) */
  const coperto = spazioCoperto(statoColonna)
  const gesto = useRef<Gesto | null>(null)
  const puntatori = useRef(new Map<number, Punto>())
  /** Maiusc premuto: si disegna senza raddrizzare */
  const maiusc = useRef(false)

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
    setPartenza(null)
    setInsieme(null)
    setRiquadroScelta(null)
    setCatalogo(false)
    // nella vista 3D si usano solo scelta, traverso e sostegni, di lato solo la scelta: per disegnare si torna alla pianta
    if (s.tipo !== 'seleziona') setVeduta((x) => (x === '3d' && (s.tipo === 'traverso' || s.tipo === 'sostegno') ? x : 'pianta'))
    if (s.tipo !== 'seleziona') {
      setSelezione(null)
      setVertice(null)
      // si comincia a disegnare: il pannello non deve coprire il foglio
      colonna.faSpazio()
    }
  }, [colonna, setVertice])

  /** Avviso con il suo «Annulla» (sul telefono l'avviso copre quello in alto). Vale finché il disegno è ancora quello */
  const avvisaConAnnulla = useCallback((testo: string, dopo: Documento) => {
    toast.success(testo, { action: { label: 'Annulla', onClick: () => annulla(dopo) } })
  }, [annulla])

  /**
   * Si cambia strumento a metà di un disegno: quello che c'è già resta (muro,
   * zona o struttura), non si butta. base = il documento da cui partire.
   */
  const tieniBozza = (base: Documento = doc) => {
    if (strumento.tipo === 'struttura') {
      if (bozza.length >= 2) mettiStruttura(bozza, false, base)
      return
    }
    const nuovo = strumento.tipo === 'parete' && bozza.length >= 2 ? nuovaParete(bozza, false) : strumento.tipo === 'zona' && bozza.length >= 3 ? nuovaZona(bozza, strumento.genere) : null
    if (!nuovo) return
    const d = { ...base, elementi: [...base.elementi, nuovo] }
    applica(d)
    avvisaConAnnulla(nuovo.tipo === 'parete' ? 'Muro aggiunto' : 'Zona aggiunta', d)
  }
  /** Strumento scelto dall'utente */
  const scegliStrumento = (s: Strumento) => {
    tieniBozza()
    setStrumento(s)
  }

  const setLivello = (l: Livello) => {
    scegliStrumento({ tipo: 'seleziona' })
    setSelezione(null)
    setVertice(null)
    setLivelloGrezzo(l)
    if (l === 'allestimento') setMostraAllestimento(true)
  }

  // ----- più elementi insieme -----
  /** quelli che si possono prendere: del livello in uso, o di tutti e due */
  const prendibili = (anche = insieme?.anche ?? false) => sceglibili(docVisibile, anche ? null : livello)
  const scelti = useMemo(() => {
    if (!insieme) return []
    const ids = new Set(insieme.ids)
    if (riquadroScelta) for (const e of nelRiquadro(sceglibili(docVisibile, insieme.anche ? null : livello), riquadroScelta.a, riquadroScelta.b)) ids.add(e.id)
    return docVisibile.elementi.filter((e) => ids.has(e.id) && !bloccato(e))
  }, [insieme, riquadroScelta, docVisibile, livello])
  /** si comincia a sceglierne più di uno (tenendo quello già scelto) */
  const scegliInsieme = (altri: string[] = []) => {
    const prima = selezione
    tieniBozza()
    setStrumento({ tipo: 'seleziona' })
    setSelezione(null)
    setVertice(null)
    setVeduta('pianta')
    setInsieme({ ids: new Set([...(el && prima && !bloccato(el) ? [prima] : []), ...altri]), anche: false })
  }
  const scegliTutto = () => setInsieme((g) => ({ ids: new Set(prendibili(g?.anche).map((e) => e.id)), anche: g?.anche ?? false }))
  const eliminaInsieme = () => {
    if (!insieme || !scelti.length) return
    const d = togliGruppo(doc, new Set(scelti.map((e) => e.id)))
    const n = doc.elementi.length - d.elementi.length
    applica(d)
    setInsieme({ ...insieme, ids: new Set() })
    avvisaConAnnulla(n === 1 ? 'Tolto 1 elemento' : `Tolti ${n} elementi`, d)
  }

  /** tipo dell'allestimento che si sta mettendo */
  const voceAttiva: Voce | null = strumento.tipo === 'struttura' || strumento.tipo === 'sostegno' || strumento.tipo === 'apparecchio' ? trovaVoce(doc, strumento.voce) : null
  const usaVoce = (voce: Voce, base: Documento = doc) => {
    // si cambia solo il tipo d'americana: gli angoli già messi restano
    if (strumento.tipo === 'struttura' && voce.famiglia === 'struttura' && !SOSTEGNI.has(voce.simbolo)) {
      setStrumentoGrezzo({ tipo: 'struttura', voce: voce.id })
      return
    }
    tieniBozza(base)
    setLivelloGrezzo('allestimento')
    setMostraAllestimento(true)
    setStrumento(voce.famiglia !== 'struttura' ? { tipo: 'apparecchio', voce: voce.id } : SOSTEGNI.has(voce.simbolo) ? { tipo: 'sostegno', voce: voce.id } : { tipo: 'struttura', voce: voce.id })
  }

  /**
   * La parte del disegno non coperta dalla colonna dei pannelli (px).
   * «apre»: si sta per aprire un pannello (es. scegliendo un elemento), che
   * coprirà il disegno anche se ora la colonna è chiusa.
   */
  const libero = (apre = false) => {
    const s = colonna.get()
    const c = spazioCoperto(apre && !s.aperto && !s.ridottaDaUtente ? { ...s, aperto: true, attivo: s.attivo ?? 'elemento' } : s)
    return { l: Math.max(80, (dim?.l ?? 0) - c.destra), h: Math.max(80, (dim?.h ?? 0) - c.basso) }
  }
  /** L'elemento appena scelto, se finisce sotto il pannello, si porta nella parte libera */
  const portaInVista = (e: Elemento | null | undefined) => {
    if (!e || !dim) return
    const r = riquadro(puntiElemento(e))
    if (!r) return
    const c = { x: (r.minX + r.maxX) / 2, y: (r.minY + r.maxY) / 2 }
    const lib = libero(true)
    // (senza toccare «tuttoInVista»: se il disegno era tutto in vista si riadatta da solo)
    setVistaGrezza((w) => {
      if (!w) return w
      const sx = c.x * w.k + w.x
      const sy = c.y * w.k + w.y
      const x = sx > 24 && sx < lib.l - 24 ? w.x : lib.l / 2 - c.x * w.k
      const y = sy > 24 && sy < lib.h - 24 ? w.y : lib.h / 2 - c.y * w.k
      return x === w.x && y === w.y ? w : { ...w, x, y }
    })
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
      setVistaGrezza((w) => w ?? vistaAdatta(docIniziale.current, { l: d.l - spazioCoperto(colonna.get()).destra, h: d.h }))
    })
    ro.observe(nodo)
    return () => ro.disconnect()
  }, [colonna])

  /** porta la vista a «a» con lo stesso movimento morbido del pannello */
  const volo = useRef<gsap.core.Tween | null>(null)
  const vistaOra = useRef(vista)
  useEffect(() => {
    vistaOra.current = vista
  })
  const vola = useCallback((a: Vista) => {
    volo.current?.kill()
    const da = vistaOra.current
    tuttoInVista.current = true
    if (!da) return setVistaGrezza(a)
    const t = { ...da }
    volo.current = gsap.to(t, { ...a, duration: 0.5, ease: 'ios', onUpdate: () => (tuttoInVista.current ? setVistaGrezza({ ...t }) : volo.current?.kill()) })
  }, [])
  useEffect(() => () => void volo.current?.kill(), [])

  const adatta = (d: Documento = doc) => {
    if (dim) vola(vistaAdatta(d, libero()))
  }

  // si apre o si chiude un pannello (o cambia la finestra): se il disegno era tutto
  // in vista lo si rimette tutto nella parte libera. Sul telefono no: lì il pannello
  // copre metà altezza e il disegno diventerebbe un francobollo.
  const docOra = useRef(doc)
  useEffect(() => {
    docOra.current = doc
  })
  const largo = dim?.l ?? 0
  const alto = dim?.h ?? 0
  useEffect(() => {
    if (!largo || largo < AFFIANCATA_DA || !tuttoInVista.current || gesto.current) return
    vola(vistaAdatta(docOra.current, { l: Math.max(80, largo - coperto.destra), h: alto }))
  }, [largo, alto, coperto.destra, vola])

  // gli avvisi si leggono sopra al disegno, non sopra ai pulsanti del pannello aperto
  useEffect(() => {
    const stile = document.documentElement.style
    stile.setProperty('--centro-avvisi', `calc((100% - ${coperto.destra}px) / 2)`)
    // più giù di «Ambiente / Allestimento» e del quadretto
    stile.setProperty('--alto-avvisi', '8.75rem')
    return () => {
      stile.removeProperty('--centro-avvisi')
      stile.removeProperty('--alto-avvisi')
    }
  }, [coperto.destra])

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
  }, [setVista])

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
  }, [zoom, setVista])

  // ----- modifiche -----
  const sostituisci = (d: Documento, id: string, nuovo: Elemento): Documento => ({ ...d, elementi: d.elementi.map((e) => (e.id === id ? nuovo : e)) })
  const aggiungi = (nuovo: Elemento, seleziona = true) => {
    if (!applica({ ...doc, elementi: [...doc.elementi, nuovo] })) return false
    if (seleziona) {
      setStrumentoGrezzo({ tipo: 'seleziona' })
      setSelezione(nuovo.id)
      setVertice(null)
      setCursore(null)
      portaInVista(nuovo)
    }
    return true
  }
  const elimina = useCallback(
    (id: string) => {
      const x = doc.elementi.find((e) => e.id === id)
      if (x?.tipo === 'struttura' && x.bloccata) {
        toast.error(`${x.nome} è bloccata: sbloccala per eliminarla`)
        return
      }
      // una stanza porta via le sue porte; tolto il palco, quello che ci stava sopra scende a terra
      if (x?.tipo === 'parete') {
        const n = apertureDi(doc, x).length
        const d = trasformaParete(doc, x, null)
        applica(d)
        if (n) avvisaConAnnulla(`Tolti i muri e ${n === 1 ? 'la loro apertura' : `le loro ${n} aperture`}`, d)
      } else applica(x && eOggetto(x) ? trasformaOggetto(doc, x, null) : { ...doc, elementi: doc.elementi.filter((e) => e.id !== id) })
      setSelezione(null)
      setVertice(null)
    },
    [applica, avvisaConAnnulla, doc, setVertice],
  )

  /** Modifica dal pannello delle proprietà */
  const cambiaElemento = (nuovo: Elemento) => {
    const vecchio = doc.elementi.find((e) => e.id === nuovo.id)
    // una struttura si porta dietro gli apparecchi appesi
    if (vecchio?.tipo === 'struttura' && nuovo.tipo === 'struttura') applica(trasforma(doc, vecchio, nuovo))
    // il palco si porta dietro quello che ci sta sopra (anche cambiando altezza)
    else if (vecchio && eOggetto(vecchio) && eOggetto(nuovo)) applica(trasformaOggetto(doc, vecchio, nuovo))
    // le porte sono spesse come il loro muro
    else if (vecchio?.tipo === 'parete' && nuovo.tipo === 'parete' && vecchio.spessore !== nuovo.spessore) applica(trasformaParete(doc, vecchio, nuovo))
    else applica(sostituisci(doc, nuovo.id, nuovo))
  }

  /** Stanza o zona cambiata dal pannello o dalle misure sul disegno */
  const cambiaStanza = (prima: Poligonale, r: Cambiata) => {
    if (!(prima.tipo === 'parete' && r.el.tipo === 'parete' && prima.chiusa !== r.el.chiusa) && r.el.punti.length === prima.punti.length && r.el.punti.every((q, i) => distanza(q, prima.punti[i]) < 1e-6)) {
      toast.error('Con questa misura i muri si incrocerebbero')
      return
    }
    applica(cambiaForma(doc, prima, r))
    if (r.el.punti.length !== prima.punti.length) setVertice(null)
  }
  /** Porta o finestra in mezzo al muro scelto */
  const apriNelMuro = (p: Poligonale, i: number, tipo: 'porta' | 'finestra') => {
    const { a, b } = latoDi(p, i)
    aggiungi(suMuro(nuovoOggetto(tipo, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }), doc, v.k))
  }

  /** Strumenti che disegnano trascinando: si preme dove comincia e si lascia dove finisce */
  const tirabile =
    strumento.tipo === 'stanza' ||
    strumento.tipo === 'quota' ||
    strumento.tipo === 'zona' ||
    (strumento.tipo === 'oggetto' && !APERTURE.has(strumento.oggetto) && arredo(strumento)?.uso !== 'fisso')

  /** Quello che nasce andando da «da» a q (o toccando q, se da è null): si vede mentre si disegna ed è quello che resta */
  function cosaNasce(da: Punto | null, q: Punto): Elemento | null {
    const [x, y] = da ? [Math.min(da.x, q.x), Math.min(da.y, q.y)] : [q.x, q.y]
    const [l, h] = da ? [Math.abs(q.x - da.x), Math.abs(q.y - da.y)] : [0, 0]
    if (strumento.tipo === 'stanza') return l >= 0.3 && h >= 0.3 ? nuovaParete(puntiForma(strumento.forma, x, y, l, h), true) : null
    if (strumento.tipo === 'zona') return da && l >= 0.1 && h >= 0.1 ? nuovaZona(puntiForma('rettangolo', x, y, l, h), strumento.genere) : null
    if (strumento.tipo !== 'oggetto') return null
    if (APERTURE.has(strumento.oggetto)) return suMuro(nuovoOggetto(strumento.oggetto, q), doc, v.k)
    const id = arredo(strumento)?.id
    const rotazione = strumento.rotazione ?? 0
    const o: Oggetto = { ...(id ? nuovoArredo(id, q) : nuovoOggetto(strumento.oggetto, q)), rotazione }
    if (da && id && arredo(strumento)?.uso === 'riga') return filaTra(o, da, q)
    if (da && l >= 0.1 && h >= 0.1) {
      // girato di 90° la sua larghezza è l'altezza del rettangolo
      const [w, d] = Math.abs(Math.sin((rotazione * Math.PI) / 180)) > 0.5 ? [h, l] : [l, h]
      return { ...o, ...(id ? misuraArredo(id, w, d) : { larghezza: w, profondita: d }), x: x + l / 2, y: y + h / 2 }
    }
    const a = accosta(o, bordi(doc, new Set()), 10 / v.k)
    return { ...o, x: o.x + (a.dx ?? 0), y: o.y + (a.dy ?? 0) }
  }

  /** Punto agganciato per gli strumenti di disegno (inizio = da dove si sta trascinando) */
  const puntoDisegno = (m: Punto, inizio: Punto | null = partenza): { p: Punto; guida: Guida } => {
    if (strumento.tipo === 'stanza' || strumento.tipo === 'oggetto' || (strumento.tipo === 'zona' && inizio)) {
      const oggetto = strumento.tipo === 'oggetto'
      const riga = oggetto && arredo(strumento)?.uso === 'riga'
      // un oggetto si mette dove si tocca, non sull'angolo della stanza vicina
      const g = aggancia(oggetto && !riga && !inizio ? { ...doc, elementi: [] } : doc, m, { k: v.k, griglia, da: riga ? inizio : null, livello })
      if (g.guida === 'vertice' || g.guida === 'angolo' || (oggetto && !inizio)) return g
      const a = accostaPunto(m, oggetto ? bordi(doc, new Set()) : assi(doc, ''), 10 / v.k)
      return a.x || a.y ? { p: { x: a.x ? a.p.x : g.p.x, y: a.y ? a.p.y : g.p.y }, guida: 'muro' } : g
    }
    if (strumento.tipo === 'traverso') {
      // sul lato della struttura (sull'angolo vicino; il secondo punto a squadra col primo)
      const s = doc.elementi.find((e) => e.id === strumento.struttura)
      const x = s?.tipo === 'struttura' ? puntoPerTraverso(s, m, v.k) : null
      return x ? { p: x.punto, guida: x.t === 0 || x.t === 1 ? 'vertice' : 'muro' } : { p: m, guida: null }
    }
    if ((strumento.tipo === 'apparecchio' && appendibile(voceAttiva)) || strumento.tipo === 'sostegno') {
      // vicino a una struttura si appende sul suo asse (un sostegno anche sui nodi)
      const st = strutturaVicina(docVisibile, m, v.k)
      if (st) {
        if (strumento.tipo === 'sostegno') {
          // una torre va sugli angoli o tra due pezzi: si vede subito dove finisce
          const posto = voceAttiva?.simbolo === 'torre' ? postoVicino(st.struttura, doc.voci, m) : null
          if (posto) return { p: posto.p, guida: 'vertice' }
          const nodo = st.struttura.nodi.find((n) => distanza(n, m) < 14 / v.k)
          if (nodo) return { p: nodo, guida: 'vertice' }
        }
        return { p: st.punto, guida: 'muro' }
      }
      // una torre in americana sta anche in piedi da sola: lì si aggancia come il resto
      if (strumento.tipo === 'sostegno' && voceAttiva?.simbolo !== 'torre') return { p: m, guida: null }
    }
    const da =
      strumento.tipo === 'parete' || strumento.tipo === 'zona' || strumento.tipo === 'struttura'
        ? (bozza[bozza.length - 1] ?? null)
        : strumento.tipo === 'quota'
          ? (inizio ?? bozza[0] ?? null)
          : null
    // calibrando sull'immagine non si aggancia alla griglia (conta il punto preciso)
    const muri = strumento.tipo === 'parete' || strumento.tipo === 'zona' || strumento.tipo === 'quota'
    return aggancia(doc, m, {
      k: v.k,
      griglia: griglia && strumento.tipo !== 'scala',
      da,
      prima: bozza[bozza.length - 2],
      angoli: strumento.tipo === 'struttura' && voceAttiva ? angoliSerie(voceAttiva) : undefined,
      linee: muri ? assi(doc, '') : undefined,
      libero: maiusc.current && strumento.tipo !== 'scala',
      extra: bozza,
      livello,
    })
  }

  /** Una struttura nuova che a quell'altezza passerebbe dentro un'altra va all'altezza libera più vicina (null = lì non ci sta) */
  const alPosto = (base: Documento, s: Struttura): { s: Struttura; nota: string } | null => {
    const quota = quotaLibera(base, s)
    if (quota === s.quota) return { s, nota: '' }
    const con = { ...base, elementi: [...base.elementi, s] }
    if (quota !== null) return { s: { ...s, quota }, nota: ` Sta a ${metri(quota)} da terra: a ${metri(s.quota)} passava dentro ${testoScontri(scontriDi(con, s.id), s, con).replace('Passa dentro ', '')}.` }
    const x = scontroNuovo(base, con)
    if (x) avvisaScontro(x, con)
    return null
  }

  /** Mette una struttura con i punti disegnati (e un sostegno su ogni angolo, se scelto) */
  const mettiStruttura = (punti: Punto[], chiusa: boolean, base: Documento = doc) => {
    if (!voceAttiva) return false
    let s = nuovaStruttura(base, voceAttiva, punti, chiusa, opzStruttura.quota)
    const sostegno = opzStruttura.sostegno ? trovaVoce(base, opzStruttura.sostegno) : null
    if (sostegno) s = sostegniAiNodi(base, s, sostegno)
    // restano i pezzi mostrati mentre si disegna (7 m → 3 + 3 + 1); i cubi si aggiungono
    const r = monta(s, base.voci, { disegnata: true, soloPezzi: true })
    const posto = alPosto(base, r.struttura)
    if (!posto) return false
    s = posto.s
    if (!applica({ ...base, elementi: [...base.elementi, s] })) return false
    const cubi = montabile(s, base.voci) ? giunti(s, voceAttiva, base.voci).filter((g) => g?.cubo).length : 0
    if (!r.chiude) toast.warning(`${s.nome}: con questi pezzi l’anello non si chiude preciso. Prova a farlo a squadra.${posto.nota}`)
    else toast.success(`${s.nome} messa: ${testoMisure(misureStruttura(s))}${cubi ? `, ${cubi} ${cubi === 1 ? 'cubo compreso' : 'cubi compresi'}` : ''}.${posto.nota}`)
    return true
  }

  /** Mette la struttura di «Nuova struttura» con il centro in p, e la seleziona */
  const posaModello = (pronta: Struttura, p: Punto) => {
    const posto = alPosto(doc, posaStruttura(doc, pronta, p))
    if (!posto || !aggiungi(posto.s)) return
    const { s } = posto
    const d = dettaglioStruttura(s, doc.voci)
    toast.success(`${s.nome} messa: ${d.testo}${posto.nota && `.${posto.nota}`}`)
  }
  /** Traverso tra due punti di una struttura: nascono i cubi a T; sostegni e appesi seguono */
  const posaTraverso = (s: Struttura, a: PuntoStruttura, b: PuntoStruttura) => {
    const r = mettiTraverso(s, doc.voci, a, b)
    if ('errore' in r) {
      toast.error(r.errore)
      return false
    }
    if (!applica(trasforma(doc, s, r.struttura, r.mappa))) return false
    setStrumento({ tipo: 'seleziona' })
    setSelezione(s.id)
    setVertice(null)
    if (!r.chiude) toast.warning('Il traverso non torna preciso con i pezzi: mettilo a squadra, su due punti uno di fronte all’altro')
    else    toast.success(`Traverso di ${metri(r.metri)}: ${dettaglioStruttura(r.struttura, doc.voci).testo}`)
    return true
  }
  /** Centro dello schermo sulla pianta (agganciato alla griglia) */
  const centroSchermo = () => aggancia(doc, aMondo({ x: (dim?.l ?? 0) / 2, y: (dim?.h ?? 0) / 2 }), { k: v.k, griglia: true }).p

  /** La struttura «prima» diventa «dopo», con gli apparecchi appesi */
  const trasformaStruttura = (prima: Struttura, dopo: Struttura, mappa?: MappaLati) => applica(trasforma(doc, prima, dopo, mappa))

  /** Chiude la parete o la zona in disegno */
  const concludi = useCallback(
    (chiudi: boolean) => {
      if (strumento.tipo === 'parete') {
        const chiusa = chiudi && bozza.length >= 3
        if (bozza.length >= 2) aggiungi(chiusa ? chiusaDritta(nuovaParete(bozza, true)) : nuovaParete(bozza, false))
      } else if (strumento.tipo === 'zona') {
        if (bozza.length >= 3) aggiungi(chiusaDritta(nuovaZona(bozza, strumento.genere)))
        else toast.error('Una zona ha almeno 3 punti')
      } else if (strumento.tipo === 'struttura') {
        // se non ci sta, il disegno a metà resta: si sposta l'ultimo punto o si cambia altezza
        if (bozza.length >= 2 && !mettiStruttura(bozza, chiudi && bozza.length >= 3)) return
      }
      setBozza([])
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [strumento, bozza, doc],
  )

  /** Il dito si è alzato su questo punto (strumenti di disegno) */
  function metti(m: Punto, inizio: Punto | null = null) {
    const { p: q } = puntoDisegno(m, inizio)
    switch (strumento.tipo) {
      case 'parete':
      case 'struttura':
      case 'zona': {
        if (inizio) {
          const z = cosaNasce(inizio, q)
          if (z) aggiungi(z)
          return
        }
        const ultimo = bozza[bozza.length - 1]
        if (ultimo && distanza(ultimo, q) < 1e-6) return
        if (bozza.length >= 3 && distanza(bozza[0], q) < 1e-6) {
          if (strumento.tipo === 'parete') aggiungi(chiusaDritta(nuovaParete(bozza, true)))
          else if (strumento.tipo === 'struttura') {
            if (!mettiStruttura(bozza, true)) return
          } else aggiungi(chiusaDritta(nuovaZona(bozza, strumento.genere)))
          setBozza([])
          return
        }
        setBozza([...bozza, q])
        return
      }
      case 'stanza':
      case 'quota':
      case 'scala': {
        const a = inizio ?? bozza[0]
        if (!a) {
          setBozza([q])
          return
        }
        setBozza([])
        if (distanza(a, q) < 0.01) return
        if (strumento.tipo === 'stanza') {
          const s = cosaNasce(a, q)
          if (s) aggiungi(s)
          else toast.error('Troppo stretta: trascina in diagonale, da un angolo a quello opposto')
        } else if (strumento.tipo === 'quota') aggiungi(nuovaQuota(a, q))
        else setCalibra({ a, b: q })
        return
      }
      case 'oggetto': {
        const o = cosaNasce(inizio, q)
        if (!o) return
        const uso = arredo(strumento)?.uso
        // auto e transenne si mettono una dopo l'altra; il resto si sceglie, così lo si allarga subito
        if (uso === 'fisso' || uso === 'riga') applica({ ...doc, elementi: [...doc.elementi, o] })
        else aggiungi(o)
        return
      }
      case 'testo':
        setNuovoTestoIn(q)
        return
      case 'apparecchio': {
        if (!voceAttiva) return
        // resta lo stesso strumento: si mettono più apparecchi uno dopo l'altro
        const st = appendibile(voceAttiva) ? strutturaVicina(docVisibile, q, v.k) : null
        let a = nuovoApparecchio(voceAttiva, q, prossimoNumero(doc, voceAttiva.id), 0)
        a = { ...a, quota: st ? quotaAppeso(st.struttura, a, trovaVoce(doc, st.struttura.voce), st) : quotaIniziale(doc, voceAttiva, q) }
        applica({ ...doc, elementi: [...doc.elementi, a] })
        return
      }
      case 'modello':
        posaModello(strumento.struttura, q)
        return
      case 'traverso':
        puntoTraverso(m, v.k)
        return
      case 'sostegno': {
        // resta lo strumento: si mettono più sostegni uno dopo l'altro
        const st = strutturaVicina(docVisibile, q, v.k)
        sostegnoSu(st?.struttura ?? null, q, v.k)
        return
      }
    }
  }

  /**
   * Il disegno con l'elemento spostato di (dx, dy) sulla pianta. Un apparecchio
   * che si appende va sulla struttura vicina (che si illumina) o sul piano sotto
   * (palco o pavimento, alla sua altezza); le strutture si portano dietro gli
   * appesi, il palco quello che ci sta sopra; porte e finestre vanno sul muro.
   * k = pixel per metro, per le tolleranze.
   */
  function conSpostamento(prima: Documento, el: Elemento, dx: number, dy: number, k: number, ignora?: Map<string, number>): { doc: Documento; su: Struttura | null; testo: string | null } {
    if (el.tipo === 'apparecchio') {
      const visibile = { ...prima, elementi: prima.elementi.filter((x) => !daNascondere.has(x.id)) }
      const p = { x: el.x + dx, y: el.y + dy }
      // le strutture che erano sopra si «armano» quando il dito se ne allontana
      if (ignora) armaStrutture(visibile, ignora, p, k)
      const r = trascinaApparecchio(visibile, el, p, k, ignora)
      return { doc: sostituisci(prima, el.id, r.app), su: r.su, testo: testoPosa(visibile, r.app, r.su) }
    }
    const nuovo = sposta(el, dx, dy)
    if (el.tipo === 'struttura' && nuovo.tipo === 'struttura') return { doc: trasforma(prima, el, nuovo), su: null, testo: null }
    if (eOggetto(el) && eOggetto(nuovo)) return { doc: trasformaOggetto(prima, el, suMuro(nuovo, prima, k)), su: null, testo: null }
    if (el.tipo === 'parete') return { doc: spostaParete(prima, el, dx, dy), su: null, testo: null }
    return { doc: sostituisci(prima, el.id, nuovo), su: null, testo: null }
  }
  /** L'apparecchio appeso portato giù, sul palco o a terra sotto di lui (null se non è appeso) */
  const aTerra = (a: Elemento) => {
    if (a.tipo !== 'apparecchio' || !strutturaDi(doc, a)) return null
    const giu = posaApparecchio(doc, a, a, null)
    return { app: giu, testo: pianoSotto(doc, a) > 0 ? 'Metti sul palco' : 'Metti a terra' }
  }

  /** Dove parte o arriva un traverso: sugli angoli e tra due pezzi, se la struttura è montata a pezzi */
  function puntoPerTraverso(s: Struttura, m: Punto, k: number) {
    const primo = strumento.tipo === 'traverso' ? strumento.primo?.punto : undefined
    const x = puntoSuStruttura(s, m, k, primo)
    // dopo il primo punto si va dritti di fronte, se si tocca lì vicino
    const fronte = primo && arriviTraverso(s, primo).sort((a, b) => distanza(a.p, m) - distanza(b.p, m))[0]
    if (fronte && distanza(fronte.p, m) < Math.max(1.5, 40 / k)) return { lato: fronte.lato, t: fronte.t, punto: fronte.p }
    const posto = x && postoVicino(s, doc.voci, m)
    return posto ? { lato: posto.lato, t: posto.t, punto: posto.p } : x
  }

  /** Un punto del traverso, dalla pianta o dalla vista 3D (k = pixel per metro lì) */
  function puntoTraverso(m: Punto, k: number) {
    if (strumento.tipo !== 'traverso') return
    const s = doc.elementi.find((e) => e.id === strumento.struttura)
    if (s?.tipo !== 'struttura') return
    const x = puntoPerTraverso(s, m, k)
    if (!x) {
      toast.error(`${conMouse('Tocca')} ${s.nome}: il traverso parte e arriva sulla struttura`)
      return
    }
    if (!strumento.primo) {
      setStrumentoGrezzo({ ...strumento, primo: x })
      setBozza([x.punto])
      return
    }
    posaTraverso(s, strumento.primo, x)
  }

  /** Un sostegno del tipo in uso sotto la struttura s, vicino a q (dalla pianta o dalla vista 3D) */
  function sostegnoSu(s: Struttura | null, q: Punto, k: number) {
    if (!voceAttiva) return
    if (!s && voceAttiva.simbolo === 'torre') {
      const t = nuovaTorre(doc, voceAttiva, q)
      if (!applica({ ...doc, elementi: [...doc.elementi, t] })) return
      toast.success(`${voceAttiva.sigla}.${t.numero}: torre da sola, alta ${metri(t.alto)}`)
      return
    }
    if (!s) {
      toast.error(conMouse('Tocca una struttura: il sostegno va sotto l’americana'))
      return
    }
    if (s.bloccata) {
      toast.error(`${s.nome} è bloccata: sbloccala per aggiungere sostegni`)
      return
    }
    const x = nuovoSostegno(doc, s, voceAttiva, q, k)
    if (!x) return
    const posto = voceAttiva.simbolo === 'torre' ? postoVicino(s, doc.voci, q) : null
    mettiSostegnoIn(s, voceAttiva, posto ?? x)
  }

  /** Mette il sostegno in quel punto del lato. Una torre porta il suo cubo: la struttura si allunga, gli appesi seguono */
  function mettiSostegnoIn(s: Struttura, voce: Voce, dove: PuntoStruttura) {
    const x = { id: nuovoId(), voce: voce.id, numero: prossimoNumero(doc, voce.id), lato: dove.lato, t: dove.t }
    const p = puntoSostegno(s, x)
    if (s.sostegni.some((y) => distanza(puntoSostegno(s, y), p) < 0.05)) {
      toast.error('Qui c’è già un sostegno')
      return
    }
    const r = aggiungiSostegno(s, doc.voci, x)
    if ('errore' in r) {
      toast.error(r.errore)
      return
    }
    if (!applica(trasforma(doc, s, r.struttura, r.mappa))) return
    setVertice(null)
    const sigla = `${voce.sigla}.${x.numero}`
    if (!r.chiude) toast.warning(`${sigla} messa, ma con il suo cubo l’anello non si chiude preciso: controlla i pezzi`)
    else if (voce.simbolo === 'torre' && r.cubi) {
      toast.success(`${sigla}: ${r.cubi === 1 ? 'aggiunto il suo cubo' : `aggiunti ${r.cubi} cubi${r.cubi === 2 ? ' (uno anche di fronte, così l’anello si chiude)' : ', così l’anello si chiude'}`}. Ora è ${testoMisure(misureStruttura(r.struttura))}`)
    }
  }

  /** Di 90 gradi: quello che si sta mettendo o l'oggetto scelto */
  function gira() {
    const g = (n: number) => ((n + 90 + 180) % 360) - 180
    if (strumento.tipo === 'oggetto') setStrumentoGrezzo({ ...strumento, rotazione: g(strumento.rotazione ?? 0) })
    else if (strumento.tipo === 'seleziona' && el && eOggetto(el)) cambiaElemento({ ...el, rotazione: g(el.rotazione) })
  }

  // ----- puntatore -----
  const posizione = (e: { clientX: number; clientY: number }): Punto => {
    const r = svg.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }

  function giu(e: PE<SVGSVGElement>) {
    if (e.pointerType === 'mouse' && e.button > 2) return
    svg.current?.setPointerCapture(e.pointerId)
    maiusc.current = e.shiftKey
    const s = posizione(e)
    puntatori.current.set(e.pointerId, s)

    if (puntatori.current.size === 2) {
      // secondo dito: zoom; si annulla quello che stava facendo il primo
      const g = gesto.current
      const prima = g && (g.tipo === 'sposta' || g.tipo === 'gruppo' || g.tipo === 'maniglia' || g.tipo === 'sfondo') ? g.prima : doc
      if (prima !== doc) rimetti(prima)
      const [a, b] = [...puntatori.current.values()]
      const c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      gesto.current = { tipo: 'pinch', d0: Math.max(10, distanza(a, b)), k0: v.k, m0: aMondo(c), prima }
      setCursore(null)
      setPartenza(null)
      setRiquadroScelta(null)
      setAggancio(null)
      return
    }
    if (puntatori.current.size > 2) return

    // tasto destro o centrale del mouse: sempre spostamento del foglio
    if (e.button === 1 || e.button === 2) {
      gesto.current = { tipo: 'pan', id: e.pointerId, ultimo: s }
      return
    }
    if (modificabile && strumento.tipo === 'sfondo') {
      if (doc.sfondo) gesto.current = { tipo: 'sfondo', id: e.pointerId, inizio: aMondo(s), prima: doc }
      return
    }
    if (modificabile && strumento.tipo !== 'seleziona') {
      if (calibra || nuovoTestoIn) return
      const c = puntoDisegno(aMondo(s), null)
      gesto.current = { tipo: 'mira', id: e.pointerId, inizio: s, a: c.p, tira: false }
      setCursore(c)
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
    gesto.current = { tipo: 'attesa', id: e.pointerId, inizio: s, bersaglio, maniglia, sotto, insieme: modificabile && (!!insieme || (!maniglia && e.pointerType === 'mouse' && (e.shiftKey || e.ctrlKey || e.metaKey))) }
  }

  function muovi(e: PE<SVGSVGElement>) {
    maiusc.current = e.shiftKey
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
      if (!g.tira && tirabile && !bozza.length && distanza(s, g.inizio) >= SOGLIA_DISEGNO) {
        g.tira = true
        setPartenza(g.a)
      }
      setCursore(puntoDisegno(aMondo(s), g.tira ? g.a : null))
      return
    }
    if (g.tipo === 'attesa') {
      if (distanza(s, g.inizio) < (e.pointerType === 'mouse' ? 3 : SOGLIA_TOCCO)) return
      if (g.insieme) {
        const p = aMondo(g.inizio)
        const r = riquadroGruppo(scelti)
        const centro = r && S({ x: (r.minX + r.maxX) / 2, y: (r.minY + r.maxY) / 2 })
        // si prende uno degli scelti (o la maniglia al centro): si spostano tutti
        if (scelti.length && ((centro && distanza(centro, g.inizio) < 26) || g.sotto.some((id) => scelti.some((x) => x.id === id)))) {
          gesto.current = { tipo: 'gruppo', id: g.id, inizio: p, prima: doc, tutti: conSeguito(doc, new Set(scelti.map((x) => x.id))) }
        } else {
          if (!insieme) scegliInsieme()
          gesto.current = { tipo: 'riquadro', id: g.id, a: p }
        }
        muovi(e)
        return
      }
      const preso = modificabile && e.pointerType === 'mouse' && g.bersaglio !== selezione ? doc.elementi.find((x) => x.id === g.bersaglio && eOggetto(x) && x.tipo !== 'palco') : undefined
      if (g.maniglia && el) {
        let elemento = el
        let man = g.maniglia
        // il "+" a metà lato aggiunge un punto e lo trascina
        let mappa: MappaLati | undefined
        if (man.tipo === 'medio' && el.tipo === 'struttura') {
          // il lato diventa due: il punto nuovo è l'ultimo nodo
          const r = spezzaLato(el, man.i)
          elemento = r.struttura
          mappa = r.mappa
          man = { tipo: 'vertice', i: el.nodi.length, p: man.p }
          setVertice(man.i)
        } else if (man.tipo === 'vertice') setVertice(man.i)
        else if (man.tipo === 'lato') setLato(man.i)
        gesto.current = { tipo: 'maniglia', id: g.id, maniglia: man, prima: doc, el: elemento, mappa }
      } else if (modificabile && g.bersaglio === selezione && el?.tipo === 'parete' && el.chiusa) {
        // un muro della stanza si tira da qualunque punto (tutta la stanza si sposta dal centro)
        const p = aMondo(g.inizio)
        const i = latoVicino(el, p)
        setLato(i)
        gesto.current = { tipo: 'maniglia', id: g.id, maniglia: { tipo: 'lato', i, p, angolo: 0 }, prima: doc, el }
      } else if (preso) {
        // con il mouse un oggetto si prende e si sposta subito, senza sceglierlo prima
        setSelezione(preso.id)
        setVertice(null)
        gesto.current = { tipo: 'sposta', id: g.id, inizio: aMondo(g.inizio), prima: doc, el: preso, ignora: new Map() }
      } else if (modificabile && g.bersaglio && g.bersaglio === selezione && el && !fermo) {
        // una struttura si porta dietro gli apparecchi appesi; un apparecchio appeso si può staccare
        const ignora = el.tipo === 'apparecchio' ? struttureVicine(doc, el, v.k) : new Map<string, number>()
        if (el.tipo === 'apparecchio') ignora.delete(strutturaDi(doc, el)?.id ?? '')
        gesto.current = { tipo: 'sposta', id: g.id, inizio: aMondo(g.inizio), prima: doc, el, ignora }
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
    if (g.tipo === 'riquadro') {
      setRiquadroScelta({ a: g.a, b: m })
      return
    }
    if (g.tipo === 'gruppo') {
      const d = passoGruppo(g.prima, g.tutti, m.x - g.inizio.x, m.y - g.inizio.y, { k: v.k, griglia })
      anteprima(spostaGruppo(g.prima, new Set(scelti.map((x) => x.id)), d.x, d.y, v.k, g.tutti))
      setAggancio({ su: null, testo: `Spostati di ${metri(Math.hypot(d.x, d.y), doc.scalaVerificata)}` })
      return
    }
    if (g.tipo === 'sfondo') {
      const sf = g.prima.sfondo
      if (sf) anteprima({ ...g.prima, sfondo: { ...sf, x: sf.x + m.x - g.inizio.x, y: sf.y + m.y - g.inizio.y } })
      return
    }
    if (g.tipo === 'sposta') {
      let dx = m.x - g.inizio.x
      let dy = m.y - g.inizio.y
      if (ePoligonale(g.el)) {
        anteprima(spostaForma(g.prima, g.el, dx, dy, { k: v.k, griglia }))
        return
      }
      if (eOggetto(g.el) && !APERTURE.has(g.el.tipo)) {
        anteprima(trasformaOggetto(g.prima, g.el, spostaOggetto(g.prima, g.el, dx, dy, { k: v.k, griglia })))
        return
      }
      const r0 = riferimento(g.el)
      if (griglia) {
        const { passo } = passoGriglia(v.k)
        dx = Math.round((r0.x + dx) / passo) * passo - r0.x
        dy = Math.round((r0.y + dy) / passo) * passo - r0.y
      }
      const r = conSpostamento(g.prima, g.el, dx, dy, v.k, g.ignora)
      anteprima(r.doc)
      const nuovo = r.testo ? { su: r.su?.id ?? null, testo: r.testo } : null
      setAggancio((x) => (x?.su === nuovo?.su && x?.testo === nuovo?.testo ? x : nuovo))
      return
    }
    if (g.tipo === 'maniglia') {
      if (ePoligonale(g.el)) {
        anteprima(tiraForma(g.prima, g.el, g.maniglia, m, { k: v.k, griglia, libero: liberi || e.shiftKey }))
        return
      }
      if (g.maniglia.tipo === 'bordo' && eOggetto(g.el)) {
        anteprima(trasformaOggetto(g.prima, g.el, tiraBordo(g.prima, g.el, g.maniglia, m, { k: v.k, griglia, libero: false })))
        return
      }
      // una quota o la punta di un'americana restano dritte rispetto all'altro capo
      const man = g.maniglia
      let da: Punto | null = null
      if (man.tipo === 'estremo' && g.el.tipo === 'quota') da = man.quale === 'a' ? g.el.b : g.el.a
      else if (man.tipo === 'vertice' && g.el.tipo === 'struttura') {
        const suoi = g.el.lati.filter((l) => l.a === man.i || l.b === man.i)
        if (suoi.length === 1) da = g.el.nodi[suoi[0].a === man.i ? suoi[0].b : suoi[0].a]
      }
      const agganciato = man.tipo === 'vertice' || man.tipo === 'estremo' ? aggancia(g.prima, m, { k: v.k, griglia, da, libero: e.shiftKey, escludi: g.el.id }).p : m
      if (g.el.tipo === 'struttura' && g.maniglia.tipo === 'vertice') {
        // gli angoli scattano sulle misure che si fanno con i pezzi; un anello a squadra resta a squadra
        const r = trascinaNodo(g.el, doc.voci, g.maniglia.i, agganciato, e.shiftKey)
        const com0 = g.prima.elementi.find((x) => x.id === g.el.id)
        const { mappa } = g
        if (com0?.tipo === 'struttura') {
          anteprima(trasforma(g.prima, com0, r.struttura, mappa ? (l, t) => { const x = mappa(l, t); return x && r.mappa(x.lato, x.t) } : r.mappa))
          setAggancio({ su: null, testo: r.chiude ? testoMisure(misureStruttura(r.struttura)) : 'Così non si chiude preciso con i pezzi' })
        }
        return
      }
      const nuovo = trascinaManiglia(g.el, g.maniglia, agganciato, { griglia, fine: e.shiftKey || !griglia })
      // la struttura com'era nel documento: da lì si ritrovano gli appesi
      const prima = g.prima.elementi.find((x) => x.id === g.el.id)
      anteprima(
        prima?.tipo === 'struttura' && nuovo.tipo === 'struttura'
          ? trasforma(g.prima, prima, nuovo, g.mappa)
          : prima && eOggetto(prima) && eOggetto(nuovo)
            ? trasformaOggetto(g.prima, prima, nuovo)
            : sostituisci(g.prima, g.el.id, nuovo),
      )
    }
  }

  function su(e: PE<SVGSVGElement>, annullato = false) {
    maiusc.current = e.shiftKey
    puntatori.current.delete(e.pointerId)
    const g = gesto.current
    if (!g) return
    if (g.tipo === 'pinch') {
      if (puntatori.current.size === 0) gesto.current = null
      return
    }
    if (g.id !== e.pointerId) return
    gesto.current = null
    setAggancio(null)
    setPartenza(null)
    setRiquadroScelta(null)
    if (annullato) {
      if (g.tipo === 'sposta' || g.tipo === 'gruppo' || g.tipo === 'maniglia' || g.tipo === 'sfondo') rimetti(g.prima)
      setCursore(null)
      return
    }
    if (g.tipo === 'mira') {
      metti(aMondo(posizione(e)), g.tira ? g.a : null)
      if (e.pointerType !== 'mouse') setCursore(null)
      return
    }
    if (g.tipo === 'riquadro') {
      const presi = nelRiquadro(prendibili(), g.a, aMondo(posizione(e))).map((x) => x.id)
      setInsieme((x) => ({ ids: new Set([...(x?.ids ?? []), ...presi]), anche: x?.anche ?? false }))
      return
    }
    if (g.tipo === 'sposta' || g.tipo === 'gruppo' || g.tipo === 'maniglia' || g.tipo === 'sfondo') {
      concludiTrascinamento(g.prima)
      return
    }
    if (g.tipo === 'attesa') {
      if (g.insieme) {
        // un tocco aggiunge, un altro tocco lascia fuori
        const x = doc.elementi.find((q) => q.id === g.bersaglio)
        if (!x) return
        if (bloccato(x)) {
          toast.error(`${x.tipo === 'struttura' ? x.nome : 'Questo'} è bloccata: sbloccala per spostarla o eliminarla`)
          return
        }
        if (!insieme) {
          scegliInsieme(x.id === selezione ? [] : [x.id])
          return
        }
        const ids = new Set(insieme.ids)
        if (!ids.delete(x.id)) ids.add(x.id)
        setInsieme({ ...insieme, ids })
        return
      }
      // tocco senza movimento: selezione
      if (g.maniglia?.tipo === 'vertice') {
        setVertice(g.maniglia.i === vertice ? null : g.maniglia.i)
        return
      }
      if (g.maniglia?.tipo === 'lato') {
        setLato(g.maniglia.i === lato ? null : g.maniglia.i)
        return
      }
      // il «+» di una struttura, toccato e basta, sceglie il suo lato
      if (g.maniglia?.tipo === 'medio' && el?.tipo === 'struttura') {
        setLato(g.maniglia.i === lato ? null : g.maniglia.i)
        return
      }
      // (al centro della stanza può esserci qualcosa da scegliere)
      if (g.maniglia && (g.maniglia.tipo !== 'centro' || !g.bersaglio)) return
      // un tocco su un muro della stanza già scelta sceglie quel muro
      if (modificabile && el?.tipo === 'parete' && g.bersaglio === selezione) {
        const i = latoVicino(el, aMondo(g.inizio))
        if (i !== lato) {
          setLato(i)
          return
        }
      }
      // un altro tocco su quello già selezionato prende quello sotto
      // (es. il sub sotto il line array appeso nello stesso punto)
      const i = g.bersaglio && g.bersaglio === selezione ? g.sotto.indexOf(g.bersaglio) : -1
      const scelto = i >= 0 && g.sotto.length > 1 ? g.sotto[(i + 1) % g.sotto.length] : g.bersaglio
      setSelezione(scelto)
      setVertice(null)
      if (scelto !== selezione) portaInVista(doc.elementi.find((e) => e.id === scelto))
    }
  }

  /** Toglie l'ultimo punto del muro (o della zona, della struttura) che si sta disegnando */
  const togliPunto = () => {
    if (strumento.tipo === 'traverso') {
      setStrumentoGrezzo({ ...strumento, primo: null })
      setBozza([])
    } else setBozza(bozza.slice(0, -1))
  }
  /** «Annulla»: mentre si disegna toglie l'ultimo punto, altrimenti l'ultima modifica */
  const indietroDiUno = () => (bozza.length ? togliPunto() : storia.annulla())

  // ----- tastiera -----
  useEffect(() => {
    const tasto = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, select, [contenteditable="true"]')) return
      // con un foglio sopra i tasti sono suoi; con un pannello «modale» in vista (allestimento,
      // planimetria) annulla e ripeti valgono, Canc e Invio no (non si vede cosa toccherebbero)
      if (t.closest('[role="dialog"]') || document.querySelector('[role="dialog"]')) return
      const modale = !!(t.closest('[data-modale]') || document.querySelector('[data-modale]'))
      // nel 3D, a mani libere, Esc torna alla pianta
      if (e.key === 'Escape' && !inPianta && strumento.tipo === 'seleziona' && !selezione) {
        setVeduta('pianta')
        return
      }
      if (!modificabile) {
        if (e.key === 'Escape') setSelezione(null)
        return
      }
      const ctrl = e.ctrlKey || e.metaKey
      if (ctrl && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) storia.ripeti()
        else indietroDiUno()
      } else if (ctrl && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        storia.ripeti()
      } else if (e.key === 'Escape') {
        if (strumento.tipo === 'traverso') setStrumento({ tipo: 'seleziona' })
        else if (bozza.length) setBozza([])
        else if (strumento.tipo !== 'seleziona') setStrumento({ tipo: 'seleziona' })
        else if (insieme) setInsieme(null)
        else setSelezione(null)
      } else if (ctrl && e.key.toLowerCase() === 'a' && !modale && inPianta) {
        e.preventDefault()
        if (!insieme) scegliInsieme()
        scegliTutto()
      } else if (e.key.toLowerCase() === 'r' && !ctrl && !e.altKey && !modale && inPianta) {
        gira()
      } else if (e.key === 'Enter' && bozza.length && !modale) {
        concludi(false)
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && insieme && !modale) {
        e.preventDefault()
        eliminaInsieme()
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selezione && !modale) {
        // (una struttura bloccata non si elimina: lo dice «elimina»)
        e.preventDefault()
        elimina(selezione)
      }
    }
    window.addEventListener('keydown', tasto)
    return () => window.removeEventListener('keydown', tasto)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modificabile, storia, bozza, strumento, selezione, insieme, scelti, livello, elimina, concludi, setStrumento, inPianta])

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
      // la scala giusta serve comunque: se con le misure vere due americane si toccano lo si dice e basta
      const d = scalaDisegno(doc, f)
      const x = scontroNuovo(doc, d)
      if (x) toast.warning(`Con le misure vere ${testoScontro(x, d).replace('passerebbe', 'passa')}`, { description: consiglioScontro(x) })
      scrivi(d)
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
    if (strumento.tipo === 'oggetto' || (!cursore && !bozza.length)) return null
    const primi = partenza ? [partenza] : bozza
    return cursore ? [...primi, cursore.p] : primi
  }, [bozza, cursore, partenza, strumento.tipo])
  /** quello che nasce lasciando qui */
  const nascente = modificabile && cursore && inPianta ? cosaNasce(partenza ?? (strumento.tipo === 'stanza' ? (bozza[0] ?? null) : null), cursore.p) : null

  const S = aSchermo
  /** le strutture che si possono guardare di lato */
  const diLato = docVisibile.elementi.filter((e): e is Struttura => e.tipo === 'struttura' && e.lati.length > 0)
  /** elemento scelto: le sue misure stanno sul disegno e si toccano per scriverle */
  const misureVive = modificabile && strumento.tipo === 'seleziona' && inPianta && !!el && !!vista
  const strumentoDisegno = modificabile && strumento.tipo !== 'seleziona'

  // misura del segmento in disegno, sopra il dito
  let misuraCorrente: { testo: string; dove: Punto } | null = null
  if (cursore && anteprimaDisegno && anteprimaDisegno.length >= 2) {
    const a = anteprimaDisegno[anteprimaDisegno.length - 2]
    const b = anteprimaDisegno[anteprimaDisegno.length - 1]
    const sb = S(b)
    if (strumento.tipo === 'stanza' || (strumento.tipo === 'zona' && partenza)) {
      misuraCorrente = { testo: `${metri(Math.abs(b.x - a.x), doc.scalaVerificata)} × ${metri(Math.abs(b.y - a.y), doc.scalaVerificata)}`, dove: { x: sb.x, y: sb.y - 44 } }
    } else {
      const d = distanza(a, b)
      const len = strumento.tipo === 'struttura' ? lunghezzeDritte(voceAttiva) : []
      const pezzi = len.length && d > 0.3 ? pezziVicini(d, len) : null
      // una linea non dritta dice di quanti gradi è inclinata
      const g = Math.abs((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI)
      const storta = strumento.tipo !== 'scala' && d > 1e-6 && Math.abs(g / 45 - Math.round(g / 45)) * 45 > 0.05 ? ` · ${formatta(Math.min(g, 180 - g), 1)}°` : ''
      misuraCorrente = { testo: metri(d, doc.scalaVerificata || strumento.tipo === 'scala') + storta + (pezzi ? ` → ${pezzi.map((x) => formatta(x)).join(' + ')}` : ''), dove: { x: sb.x, y: sb.y - 44 } }
    }
  }

  if (cursore && partenza && nascente && eOggetto(nascente)) {
    const pezzi = testoPezzi(nascente)
    const larga = metri(nascente.larghezza, doc.scalaVerificata)
    const misura = arredo(nascente)?.uso === 'riga' ? larga : `${larga} × ${metri(nascente.profondita, doc.scalaVerificata)}`
    misuraCorrente = { testo: pezzi ? `${pezzi} · ${misura}` : misura, dove: { x: S(cursore.p).x, y: S(cursore.p).y - 44 } }
  }

  const stato = salvataggio.stato

  const apri3d = (si: boolean) => {
    if (si && strumento.tipo !== 'seleziona' && strumento.tipo !== 'traverso' && strumento.tipo !== 'sostegno') scegliStrumento({ tipo: 'seleziona' })
    if (si) setInsieme(null)
    setVeduta(si ? '3d' : 'pianta')
  }
  /** Una struttura vista di lato: quella scelta, o la prima che ha altezze diverse */
  const apriDiLato = () => {
    if (strumento.tipo !== 'seleziona') scegliStrumento({ tipo: 'seleziona' })
    setInsieme(null)
    const s = el?.tipo === 'struttura' ? el : (diLato.find((x) => !ePiatta(x)) ?? diLato[0])
    if (s && s.id !== selezione) {
      setSelezione(s.id)
      setVertice(null)
    }
    if (s) setLivelloGrezzo('allestimento')
    setVeduta('lato')
  }

  /** Pannello dell'elemento scelto: sotto la pianta, o dentro la vista 3D */
  const proprieta =
    el && strumento.tipo === 'seleziona' ? (
      <Proprieta
        el={el}
        doc={doc}
        vertice={vertice}
        verificata={doc.scalaVerificata}
        modificabile={modificabile}
        cambia={cambiaElemento}
        forma={{ lato, setLato, liberi, setLiberi, cambia: cambiaStanza, apri: apriNelMuro, raddrizza: (x) => applica(raddrizzaNelDisegno(doc, x)) }}
        suMuro={(o) => suMuro(o, doc, v.k)}
        suStruttura={(a) => suStruttura(a, docVisibile, v.k)}
        aTerra={aTerra}
        struttura={{
          trasforma: trasformaStruttura,
          applica: (d, id) => {
            if (!applica(d)) return false
            if (id) {
              setSelezione(id)
              setVertice(null)
            }
            return true
          },
          mettiSostegno: (t) => usaVoce(t),
          mettiIn: mettiSostegnoIn,
          lavoro: lavoro.data ?? null,
          traverso: () => el.tipo === 'struttura' && setStrumento({ tipo: 'traverso', struttura: el.id, primo: null }),
          apriTipi: () => apriPannello({ tipo: 'tipi', famiglia: 'struttura' }),
          cambiaTipo: () => el.tipo === 'struttura' && apriPannello({ tipo: 'tipi', famiglia: 'struttura', attuale: el.voce }),
          vistaLato: veduta === 'lato' ? null : apriDiLato,
        }}
        modificaVoce={(id) => apriPannello({ tipo: 'voce', id })}
        cambiaTipo={(a) => {
          const f = famigliaDi(doc, a.voce)
          if (f) apriPannello({ tipo: 'tipi', famiglia: f, attuale: a.voce })
        }}
        duplica={(copia) => aggiungi(copia.tipo === 'apparecchio' ? { ...copia, numero: prossimoNumero(doc, copia.voce) } : copia)}
        elimina={() => elimina(el.id)}
        chiudi={() => {
          setSelezione(null)
          setVertice(null)
        }}
        setVertice={setVertice}
      />
    ) : null

  const apriOggetti = () => {
    setCatalogo(true)
    colonna.mostra('oggetti')
  }
  /** L'elenco che si vede, se l'ha aperto un pulsante della barra in basso (cambiando il tipo di un elemento scelto no) */
  const inVista = statoColonna.aperto ? statoColonna.attivo : null
  const elenco =
    inVista === 'oggetti'
      ? ('oggetti' as const)
      : inVista !== 'allestimento' || !pannello || !pagina || livello !== 'allestimento'
        ? null
        : pagina.tipo === 'strutture' || pagina.tipo === 'nuova'
          ? ('strutture' as const)
          : pagina.tipo === 'tipi' && !pagina.attuale
            ? pagina.famiglia === 'struttura'
              ? ('strutture' as const)
              : pagina.famiglia
            : null

  /** Le icone fisse della colonna dei pannelli */
  const vociColonna: VoceColonna[] = [
    { id: 'elemento', nome: 'Elemento', icona: SlidersHorizontal, spenta: proprieta ? undefined : 'Tocca un elemento per vederne le misure qui' },
    { id: 'allestimento', nome: 'Allestimento', icona: Layers, apri: () => apriPannello({ tipo: 'legenda' }) },
    { id: 'planimetria', nome: 'Planimetria', icona: Settings2, apri: () => setMenu('menu') },
  ]

  return (
    <Laterale.Provider value={{ slot, colonna, dentro: false }}>
    <div className="fixed inset-0 flex flex-col bg-sfondo">
      {/* Barra in alto */}
      <header className="pt-safe z-20 border-b border-bordo bg-superficie/95 backdrop-blur-lg">
        <div className="flex items-center gap-1 px-1.5 py-1.5">
          <button type="button" onClick={torna} aria-label="Indietro" className="flex size-11 shrink-0 items-center justify-center rounded-full text-primario active:bg-superficie-2 lg:mr-2 lg:w-auto lg:gap-1 lg:pr-4 lg:pl-2">
            <ChevronLeft className="size-7" />
            <span className="hidden text-[16px] font-semibold lg:inline">Indietro</span>
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[16px] leading-tight font-semibold">{nome}</p>
            {modificabile ? <IconaStato stato={stato} /> : <p className="text-nota text-testo-tenue">Sola lettura</p>}
          </div>
          {modificabile && (
            <>
              <button type="button" onClick={indietroDiUno} disabled={!storia.puoAnnullare && !bozza.length} aria-label="Annulla" title="Annulla l’ultima modifica (Ctrl+Z)" className="flex size-11 items-center justify-center rounded-full text-primario active:bg-superficie-2 disabled:text-testo-tenue disabled:opacity-60 lg:w-auto lg:gap-2 lg:px-4">
                <Undo2 className="size-5" />
                <span className="hidden text-[16px] font-semibold lg:inline">Annulla</span>
              </button>
              <button type="button" onClick={storia.ripeti} disabled={!storia.puoRipetere} aria-label="Ripeti" title="Rifai la modifica annullata (Ctrl+Y)" className="flex size-11 items-center justify-center rounded-full text-primario active:bg-superficie-2 disabled:text-testo-tenue disabled:opacity-60 lg:w-auto lg:gap-2 lg:px-4">
                <Redo2 className="size-5" />
                <span className="hidden text-[16px] font-semibold lg:inline">Ripeti</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              setMenu('esporta')
              colonna.mostra('planimetria')
            }}
            className="hidden h-11 items-center gap-2 rounded-full px-4 text-[16px] font-semibold text-primario lg:flex"
          >
            <Download className="size-5" /> Esporta
          </button>
          <Segmenti
            etichetta="Vista"
            className="ml-1 shrink-0 max-lg:[&>button]:px-2.5"
            opzioni={[
              { valore: 'pianta', etichetta: 'Pianta' },
              { valore: 'lato', etichetta: 'Lato' },
              { valore: '3d', etichetta: '3D' },
            ]}
            valore={veduta}
            cambia={(x) => (x === 'lato' ? apriDiLato() : apri3d(x === '3d'))}
          />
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
          <span className="min-w-0 flex-1">Un altro dispositivo ha salvato questa planimetria. Le tue modifiche sono al sicuro su questo dispositivo.</span>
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

      {/* Zona del disegno: la pianta (o il 3D) e sopra la colonna dei pannelli */}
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
                attivo={insieme?.anche ? undefined : livello}
                tenue={livello === 'ambiente' && !insieme?.anche ? 'allestimento' : null}
                allestimento={mostraAllestimento || livello === 'allestimento' || !!insieme?.anche}
                carattere={(dim?.l ?? 0) >= 1024 ? 1.2 : 1}
                senzaMisure={misureVive ? el?.id : null}
              />
            </g>
          )}

          {/* Struttura dove si appende l'apparecchio trascinato */}
          {aggancio?.su && <Illuminata s={doc.elementi.find((e) => e.id === aggancio.su)} S={S} />}

          {/* Selezione e maniglie (in pixel dello schermo) */}
          {el && <Selezione el={el} S={S} k={v.k} vertice={vertice} lato={lato} modificabile={modificabile && !fermo} />}

          {/* Più elementi scelti insieme, e il riquadro che li prende */}
          {insieme && <Insieme scelti={scelti} S={S} k={v.k} riquadro={riquadroScelta} />}

          {/* Dove può andare una torre (o un traverso): angoli, punte e giunzioni tra i pezzi */}
          {modificabile && (strumento.tipo === 'traverso' || (strumento.tipo === 'sostegno' && voceAttiva?.simbolo === 'torre')) && (
            <Posti strutture={docVisibile.elementi.filter((e): e is Struttura => e.tipo === 'struttura' && (strumento.tipo !== 'traverso' || e.id === strumento.struttura))} voci={doc.voci} S={S} torre={strumento.tipo === 'sostegno'} primo={strumento.tipo === 'traverso' ? strumento.primo?.punto : undefined} />
          )}
          {/* Struttura scelta: le giunzioni tra i pezzi */}
          {el?.tipo === 'struttura' && strumento.tipo === 'seleziona' && <Giunzioni s={el} voci={doc.voci} S={S} k={v.k} />}

          {/* Struttura da mettere: segue il dito (o sta al centro dello schermo) */}
          {vista && strumento.tipo === 'modello' && modificabile && (
            <g transform={`translate(${v.x} ${v.y}) scale(${v.k})`} opacity={0.6} pointerEvents="none">
              <Disegno doc={{ ...doc, elementi: [posaStruttura(doc, strumento.struttura, cursore?.p ?? centroSchermo())] }} pxPerM={v.k} misure={misure} />
            </g>
          )}

          {/* Quello che nasce lasciando qui: stanza, transenne, auto… */}
          {vista && nascente && (
            <g transform={`translate(${v.x} ${v.y}) scale(${v.k})`} opacity={0.65} pointerEvents="none">
              <Disegno doc={{ ...doc, sfondo: null, elementi: [nascente] }} pxPerM={v.k} misure={false} />
            </g>
          )}

          {/* Disegno in corso */}
          {anteprimaDisegno && anteprimaDisegno.length > 0 && (
            <AnteprimaDisegno punti={anteprimaDisegno} S={S} strumento={strumento} colore={voceAttiva?.colore} rettangolo={!!partenza} />
          )}
          {calibra && (
            <g pointerEvents="none">
              <line {...linea(S(calibra.a), S(calibra.b))} stroke="#d97706" strokeWidth={3} />
              <circle cx={S(calibra.a).x} cy={S(calibra.a).y} r={6} fill="#d97706" />
              <circle cx={S(calibra.b).x} cy={S(calibra.b).y} r={6} fill="#d97706" />
            </g>
          )}
          {cursore && strumentoDisegno && !(nascente && eOggetto(nascente) && !partenza) && (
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

        {misureVive && el && (ePoligonale(el) || eOggetto(el)) && (
          <MisureVive key={el.id} el={el} S={S} k={v.k} vista={{ l: (dim?.l ?? 0) - coperto.destra, h: (dim?.h ?? 0) - coperto.basso }} verificata={doc.scalaVerificata} cambiaForma={(r) => ePoligonale(el) && cambiaStanza(el, r)} cambia={cambiaElemento} />
        )}

        {/* Avvisi sopra il foglio, al centro della parte che si vede */}
        <div className="pointer-events-none absolute top-2 left-0 flex flex-col items-center gap-1.5 px-3" style={{ right: coperto.destra }} hidden={!inPianta}>
          {/* Livello: ambiente o allestimento */}
          <div className="pointer-events-auto rounded-full bg-superficie shadow-[0_8px_24px_-8px_var(--c-ombra)] ring-1 ring-bordo">
            <Segmenti
              etichetta="Livello"
              opzioni={[
                { valore: 'ambiente', etichetta: 'Ambiente' },
                { valore: 'allestimento', etichetta: 'Allestimento' },
              ]}
              valore={livello}
              cambia={setLivello}
            />
          </div>
          {!doc.scalaVerificata && (doc.sfondo || doc.elementi.length > 0) && (
            <button
              type="button"
              disabled={!modificabile}
              onClick={() => scegliStrumento({ tipo: 'scala' })}
              className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1.5 text-[13px] font-semibold text-amber-900 shadow"
            >
              <TriangleAlert className="size-4" /> Scala non verificata: misure indicative{modificabile ? ' · Imposta' : ''}
            </button>
          )}
          {urto ? (
            <span className="rounded-full bg-guasto px-3.5 py-1.5 text-[14px] font-semibold text-white shadow-lg" role="status">
              {urto}
            </span>
          ) : aggancio ? (
            <span className="rounded-full bg-[#facc15] px-3.5 py-1.5 text-[14px] font-semibold text-[#151922] shadow-lg" role="status">
              {aggancio.testo}
            </span>
          ) : (
            <span className="rounded-full bg-black/70 px-3 py-1 text-mini font-medium text-white" title="Ogni quadretto piccolo del foglio">
              Un quadretto = {metri(passo)}
            </span>
          )}
        </div>


        {/* Ingrandire senza rotella: pulsanti grandi, in basso a sinistra */}
        {inPianta && (
          <div className="absolute bottom-3 left-3 hidden items-center gap-1 rounded-full bg-superficie p-1 text-testo shadow-[0_8px_24px_-8px_var(--c-ombra)] ring-1 ring-bordo lg:flex">
            {[
              { f: 1 / 1.35, nome: 'Rimpicciolisci', icona: <Minus className="size-5" /> },
              { f: 1.35, nome: 'Ingrandisci', icona: <Plus className="size-5" /> },
            ].map((b) => (
              <button key={b.nome} type="button" aria-label={b.nome} title={b.nome} onClick={() => zoom(b.f, { x: libero().l / 2, y: libero().h / 2 })} className="flex size-11 items-center justify-center rounded-full">
                {b.icona}
              </button>
            ))}
            <button type="button" onClick={() => adatta()} className="flex h-11 items-center gap-2 rounded-full px-4 text-[16px] font-semibold">
              <Maximize className="size-5" /> Vedi tutto
            </button>
          </div>
        )}

        {veduta === 'lato' && (
          <VistaLato
            doc={doc}
            s={el?.tipo === 'struttura' && el.lati.length ? el : null}
            strutture={diLato}
            scegli={(id) => {
              setSelezione(id)
              setVertice(null)
            }}
            modificabile={modificabile}
            vertice={vertice}
            lato={lato}
            setVertice={setVertice}
            setLato={setLato}
            anteprima={anteprima}
            rimetti={rimetti}
            concludi={concludiTrascinamento}
            urto={urto}
            coperto={coperto}
          />
        )}

        {veduta === '3d' && (
          <Suspense
            fallback={
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#151922] text-white">
                <LoaderCircle className="size-8 animate-spin" />
              </div>
            }
          >
            <Vista3d
              doc={docVisibile}
              nome={nome}
              chiudi={() => setVeduta('pianta')}
              modificabile={modificabile}
              selezione={selezione}
              seleziona={(id) => {
                setSelezione(id)
                setVertice(null)
              }}
              libero={coperto}
              strumento={
                strumento.tipo === 'traverso'
                  ? { tipo: 'traverso', struttura: strumento.struttura, primo: strumento.primo?.punto ?? null }
                  : strumento.tipo === 'sostegno' && voceAttiva
                    ? { tipo: 'sostegno', sigla: voceAttiva.sigla, sola: voceAttiva.simbolo === 'torre' }
                    : null
              }
              fine={() => setStrumento({ tipo: 'seleziona' })}
              tocca={(s, p, k) => {
                if (strumento.tipo !== 'traverso') sostegnoSu(s, p, k)
                else if (s) puntoTraverso(p, k)
                else toast.error(conMouse('Tocca l’americana: il traverso parte e arriva sulla struttura'))
              }}
              sposta={(id, dx, dy) => {
                const el = doc.elementi.find((e) => e.id === id)
                if (!el || el.tipo === 'apparecchio' || (el.tipo === 'struttura' && el.bloccata)) return
                applica(conSpostamento(doc, el, dx, dy, v.k).doc)
              }}
              posa={(id, x, y, su) => {
                const el = doc.elementi.find((e) => e.id === id)
                const s = su ? doc.elementi.find((e) => e.id === su) : null
                if (el?.tipo !== 'apparecchio') return
                applica(sostituisci(doc, id, posaApparecchio(doc, el, { x, y }, s?.tipo === 'struttura' ? s : null)))
              }}
            />
          </Suspense>
        )}

        <ColonnaPannelli colonna={colonna} voci={vociColonna} setSlot={setSlot} />
      </div>

      {/* Pannelli in basso */}
      {modificabile && strumento.tipo !== 'seleziona' && inPianta && (
        <BarraDisegno
          key={strumento.tipo === 'struttura' || strumento.tipo === 'sostegno' || strumento.tipo === 'apparecchio' ? `${strumento.tipo}-${strumento.voce}` : strumento.tipo}
          ruotaModello={() => strumento.tipo === 'modello' && setStrumentoGrezzo({ tipo: 'modello', struttura: ruotaStruttura(strumento.struttura, 90, strumento.struttura.modello?.centro ?? { x: 0, y: 0 }) })}
          modelloAlCentro={() => strumento.tipo === 'modello' && posaModello(strumento.struttura, centroSchermo())}
          strumento={strumento}
          doc={doc}
          bozza={bozza}
          calibra={calibra}
          nuovoTesto={nuovoTestoIn}
          annullaPunto={togliPunto}
          concludi={concludi}
          aggiungiTratto={(dx, dy) => {
            const da = bozza[bozza.length - 1] ?? aggancia(doc, aMondo({ x: (dim?.l ?? 0) / 2, y: (dim?.h ?? 0) / 2 }), { k: v.k, griglia: true }).p
            setBozza([...(bozza.length ? bozza : [da]), { x: da.x + dx, y: da.y + dy }])
          }}
          creaStanza={(l, h) => {
            const c = aggancia(doc, aMondo({ x: (dim?.l ?? 0) / 2, y: (dim?.h ?? 0) / 2 }), { k: v.k, griglia: true }).p
            if (strumento.tipo === 'stanza') aggiungi(nuovaParete(puntiForma(strumento.forma, c.x - l / 2, c.y - h / 2, l, h), true))
          }}
          applicaCalibrazione={applicaCalibrazione}
          annullaCalibrazione={() => setCalibra(null)}
          creaTesto={(testo) => {
            if (nuovoTestoIn && testo.trim()) aggiungi(nuovoTesto(nuovoTestoIn, testo.trim(), Math.max(0.2, Math.round((16 / v.k) * 10) / 10)))
            setNuovoTestoIn(null)
          }}
          cambiaGenere={(g) => setStrumentoGrezzo({ tipo: 'zona', genere: g })}
          cambiaForma={(f) => setStrumentoGrezzo({ tipo: 'stanza', forma: f })}
          cambiaApertura={(t) => setStrumentoGrezzo({ tipo: 'oggetto', oggetto: t })}
          apriOggetti={apriOggetti}
          ruotaOggetto={gira}
          lascia={() => setStrumento({ tipo: 'seleziona' })}
          voce={voceAttiva}
          messi={
            voceAttiva
              ? doc.elementi.filter((e) => e.tipo === 'apparecchio' && e.voce === voceAttiva.id).length
              : strumento.tipo === 'oggetto' && strumento.modello
                ? doc.elementi.reduce((n, e) => n + (eOggetto(e) && e.modello === strumento.modello ? pezziArredo(e)[0] * pezziArredo(e)[1] : 0), 0)
                : 0
          }
          struttura={opzStruttura}
          setStruttura={setOpzStruttura}
          cambiaTipo={() => voceAttiva && apriPannello({ tipo: 'tipi', famiglia: voceAttiva.famiglia })}
        />
      )}
      {insieme && modificabile && inPianta && (
        <BarraInsieme
          quanti={scelti.length}
          testo={riassunto(scelti, doc)}
          altro={docVisibile.elementi.some((e) => e.livello !== livello) ? (livello === 'ambiente' ? 'Anche l’allestimento' : 'Anche l’ambiente') : null}
          anche={insieme.anche}
          cambiaAnche={() => {
            // togliendo l'altro livello, i suoi elementi escono dal gruppo
            const miei = new Set(doc.elementi.filter((e) => e.livello === livello).map((e) => e.id))
            setInsieme({ ids: insieme.anche ? new Set([...insieme.ids].filter((id) => miei.has(id))) : insieme.ids, anche: !insieme.anche })
          }}
          tutti={scegliTutto}
          nessuno={() => setInsieme({ ...insieme, ids: new Set() })}
          elimina={eliminaInsieme}
        />
      )}
      {proprieta && el && (
        <PannelloLaterale
          chiave="elemento"
          etichetta="Elemento scelto"
          discreto
          cambio={el.id}
          chiudi={() => {
            setSelezione(null)
            setVertice(null)
          }}
        >
          <Fragment key={el.id}>{proprieta}</Fragment>
        </PannelloLaterale>
      )}
      {modificabile && catalogo && <CatalogoOggetti scegli={setStrumento} chiudi={() => setCatalogo(false)} />}
      {modificabile && (
        <BarraStrumenti
          strumento={strumento}
          cambia={(s) => {
            // l'elenco aperto da un altro pulsante si chiude
            if (elenco) setPannello(null)
            scegliStrumento(s)
          }}
          livello={livello}
          conScala={!!doc.sfondo && !doc.scalaVerificata}
          elenco={elenco}
          apriOggetti={() => {
            // gli oggetti stanno nell'ambiente: ci si passa anche dall'allestimento
            if (livello !== 'ambiente') setLivello('ambiente')
            // lo strumento di prima si lascia, così sotto al catalogo non resta la sua barra
            else if (strumento.tipo !== 'oggetto' || APERTURE.has(strumento.oggetto)) scegliStrumento({ tipo: 'seleziona' })
            apriOggetti()
          }}
          chiudiElenco={() => (elenco === 'oggetti' ? setCatalogo(false) : setPannello(null))}
          famigliaAttiva={voceAttiva?.famiglia ?? null}
          apriTipi={(f) => {
            if (voceAttiva?.famiglia !== f) scegliStrumento({ tipo: 'seleziona' })
            apriPannello({ tipo: 'tipi', famiglia: f })
          }}
          apriPannello={(t) => {
            scegliStrumento({ tipo: 'seleziona' })
            apriPannello({ tipo: t })
          }}
          insieme={!!insieme}
          scegliInsieme={() => {
            if (elenco) setPannello(null)
            scegliInsieme()
          }}
        />
      )}
      {!modificabile && <div className="pb-safe bg-superficie" />}

      {menu && (
        <MenuEditor
          key={menu}
          inizio={menu}
          chiudi={() => setMenu(null)}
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
            storia.cambiaImmagine(nuovoDoc)
            setSfondoPath(percorso)
            if (nuovoDoc.sfondo) {
              adatta(nuovoDoc)
              setStrumento({ tipo: 'scala' })
            }
          }}
          imposta={() => scegliStrumento({ tipo: 'scala' })}
          allinea={() => scegliStrumento({ tipo: 'sfondo' })}
          mostraAllestimento={mostraAllestimento}
          setMostraAllestimento={setMostraAllestimento}
        />
      )}

      {pannello && (
        <PannelloAllestimento
          iniziale={pannello}
          inVista={setPagina}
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
                if (app.voce !== v.id) {
                  const r = pronta(app, d.voci) ? conAmericana(app, d.voci, v) : { struttura: { ...app, voce: v.id }, mappa: undefined }
                  if (!applica(trasforma(d, app, r.struttura, r.mappa))) return
                }
                toast.success(`${app.nome}: ora è ${v.sigla} · ${v.nome}`)
              }
            } else usaVoce(v, d)
          }}
          seleziona={(id) => {
            const x = doc.elementi.find((e) => e.id === id)
            setStrumento({ tipo: 'seleziona' })
            setLivelloGrezzo(x?.livello ?? livello)
            setMostraAllestimento(true)
            setSelezione(id)
            setVertice(null)
            // la si porta al centro del foglio (senza cambiare lo zoom)
            if (x?.tipo === 'struttura' && dim && !tuttoInVista.current) {
              const c = centroStruttura(x)
              const lib = libero()
              setVista((w) => (w ? { ...w, x: lib.l / 2 - c.x * w.k, y: lib.h * 0.45 - c.y * w.k } : w))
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

    </div>
    </Laterale.Provider>
  )
}

/** Forma appena chiusa: il lato che torna al primo punto, se è quasi dritto, si raddrizza */
const chiusaDritta = <T extends Poligonale>(e: T): T => raddrizza(e, e.punti.length - 1)

function linea(a: Punto, b: Punto) {
  return { x1: a.x, y1: a.y, x2: b.x, y2: b.y }
}

const BLU = '#2563eb'
const QUATTRO_FRECCE = 'M -9 0 H 9 M 0 -9 V 9 M -6 -3 L -9 0 L -6 3 M 6 -3 L 9 0 L 6 3 M -3 -6 L 0 -9 L 3 -6 M -3 6 L 0 9 L 3 6'

/** Lato della stanza più vicino a p */
function latoVicino(e: Poligonale, p: Punto): number {
  const d = Array.from({ length: quantiLati(e) }, (_, i) => proiezioneSegmento(p, latoDi(e, i).a, latoDi(e, i).b).d)
  return d.indexOf(Math.min(...d))
}

/** Gli elementi scelti insieme, con la maniglia per spostarli tutti, e il riquadro che si sta trascinando */
function Insieme({ scelti, S, k, riquadro: q }: { scelti: Elemento[]; S: (p: Punto) => Punto; k: number; riquadro: { a: Punto; b: Punto } | null }) {
  const r = q ? null : riquadroGruppo(scelti)
  const c = r && S({ x: (r.minX + r.maxX) / 2, y: (r.minY + r.maxY) / 2 })
  return (
    <g pointerEvents="none">
      <g className="[&_polygon]:fill-[#2563eb]/15 [&_rect]:fill-[#2563eb]/15">
        {scelti.map((e) => (
          <Selezione key={e.id} el={e} S={S} k={k} vertice={null} lato={null} modificabile={false} />
        ))}
      </g>
      {c && (
        <g transform={`translate(${c.x} ${c.y})`} fill="none" stroke={BLU} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <circle r={18} fill="#ffffff" strokeWidth={2.5} />
          <path d={QUATTRO_FRECCE} />
        </g>
      )}
      {q && <rect x={Math.min(S(q.a).x, S(q.b).x)} y={Math.min(S(q.a).y, S(q.b).y)} width={Math.abs(S(q.b).x - S(q.a).x)} height={Math.abs(S(q.b).y - S(q.a).y)} fill={BLU} fillOpacity={0.08} stroke={BLU} strokeWidth={1.5} strokeDasharray="6 4" />}
    </g>
  )
}

/** La struttura che «si illumina»: lasciando lì l'apparecchio si appende a lei */
function Illuminata({ s, S }: { s: Elemento | undefined; S: (p: Punto) => Punto }) {
  if (s?.tipo !== 'struttura') return null
  return (
    <g pointerEvents="none" strokeLinecap="round" strokeLinejoin="round" fill="none">
      {latiStruttura(s).map((l, i) => {
        const pts = l
          .punti()
          .map(S)
          .map((p) => `${p.x},${p.y}`)
          .join(' ')
        return (
          <g key={i}>
            <polyline points={pts} stroke="#facc15" strokeOpacity={0.5} strokeWidth={16} />
            <polyline points={pts} stroke="#eab308" strokeWidth={3} />
          </g>
        )
      })}
    </g>
  )
}

/** I posti dove può andare una torre: pallini pieni tra due pezzi, quadrati sugli angoli e sulle punte liberi */
function Posti({ strutture, voci, S, torre, primo }: { strutture: Struttura[]; voci: Voce[]; S: (p: Punto) => Punto; torre: boolean; /** traverso già partito da qui: solo i punti di fronte */ primo?: Punto }) {
  return (
    <g pointerEvents="none">
      {strutture.flatMap((s) => {
        const pezzi = montabile(s, voci) && !s.bloccata ? pronta(s, voci) : null
        return !pezzi
          ? []
          : (primo ? arriviTraverso(pezzi, primo) : postiTorre(pezzi, voci)).map((x, i) => {
              if (torre && x.occupato) return null
              const p = S(x.p)
              return x.nodo ? (
                <rect key={`${s.id}${i}`} x={p.x - 7} y={p.y - 7} width={14} height={14} rx={3} fill="#facc15" stroke="#151922" strokeWidth={1.5} />
              ) : (
                <circle key={`${s.id}${i}`} cx={p.x} cy={p.y} r={7} fill="#facc15" stroke="#151922" strokeWidth={1.5} />
              )
            })
      })}
    </g>
  )
}

/** Trattini dove finisce un pezzo e comincia l'altro, se c'è posto per vederli */
function Giunzioni({ s, voci, S, k }: { s: Struttura; voci: Voce[]; S: (p: Punto) => Punto; k: number }) {
  const pezzi = k < 12 ? null : pronta(s, voci)
  if (!pezzi) return null
  return (
    <g pointerEvents="none">
      {postiTorre(pezzi, voci).map((x, i) => {
        if (x.nodo) return null
        const p = S(x.p)
        const g = (latiStruttura(pezzi)[x.lato].direzione(x.t) * Math.PI) / 180
        const n = { x: -Math.sin(g) * 8, y: Math.cos(g) * 8 }
        return <line key={i} x1={p.x - n.x} y1={p.y - n.y} x2={p.x + n.x} y2={p.y + n.y} stroke={BLU} strokeWidth={2.5} strokeLinecap="round" />
      })}
    </g>
  )
}

function Selezione({ el, S, k, vertice, lato, modificabile }: { el: Elemento; S: (p: Punto) => Punto; k: number; vertice: number | null; lato: number | null; modificabile: boolean }) {
  const cerchi = modificabile ? maniglie(el, k) : []
  let contorno: ReactNode = null
  if (ePoligonale(el)) {
    const pts = el.punti.map((p) => S(p)).map((p) => `${p.x},${p.y}`).join(' ')
    contorno = el.tipo === 'zona' || el.chiusa ? <polygon points={pts} fill="none" stroke={BLU} strokeWidth={2} /> : <polyline points={pts} fill="none" stroke={BLU} strokeWidth={2} />
  } else if (el.tipo === 'quota') {
    contorno = <line {...linea(S(el.a), S(el.b))} stroke={BLU} strokeWidth={2} />
  } else if (el.tipo === 'struttura') {
    const lati = latiStruttura(el).map((l) => l.punti())
    const r = riquadro(lati.flat())
    const rot = cerchi.find((m) => m.tipo === 'rotazione')
    contorno = (
      <>
        {lati.map((l, i) => (
          <polyline key={i} points={l.map((p) => `${S(p).x},${S(p).y}`).join(' ')} fill="none" stroke={BLU} strokeWidth={2} strokeDasharray={el.nascosta ? '6 4' : undefined} />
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
      {ePoligonale(el) && lato !== null && lato < quantiLati(el) && <line {...linea(S(latoDi(el, lato).a), S(latoDi(el, lato).b))} stroke={BLU} strokeWidth={6} strokeLinecap="round" />}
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
        // muro da spingere: una levetta con le due frecce nel verso in cui va
        if (m.tipo === 'lato') {
          return (
            <g key={i} transform={`translate(${s.x} ${s.y}) rotate(${m.angolo})`} stroke={BLU} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
              <rect x={-17} y={-7} width={34} height={14} rx={7} fill={m.i === lato ? BLU : '#ffffff'} />
              <path d="M -4 -13 L 0 -17 L 4 -13 M -4 13 L 0 17 L 4 13" fill="none" />
            </g>
          )
        }
        // tutta la stanza: le quattro frecce
        if (m.tipo === 'centro') {
          return (
            <g key={i} transform={`translate(${s.x} ${s.y})`} fill="none" stroke={BLU} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <circle r={16} fill="#ffffff" strokeWidth={2.5} />
              <path d={QUATTRO_FRECCE} />
            </g>
          )
        }
        if (m.tipo === 'bordo') return <rect key={i} x={s.x - 7.5} y={s.y - 7.5} width={15} height={15} rx={4} fill="#ffffff" stroke={BLU} strokeWidth={2.5} transform={`rotate(${(el as Oggetto).rotazione} ${s.x} ${s.y})`} />
        if (m.tipo === 'rotazione') {
          return (
            <g key={i} transform={`translate(${s.x} ${s.y})`} fill="none" stroke={BLU} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <circle r={12} fill="#ffffff" strokeWidth={2.5} />
              <path d="M 5.5 -1.5 A 5.7 5.7 0 1 0 4 4 M 6 -6 V -1.5 H 1.5" />
            </g>
          )
        }
        const attivo = m.tipo === 'vertice' && m.i === vertice
        return <circle key={i} cx={s.x} cy={s.y} r={8} fill={attivo ? BLU : '#ffffff'} stroke={BLU} strokeWidth={2.5} />
      })}
    </g>
  )
}

function AnteprimaDisegno({ punti, S, strumento, colore, rettangolo }: { punti: Punto[]; /** trascinando, la zona è un rettangolo */ rettangolo: boolean; S: (p: Punto) => Punto; strumento: Strumento; colore?: string }) {
  const s = punti.map(S)
  if ((strumento.tipo === 'stanza' || (strumento.tipo === 'zona' && rettangolo)) && s.length === 2) {
    const [a, b] = s
    return <rect x={Math.min(a.x, b.x)} y={Math.min(a.y, b.y)} width={Math.abs(b.x - a.x)} height={Math.abs(b.y - a.y)} fill="#2563eb" fillOpacity={0.08} stroke={BLU} strokeWidth={1.5} strokeDasharray="6 4" pointerEvents="none" />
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
