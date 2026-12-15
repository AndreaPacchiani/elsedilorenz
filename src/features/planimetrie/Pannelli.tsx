import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BrickWall,
  Check,
  Copy,
  Crosshair,
  DoorOpen,
  Download,
  Expand,
  Eye,
  EyeOff,
  Fence,
  FlipHorizontal2,
  ImagePlus,
  Layers,
  Lightbulb,
  MonitorPlay,
  Move,
  MousePointer2,
  Package,
  Pencil,
  RectangleHorizontal,
  Replace,
  RotateCw,
  Ruler,
  Scaling,
  Speaker,
  SquareDashed,
  Trash2,
  TriangleAlert,
  Type,
  X,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Chips } from '../../components/ui/Chips'
import { PannelloLaterale } from './Laterale'
import { useDentroLaterale } from './contestoLaterale'
import { Pulsante } from '../../components/ui/Pulsante'
import { conMouse } from '../../lib/mouse'
import { useOnline } from '../../lib/online'
import { messaggioErrore } from '../inventario/azioni'
import type { LavoroCompleto } from '../lavori/dati'
import { FORME, adattaTorre, appendibile, avvisiTorre, eForma, moduli, testoTorre, torreSola, testoMisureModello, type MappaLati, type PuntoStruttura } from './allestimento'
import { useDuplicaPlanimetria, useEliminaPlanimetria, type Planimetria } from './dati'
import { Esportazione } from './Esportazione'
import {
  APERTURE,
  OGGETTI,
  ORIGINI,
  SIMBOLI,
  SOSTEGNI,
  ZONE,
  area,
  distanza,
  duplicaElemento,
  eOggetto,
  formatta,
  ePoligonale,
  leggiNumero,
  lunghezzaPoligonale,
  metri,
  metriQuadri,
  nomeElemento,
  sfondoIniziale,
  trovaVoce,
  type Apparecchio,
  type Documento,
  type Elemento,
  type Famiglia,
  type GenereZona,
  type Livello,
  type Oggetto,
  type Punto,
  type Struttura,
  type TipoOggetto,
  type Voce,
} from './modello'
import { Azione, CampoNumero, CampoTesto } from './Campi'
import { SceltaImmagine } from './SceltaImmagine'
import { PezziTorre } from './PezziTorre'
import { ProprietaStruttura, type AzioniStruttura } from './ProprietaStruttura'
import { IconaVoce } from './Simboli'

export type Strumento =
  | { tipo: 'seleziona' }
  | { tipo: 'parete' }
  | { tipo: 'stanza' }
  | { tipo: 'zona'; genere: GenereZona }
  | { tipo: 'oggetto'; oggetto: TipoOggetto }
  | { tipo: 'quota' }
  | { tipo: 'testo' }
  | { tipo: 'scala' }
  | { tipo: 'sfondo' }
  | { tipo: 'struttura'; voce: string }
  | { tipo: 'sostegno'; voce: string }
  | { tipo: 'apparecchio'; voce: string }
  /** struttura da «Nuova struttura» (centrata in 0,0): si tocca dove metterla */
  | { tipo: 'modello'; struttura: Struttura }
  /** traverso sulla struttura: primo punto toccato, poi il secondo */
  | { tipo: 'traverso'; struttura: string; primo: (PuntoStruttura & { punto: Punto }) | null }

// ---------------------------------------------------------------------
// Barra degli strumenti
// ---------------------------------------------------------------------

function CatalogoOggetti({ scegli, chiudi }: { scegli: (t: TipoOggetto) => void; chiudi: () => void }) {
  return (
    <PannelloLaterale chiave="oggetti" etichetta="Oggetti" icona={DoorOpen} chiudi={chiudi} modale>
      {(esci) => (
        <div className="px-4 pt-3">
          <p className="mb-3 text-[14px] text-testo-tenue">{conMouse('Scegli cosa mettere, poi tocca la pianta dove va.')}</p>
          <ul className="grid grid-cols-2 gap-2 @md:grid-cols-3 @2xl:grid-cols-4">
            {(Object.keys(OGGETTI) as TipoOggetto[]).map((t) => (
              <li key={t}>
                <button
                  type="button"
                  onClick={() => {
                    scegli(t)
                    esci()
                  }}
                  className="flex h-full min-h-20 w-full flex-col items-start rounded-2xl bg-superficie-2 p-3 text-left active:bg-testo/15"
                >
                  <span className="font-semibold">{OGGETTI[t].nome}</span>
                  <span className="mt-0.5 text-nota leading-snug text-testo-tenue">
                    {formatta(OGGETTI[t].larghezza)} × {formatta(OGGETTI[t].profondita)} m{OGGETTI[t].aiuto ? ` · ${OGGETTI[t].aiuto}` : ''}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </PannelloLaterale>
  )
}

type PropsBarra = {
  strumento: Strumento
  cambia: (s: Strumento) => void
  livello: Livello
  /** famiglia del tipo che si sta mettendo (per evidenziare il pulsante) */
  famigliaAttiva: Famiglia | null
  apriTipi: (f: Famiglia) => void
  apriPannello: (v: 'strutture') => void
}

export function BarraStrumenti({ strumento, cambia, livello, famigliaAttiva, apriTipi, apriPannello }: PropsBarra) {
  const [catalogo, setCatalogo] = useState(false)
  type VoceBarra = { chiave: string; nome: string; icona: ReactNode; attivo: boolean; azione: () => void }
  const sel: VoceBarra = { chiave: 'seleziona', nome: 'Seleziona', icona: <MousePointer2 className="size-5" />, attivo: strumento.tipo === 'seleziona', azione: () => cambia({ tipo: 'seleziona' }) }
  const strum = (s: Strumento, nome: string, icona: ReactNode, apri?: () => void): VoceBarra => ({ chiave: s.tipo, nome, icona, attivo: strumento.tipo === s.tipo, azione: apri ?? (() => cambia(s)) })
  const fam = (f: Famiglia, nome: string, icona: ReactNode): VoceBarra => ({ chiave: f, nome, icona, attivo: famigliaAttiva === f && strumento.tipo === 'apparecchio', azione: () => apriTipi(f) })
  const voci: VoceBarra[] =
    livello === 'ambiente'
      ? [
          sel,
          strum({ tipo: 'parete' }, 'Muri', <BrickWall className="size-5" />),
          strum({ tipo: 'stanza' }, 'Stanza', <RectangleHorizontal className="size-5" />),
          strum({ tipo: 'oggetto', oggetto: 'porta' }, 'Oggetti', <DoorOpen className="size-5" />, () => setCatalogo(true)),
          strum({ tipo: 'zona', genere: 'area' }, 'Zona', <SquareDashed className="size-5" />),
          strum({ tipo: 'quota' }, 'Quota', <Ruler className="size-5" />),
          strum({ tipo: 'testo' }, 'Testo', <Type className="size-5" />),
          strum({ tipo: 'scala' }, 'Scala', <Scaling className="size-5" />),
        ]
      : [
          sel,
          {
            chiave: 'strutture',
            nome: 'Strutture',
            icona: <Fence className="size-5" />,
            attivo: strumento.tipo === 'struttura' || strumento.tipo === 'sostegno' || strumento.tipo === 'modello',
            azione: () => apriPannello('strutture'),
          },
          fam('luci', 'Luci', <Lightbulb className="size-5" />),
          fam('audio', 'Audio', <Speaker className="size-5" />),
          fam('video', 'Video', <MonitorPlay className="size-5" />),
          fam('altro', 'Altro', <Package className="size-5" />),
        ]
  return (
    <nav className="pb-safe z-20 border-t border-bordo bg-superficie/95 backdrop-blur-lg" aria-label="Strumenti di disegno">
      <div className="flex overflow-x-auto px-1 py-1 [scrollbar-width:none]">
        {voci.map((v) => {
          const attivo = v.attivo
          return (
            <button
              key={v.chiave}
              type="button"
              aria-pressed={attivo}
              // lo strumento attivo resta visibile anche se la barra scorre
              ref={(b) => {
                if (attivo) b?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
              }}
              onClick={() => {
                // un altro strumento: il catalogo aperto prima non serve più
                setCatalogo(false)
                v.azione()
              }}
              className={`flex min-w-[3.15rem] flex-1 flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-mini font-semibold lg:text-[15px] ${attivo ? 'bg-primario-pieno text-su-primario' : 'text-testo/80 active:bg-superficie-2'}`}
            >
              {v.icona}
              {v.nome}
            </button>
          )
        })}
      </div>
      {catalogo && <CatalogoOggetti scegli={(t) => cambia({ tipo: 'oggetto', oggetto: t })} chiudi={() => setCatalogo(false)} />}
    </nav>
  )
}

// ---------------------------------------------------------------------
// Barra dello strumento di disegno attivo
// ---------------------------------------------------------------------

type PropsDisegno = {
  strumento: Strumento
  doc: Documento
  bozza: Punto[]
  calibra: { a: Punto; b: Punto } | null
  nuovoTesto: Punto | null
  annullaPunto: () => void
  concludi: (chiudi: boolean) => void
  aggiungiTratto: (dx: number, dy: number) => void
  creaStanza: (larghezza: number, lunghezza: number) => void
  applicaCalibrazione: (reale: number, soloImmagine: boolean) => void
  annullaCalibrazione: () => void
  creaTesto: (testo: string) => void
  cambiaGenere: (g: GenereZona) => void
  cambiaOggetto: (t: TipoOggetto) => void
  fine: () => void
  /** tipo che si sta mettendo (americane e apparecchi) */
  voce: Voce | null
  /** quanti apparecchi di questo tipo sono già sulla pianta */
  messi: number
  struttura: OpzioniStruttura
  setStruttura: (o: OpzioniStruttura) => void
  cambiaTipo: () => void
  /** struttura da mettere: ruotata di 90° */
  ruotaModello: () => void
  /** struttura da mettere: al centro dello schermo */
  modelloAlCentro: () => void
}

/** Struttura che si sta disegnando: quota e sostegno da mettere su ogni angolo (id del tipo) */
export type OpzioniStruttura = { quota: number; sostegno: string | null }

const TESTI: Record<Strumento['tipo'], string> = {
  seleziona: '',
  parete: 'Tocca i punti del muro, oppure scrivi la lunghezza e scegli la direzione. Due dita per spostare il foglio.',
  stanza: 'Tocca un angolo e poi quello opposto, oppure scrivi le misure.',
  zona: 'Tocca i punti del contorno; tocca il primo punto per chiudere.',
  oggetto: '',
  quota: 'Tocca l’inizio e la fine della misura da mostrare.',
  testo: 'Tocca dove scrivere.',
  scala: 'Tocca l’inizio e la fine di qualcosa di cui conosci la misura: un muro, una porta, la barra della scala sulla mappa.',
  sfondo: 'Trascina l’immagine per allinearla al disegno. Due dita per spostare il foglio.',
  struttura: 'Tocca gli angoli della struttura (tocca il primo per chiuderla ad anello), oppure scrivi la lunghezza e scegli la direzione.',
  sostegno: 'tocca la struttura dove va; vicino a un angolo si aggancia lì. Si numerano da soli.',
  apparecchio: '',
  traverso: 'Tocca dove parte il traverso, su un lato della struttura (vicino a un angolo si aggancia lì).',
  modello: 'Tocca la pianta dove va il centro della struttura (si aggancia alla griglia). Poi la puoi trascinare.',
}

/** le stesse istruzioni, con le parole del mouse al computer */
const AIUTI = Object.fromEntries(Object.entries(TESTI).map(([k, t]) => [k, conMouse(t)])) as typeof TESTI

const AIUTO_TORRE = conMouse('tocca un’americana per reggerla, oppure un punto libero per una torre in piedi da sola. Si numerano da sole.')

export function BarraDisegno(p: PropsDisegno) {
  const { strumento: s } = p
  const [lunghezza, setLunghezza] = useState('')
  const [stanza, setStanza] = useState({ l: '', h: '' })
  const [reale, setReale] = useState('')
  const [testo, setTesto] = useState('')
  const [catalogo, setCatalogo] = useState(false)
  const [soloImmagine, setSoloImmagine] = useState(() => p.doc.scalaVerificata && !!p.doc.sfondo)

  const tratto = (dx: number, dy: number) => {
    const l = leggiNumero(lunghezza)
    if (!l || l <= 0) {
      toast.error('Scrivi prima la lunghezza in metri')
      return
    }
    p.aggiungiTratto(dx * l, dy * l)
  }

  let corpo: ReactNode = <p className="text-[13px] text-testo-tenue">{AIUTI[s.tipo]}</p>

  if (s.tipo === 'traverso') {
    const st = p.doc.elementi.find((e) => e.id === s.struttura)
    corpo = (
      <>
        <p className="text-[14px] font-semibold">Traverso su {st?.tipo === 'struttura' ? st.nome : 'la struttura'}</p>
        <p className="text-[13px] text-testo-tenue">
          {s.primo ? `Ora ${conMouse('tocca')} dove arriva, su un altro lato: vicino alla squadra si raddrizza da solo. Dove tocca un lato nasce un cubo a T.` : AIUTI.traverso}
        </p>
        {s.primo && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Azione icona={<X className="size-4" />} onClick={p.annullaPunto}>
              Ricomincia
            </Azione>
          </div>
        )}
      </>
    )
  } else if (s.tipo === 'modello') {
    const m = s.struttura.modello
    const voce = p.doc.voci.find((v) => v.id === s.struttura.voce) ?? null
    corpo = (
      <>
        <div className="mb-1 flex items-center gap-2">
          {voce && <IconaVoce voce={voce} dim={26} />}
          <p className="min-w-0 flex-1 truncate text-[14px] font-semibold">
            {m && eForma(m.forma) ? `${FORME[m.forma].nome} ${testoMisureModello(m.forma, m.misure.larghezza ?? 0, m.misure.profondita ?? 0)}` : 'Struttura'} · ↑ {fmtQ(s.struttura.quota)} m
          </p>
        </div>
        <p className="text-[13px] text-testo-tenue">{AIUTI.modello}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Azione icona={<RotateCw className="size-4" />} onClick={p.ruotaModello}>
            Ruota 90°
          </Azione>
          <Azione icona={<Crosshair className="size-4" />} onClick={p.modelloAlCentro}>
            Al centro dello schermo
          </Azione>
        </div>
      </>
    )
  } else if (s.tipo === 'parete' || s.tipo === 'struttura') {
    const am = s.tipo === 'struttura'
    const tipiSostegno = p.doc.voci.filter((v) => SOSTEGNI.has(v.simbolo))
    corpo = (
      <>
        {am && p.voce && (
          <div className="mb-2 flex items-center gap-2">
            <IconaVoce voce={p.voce} dim={26} />
            <p className="min-w-0 flex-1 truncate text-[13px] font-semibold">
              {p.voce.sigla} · {p.voce.nome}
            </p>
            <Azione icona={<Fence className="size-4" />} onClick={p.cambiaTipo}>
              Cambia
            </Azione>
          </div>
        )}
        <p className="text-[13px] text-testo-tenue">{am ? AIUTI.struttura : AIUTI.parete}</p>
        {am && (
          <div className="mt-2 flex items-end gap-2">
            <div className="w-32 shrink-0">
              <CampoNumero etichetta="Altezza da terra" unita="m" valore={p.struttura.quota} min={0} max={60} cambia={(n) => p.setStruttura({ ...p.struttura, quota: n })} />
            </div>
            {tipiSostegno.length > 0 && (
              <div className="min-w-0 flex-1">
                <p className="mb-1 ml-1 text-nota font-medium text-testo-tenue">Su ogni angolo</p>
                <Chips
                  etichetta="Sostegno su ogni angolo"
                  opzioni={[{ valore: '', etichetta: 'Niente' }, ...tipiSostegno.map((v) => ({ valore: v.id, etichetta: `${v.sigla} ${v.nome}` }))]}
                  valore={p.struttura.sostegno ?? ''}
                  cambia={(id) => p.setStruttura({ ...p.struttura, sostegno: id || null })}
                />
              </div>
            )}
          </div>
        )}
        <div className="mt-2 flex items-center gap-1.5">
          <span className="flex h-11 w-36 shrink-0 items-center rounded-xl bg-superficie-2 pr-2">
            <input
              inputMode="decimal"
              value={lunghezza}
              onChange={(e) => setLunghezza(e.target.value)}
              placeholder="Lunghezza"
              aria-label="Lunghezza del tratto in metri"
              className="h-full w-full min-w-0 bg-transparent px-3 text-[16px] tabular-nums outline-none"
            />
            <span className="text-sm text-testo-tenue">m</span>
          </span>
          {[
            { d: [1, 0], i: <ArrowRight className="size-5" />, n: 'Verso destra' },
            { d: [0, 1], i: <ArrowDown className="size-5" />, n: 'Verso il basso' },
            { d: [-1, 0], i: <ArrowLeft className="size-5" />, n: 'Verso sinistra' },
            { d: [0, -1], i: <ArrowUp className="size-5" />, n: 'Verso l’alto' },
          ].map((f) => (
            <button key={f.n} type="button" aria-label={f.n} onClick={() => tratto(f.d[0], f.d[1])} className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-testo/[0.08] text-primario active:bg-testo/15">
              {f.i}
            </button>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Azione icona={<X className="size-4" />} onClick={p.annullaPunto} disabled={!p.bozza.length}>
            Togli punto
          </Azione>
          <Azione icona={<RectangleHorizontal className="size-4" />} onClick={() => p.concludi(true)} disabled={p.bozza.length < 3}>
            {am ? 'Chiudi ad anello' : 'Chiudi perimetro'}
          </Azione>
          <Azione icona={am ? <Fence className="size-4" /> : <BrickWall className="size-4" />} onClick={() => p.concludi(false)} disabled={p.bozza.length < 2}>
            {am ? 'Fine struttura' : 'Fine muro'}
          </Azione>
        </div>
      </>
    )
  } else if (s.tipo === 'zona') {
    corpo = (
      <>
        <Chips etichetta="Tipo di zona" opzioni={(Object.keys(ZONE) as GenereZona[]).map((g) => ({ valore: g, etichetta: ZONE[g].nome }))} valore={s.genere} cambia={p.cambiaGenere} />
        <p className="mt-2 text-[13px] text-testo-tenue">{AIUTI.zona}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Azione icona={<X className="size-4" />} onClick={p.annullaPunto} disabled={!p.bozza.length}>
            Togli punto
          </Azione>
          <Azione icona={<SquareDashed className="size-4" />} onClick={() => p.concludi(true)} disabled={p.bozza.length < 3}>
            Chiudi zona
          </Azione>
        </div>
      </>
    )
  } else if (s.tipo === 'stanza') {
    const l = leggiNumero(stanza.l)
    const h = leggiNumero(stanza.h)
    corpo = (
      <>
        <p className="text-[13px] text-testo-tenue">{AIUTI.stanza}</p>
        <form
          className="mt-2 flex items-center gap-1.5"
          onSubmit={(e) => {
            e.preventDefault()
            if (l && h && l > 0 && h > 0 && l <= 2000 && h <= 2000) {
              p.creaStanza(l, h)
              setStanza({ l: '', h: '' })
            } else toast.error('Scrivi larghezza e lunghezza in metri')
          }}
        >
          <input inputMode="decimal" value={stanza.l} onChange={(e) => setStanza({ ...stanza, l: e.target.value })} placeholder="Largo (m)" aria-label="Larghezza in metri" className="h-11 w-28 min-w-0 rounded-xl bg-superficie-2 px-3 text-[16px] outline-none" />
          <span className="text-testo-tenue">×</span>
          <input inputMode="decimal" value={stanza.h} onChange={(e) => setStanza({ ...stanza, h: e.target.value })} placeholder="Lungo (m)" aria-label="Lunghezza in metri" className="h-11 w-28 min-w-0 rounded-xl bg-superficie-2 px-3 text-[16px] outline-none" />
          <Pulsante type="submit" className="min-h-11 px-4">
            Crea
          </Pulsante>
        </form>
      </>
    )
  } else if (s.tipo === 'oggetto') {
    corpo = (
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 text-[13px] text-testo-tenue">
          {conMouse('Tocca dove mettere')}: <b className="text-testo">{OGGETTI[s.oggetto].nome}</b>
          {APERTURE.has(s.oggetto) ? '. Vicino a un muro si aggancia da sola.' : '.'}
        </p>
        <Azione icona={<DoorOpen className="size-4" />} onClick={() => setCatalogo(true)}>
          Cambia
        </Azione>
        {catalogo && <CatalogoOggetti scegli={p.cambiaOggetto} chiudi={() => setCatalogo(false)} />}
      </div>
    )
  } else if (s.tipo === 'sostegno' && p.voce) {
    corpo = (
      <div className="flex items-center gap-2">
        <IconaVoce voce={p.voce} dim={30} />
        <p className="min-w-0 flex-1 text-[13px] text-testo-tenue">
          <b className="text-testo">
            {p.voce.sigla} {p.voce.nome}
          </b>
          : {p.voce.simbolo === 'torre' ? AIUTO_TORRE : AIUTI.sostegno}
        </p>
        <Azione icona={<Fence className="size-4" />} onClick={p.cambiaTipo}>
          Cambia
        </Azione>
      </div>
    )
  } else if (s.tipo === 'apparecchio' && p.voce) {
    corpo = (
      <div className="flex items-center gap-2">
        <IconaVoce voce={p.voce} dim={30} />
        <p className="min-w-0 flex-1 text-[13px] text-testo-tenue">
          {conMouse('Tocca dove mettere')}: <b className="text-testo">{p.voce.sigla} {p.voce.nome}</b>
          {SIMBOLI[p.voce.simbolo].superficie ? '.' : '. Vicino a una struttura si appende.'}
          {p.messi > 0 ? ` Sulla pianta: ${p.messi}.` : ''}
        </p>
        <Azione icona={<Package className="size-4" />} onClick={p.cambiaTipo}>
          Cambia
        </Azione>
      </div>
    )
  } else if (s.tipo === 'testo' && p.nuovoTesto) {
    corpo = (
      <form
        className="flex items-center gap-1.5"
        onSubmit={(e) => {
          e.preventDefault()
          p.creaTesto(testo)
          setTesto('')
        }}
      >
        <input autoFocus value={testo} maxLength={80} onChange={(e) => setTesto(e.target.value)} placeholder="Scritta (es. Regia, Bar, Carico)" className="h-11 min-w-0 flex-1 rounded-xl bg-superficie-2 px-3 text-[16px] outline-none" />
        <Pulsante type="submit" className="min-h-11 px-4" disabled={!testo.trim()}>
          Aggiungi
        </Pulsante>
      </form>
    )
  } else if (s.tipo === 'scala' && p.calibra) {
    const misurata = distanza(p.calibra.a, p.calibra.b)
    corpo = (
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const n = leggiNumero(reale)
          if (!n || n <= 0) {
            toast.error('Scrivi la misura reale in metri')
            return
          }
          p.applicaCalibrazione(n, soloImmagine)
          setReale('')
        }}
      >
        <p className="text-[13px] text-testo-tenue">
          Sul disegno ora misura {metri(misurata, false)}. <b className="text-testo">Quanto misura davvero?</b>
        </p>
        {p.doc.sfondo && p.doc.elementi.length > 0 && (
          <div className="mt-2">
            <Chips
              etichetta="Cosa mettere in scala"
              opzioni={[
                { valore: 'immagine', etichetta: 'Solo l’immagine' },
                { valore: 'tutto', etichetta: 'Immagine e disegno' },
              ]}
              valore={soloImmagine ? 'immagine' : 'tutto'}
              cambia={(v) => setSoloImmagine(v === 'immagine')}
            />
          </div>
        )}
        <div className="mt-2 flex items-center gap-1.5">
          <span className="flex h-11 min-w-0 flex-1 items-center rounded-xl bg-superficie-2 pr-3">
            <input autoFocus inputMode="decimal" value={reale} onChange={(e) => setReale(e.target.value)} placeholder="Misura reale" aria-label="Misura reale in metri" className="h-full w-full min-w-0 bg-transparent px-3 text-[16px] tabular-nums outline-none" />
            <span className="text-sm text-testo-tenue">m</span>
          </span>
          <Pulsante type="submit" className="min-h-11 px-4">
            Applica
          </Pulsante>
          <Azione icona={<X className="size-4" />} onClick={p.annullaCalibrazione}>
            Rifai
          </Azione>
        </div>
      </form>
    )
  }

  return (
    <div className="z-20 border-t border-bordo bg-superficie px-3 pt-2 pb-2">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">{corpo}</div>
        <button type="button" onClick={p.fine} className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-primario-pieno px-4 text-[15px] font-semibold text-su-primario active:bg-primario-forte">
          <Check className="size-4" strokeWidth={3} /> Fine
        </button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------
// Proprietà dell'elemento selezionato
// ---------------------------------------------------------------------

type PropsProprieta = {
  el: Elemento
  doc: Documento
  vertice: number | null
  verificata: boolean
  modificabile: boolean
  cambia: (e: Elemento) => void
  suMuro: (o: Oggetto) => Oggetto
  duplica: (e: Elemento) => void
  elimina: () => void
  chiudi: () => void
  setVertice: (i: number | null) => void
  suStruttura: (a: Apparecchio) => Apparecchio
  /** l'apparecchio appeso portato a terra (o sul palco) sotto di sé; null se non è appeso */
  aTerra: (a: Apparecchio) => { app: Apparecchio; testo: string } | null
  modificaVoce: (id: string) => void
  /** apparecchio selezionato da passare a un altro tipo */
  cambiaTipo: (a: Apparecchio) => void
  /** azioni per le strutture (con i loro apparecchi appesi) */
  struttura: Pick<AzioniStruttura, 'applica' | 'mettiSostegno' | 'apriTipi' | 'cambiaTipo' | 'lavoro' | 'traverso'> & { trasforma: (prima: Struttura, dopo: Struttura, mappa?: MappaLati) => void }
}

const fmtQ = (n: number) => new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2 }).format(n)

function riassunto(el: Elemento, v: boolean, voce: Voce | null): string {
  if (el.tipo === 'apparecchio') {
    if (voce?.simbolo === 'torre') return `Torre da sola alta ${fmtQ(el.alto)} m · ${testoTorre(torreSola(el, voce), voce) || 'pezzi da scegliere'}`
    const art = voce?.articolo ? voce.articolo.nome : 'articolo da scegliere'
    return `Altezza da terra ${fmtQ(el.quota)} m · ${art}`
  }
  if (el.tipo === 'parete') {
    const l = lunghezzaPoligonale(el.punti, el.chiusa)
    return el.chiusa ? `Perimetro ${metri(l, v)} · ${metriQuadri(area(el.punti), v)}` : `Lunghezza ${metri(l, v)}`
  }
  if (el.tipo === 'zona') return `Superficie ${metriQuadri(area(el.punti), v)}`
  if (el.tipo === 'quota') return metri(distanza(el.a, el.b), v)
  if (eOggetto(el)) return `${metri(el.larghezza, v)} × ${metri(el.profondita, v)}`
  return ''
}

export function Proprieta(props: PropsProprieta) {
  const { el, doc, vertice, verificata, modificabile, elimina, chiudi, setVertice, modificaVoce } = props
  if (el.tipo === 'struttura') {
    const z = props.struttura
    return (
      <ProprietaStruttura
        s={el}
        doc={doc}
        vertice={vertice}
        verificata={verificata}
        modificabile={modificabile}
        azioni={{ ...z, trasforma: (dopo, mappa) => z.trasforma(el, dopo, mappa), elimina, chiudi, setVertice, modificaVoce }}
      />
    )
  }
  return <ProprietaElemento {...props} />
}

function ProprietaElemento({ el, doc, vertice, verificata, modificabile, cambia, suMuro, duplica, elimina, chiudi, setVertice, suStruttura, aTerra, modificaVoce, cambiaTipo }: PropsProprieta) {
  const dentro = useDentroLaterale()
  const v = verificata
  const campi: ReactNode[] = []
  const voce = el.tipo === 'apparecchio' ? trovaVoce(doc, el.voce) : null
  // torre in piedi da sola: si monta a pezzi come quelle delle strutture
  const torre = el.tipo === 'apparecchio' && voce?.simbolo === 'torre' ? torreSola(el, voce) : null
  const avvisi = torre && voce ? avvisiTorre(torre, voce, null, false) : []

  if (modificabile) {
    if (el.tipo === 'testo') {
      campi.push(<CampoTesto key="t" etichetta="Testo" valore={el.etichetta} cambia={(t) => t && cambia({ ...el, etichetta: t })} />)
      campi.push(<CampoNumero key="h" etichetta="Altezza" unita="m" valore={el.altezza} min={0.05} max={100} cambia={(n) => cambia({ ...el, altezza: n })} />)
      campi.push(<CampoNumero key="r" etichetta="Rotazione" unita="°" cifre={0} valore={el.rotazione} min={-360} max={360} cambia={(n) => cambia({ ...el, rotazione: n })} />)
    } else {
      campi.push(
        <CampoTesto
          key="e"
          etichetta={el.tipo === 'quota' ? 'Testo al posto della misura' : 'Nome o nota sul disegno'}
          segnaposto={el.tipo === 'quota' ? metri(distanza(el.a, el.b), v) : el.tipo === 'apparecchio' ? 'Es. canale 12' : nomeElemento(el)}
          valore={el.etichetta}
          cambia={(t) => cambia({ ...el, etichetta: t })}
        />,
      )
    }
    if (el.tipo === 'parete') {
      campi.push(<CampoNumero key="s" etichetta="Spessore muro" unita="cm" cifre={0} valore={el.spessore * 100} min={1} max={200} cambia={(n) => cambia({ ...el, spessore: n / 100 })} />)
      campi.push(<CampoNumero key="h" etichetta="Altezza muro (3D)" unita="m" valore={el.altezza} min={0.1} max={100} cambia={(n) => cambia({ ...el, altezza: n })} />)
    }
    if (eOggetto(el)) {
      campi.push(<CampoNumero key="l" etichetta={APERTURE.has(el.tipo) ? 'Larghezza vano' : 'Larghezza'} unita="m" valore={el.larghezza} min={0.05} max={500} cambia={(n) => cambia({ ...el, larghezza: n })} />)
      campi.push(<CampoNumero key="p" etichetta={APERTURE.has(el.tipo) ? 'Spessore muro' : 'Profondità'} unita="m" valore={el.profondita} min={0.02} max={500} cambia={(n) => cambia({ ...el, profondita: n })} />)
      campi.push(<CampoNumero key="h" etichetta={APERTURE.has(el.tipo) ? 'Altezza vano' : 'Altezza (3D)'} unita="m" valore={el.altezza} min={0.05} max={100} cambia={(n) => cambia({ ...el, altezza: n })} />)
      campi.push(<CampoNumero key="r" etichetta="Rotazione" unita="°" cifre={1} valore={el.rotazione} min={-360} max={360} cambia={(n) => cambia({ ...el, rotazione: n })} />)
    }

    if (el.tipo === 'apparecchio') {
      campi.push(<CampoNumero key="n" etichetta="Numero" unita="" cifre={0} valore={el.numero} min={1} max={9999} cambia={(n) => cambia({ ...el, numero: Math.round(n) })} />)
      campi.push(<CampoNumero key="q" etichetta="Altezza da terra" unita="m" valore={el.quota} min={0} max={60} cambia={(n) => cambia({ ...el, quota: n })} />)
      if (voce?.simbolo === 'ledwall') {
        const m = moduli(el, voce)
        campi.push(<CampoNumero key="ml" etichetta="Moduli in larghezza" unita="" cifre={0} valore={m.l} min={1} max={200} cambia={(n) => cambia({ ...el, larghezza: Math.round(n) * voce.larghezza })} />)
        campi.push(<CampoNumero key="ma" etichetta="Moduli in altezza" unita="" cifre={0} valore={m.a} min={1} max={200} cambia={(n) => cambia({ ...el, alto: Math.round(n) * voce.alto })} />)
      } else if (voce && SIMBOLI[voce.simbolo].superficie) {
        campi.push(<CampoNumero key="l" etichetta="Larghezza" unita="m" valore={el.larghezza} min={0.1} max={100} cambia={(n) => cambia({ ...el, larghezza: n })} />)
        campi.push(<CampoNumero key="a" etichetta="Altezza" unita="m" valore={el.alto} min={0.1} max={100} cambia={(n) => cambia({ ...el, alto: n })} />)
      } else if (voce?.simbolo !== 'torre') {
        campi.push(<CampoNumero key="k" etichetta={voce?.simbolo === 'line-array' ? 'Casse nel cluster' : 'Quantità'} unita="pz" cifre={0} valore={el.quantita} min={1} max={999} cambia={(n) => cambia({ ...el, quantita: Math.round(n) })} />)
      }
      campi.push(<CampoNumero key="r" etichetta="Rotazione" unita="°" cifre={1} valore={el.rotazione} min={-360} max={360} cambia={(n) => cambia({ ...el, rotazione: n })} />)
    }
    if (ePoligonale(el) && vertice !== null && vertice < el.punti.length) {
      const n = el.punti.length
      const chiusa = el.tipo === 'zona' || el.chiusa
      // lato che parte dal punto scelto (o che ci arriva, se è l'ultimo di un muro aperto)
      const [i, j] = vertice + 1 < n || chiusa ? [vertice, (vertice + 1) % n] : [vertice - 1, vertice]
      if (i >= 0) {
        const a = el.punti[i]
        const b = el.punti[j]
        const l = distanza(a, b)
        campi.push(
          <CampoNumero
            key={`lato-${i}`}
            etichetta={`Lato ${i + 1}–${j + 1}`}
            unita="m"
            valore={l}
            min={0.01}
            max={5000}
            cambia={(nuova) => {
              if (l === 0) return
              const f = nuova / l
              const punti = el.punti.map((q, k) => (k === j ? { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f } : q))
              cambia({ ...el, punti })
            }}
          />,
        )
      }
    }
  }

  const azioni: ReactNode[] = []
  if (modificabile) {
    if (el.tipo === 'zona') {
      azioni.push(
        <div key="g" className="w-full">
          <Chips etichetta="Tipo di zona" opzioni={(Object.keys(ZONE) as GenereZona[]).map((g) => ({ valore: g, etichetta: ZONE[g].nome }))} valore={el.genere} cambia={(g) => cambia({ ...el, genere: g })} />
        </div>,
      )
    }
    if (el.tipo === 'parete' && el.punti.length >= 3) {
      azioni.push(
        <Azione key="c" icona={<RectangleHorizontal className="size-4" />} onClick={() => cambia({ ...el, chiusa: !el.chiusa })}>
          {el.chiusa ? 'Apri perimetro' : 'Chiudi perimetro'}
        </Azione>,
      )
    }
    if (el.tipo === 'apparecchio') {
      azioni.push(
        <Azione key="r" icona={<RotateCw className="size-4" />} onClick={() => cambia({ ...el, rotazione: ((el.rotazione + 90 + 180) % 360) - 180 })}>
          Ruota 90°
        </Azione>,
      )
      const giu = aTerra(el)
      if (giu) {
        azioni.push(
          <Azione key="t" icona={<ArrowDown className="size-4" />} onClick={() => cambia(giu.app)}>
            {giu.testo}
          </Azione>,
        )
      } else if (voce && (appendibile(voce) || SIMBOLI[voce.simbolo].superficie)) {
        azioni.push(
          <Azione
            key="a"
            icona={<Fence className="size-4" />}
            onClick={() => {
              const a = suStruttura(el)
              if (a === el) toast.error('Nessuna struttura vicina: avvicinalo a un’americana')
              else cambia(a)
            }}
          >
            Appendi alla struttura
          </Azione>,
        )
      }
    }
    if (voce) {
      azioni.push(
        <Azione key="tipo" icona={<Pencil className="size-4" />} onClick={() => modificaVoce(voce.id)}>
          Modifica tipo {voce.sigla}
        </Azione>,
      )
      if (el.tipo === 'apparecchio') {
        azioni.push(
          <Azione key="cambia-tipo" icona={<Replace className="size-4" />} onClick={() => cambiaTipo(el)}>
            Cambia tipo
          </Azione>,
        )
      }
    }
    if (ePoligonale(el) && vertice !== null) {
      const minimo = el.tipo === 'zona' || el.chiusa ? 3 : 2
      azioni.push(
        <Azione
          key="v"
          icona={<X className="size-4" />}
          disabled={el.punti.length <= minimo}
          onClick={() => {
            cambia({ ...el, punti: el.punti.filter((_, k) => k !== vertice) })
            setVertice(null)
          }}
        >
          Togli punto {vertice + 1}
        </Azione>,
      )
    }
    if (eOggetto(el)) {
      azioni.push(
        <Azione key="r" icona={<RotateCw className="size-4" />} onClick={() => cambia({ ...el, rotazione: ((el.rotazione + 90 + 180) % 360) - 180 })}>
          Ruota 90°
        </Azione>,
      )
      if (el.tipo === 'porta') {
        azioni.push(
          <Azione key="v" icona={<FlipHorizontal2 className="size-4" />} onClick={() => cambia({ ...el, specchio: !el.specchio })}>
            Cerniera
          </Azione>,
          <Azione key="a" icona={<RotateCw className="size-4" />} onClick={() => cambia({ ...el, rotazione: ((el.rotazione + 360) % 360) - 180 })}>
            Apre dall’altra parte
          </Azione>,
        )
      }
      if (APERTURE.has(el.tipo)) {
        azioni.push(
          <Azione
            key="m"
            icona={<BrickWall className="size-4" />}
            onClick={() => {
              const o = suMuro(el)
              if (o === el) toast.error('Nessun muro vicino: avvicinala a un muro')
              else cambia(o)
            }}
          >
            Aggancia al muro
          </Azione>,
        )
      }
    }
    azioni.push(
      <Azione key="d" icona={<Copy className="size-4" />} onClick={() => duplica(duplicaElemento(el))}>
        Duplica
      </Azione>,
      <Azione key="x" icona={<Trash2 className="size-4" />} pericolo onClick={elimina}>
        Elimina
      </Azione>,
    )
  }

  return (
    <section className={dentro ? 'px-4 pt-3 pb-3' : 'z-20 max-h-[42dvh] overflow-y-auto border-t border-bordo bg-superficie px-3 pt-2 pb-3'} aria-label="Elemento selezionato">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 truncate font-semibold">
            {voce && <IconaVoce voce={voce} dim={22} />}
            <span className="truncate">
              {nomeElemento(el, doc.voci)}
              {el.etichetta && el.tipo !== 'testo' ? ` · ${el.etichetta}` : ''}
            </span>
          </p>
          <p className="text-[13px] text-testo-tenue tabular-nums">{riassunto(el, v, voce)}</p>

          {!modificabile && el.note && <p className="mt-1 text-sm">{el.note}</p>}
        </div>
        {!dentro && (
          <button type="button" onClick={chiudi} aria-label="Chiudi" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-testo/[0.08] text-testo-tenue">
            <X className="size-4" />
          </button>
        )}
      </div>
      {avvisi.length > 0 && (
        <div className="mt-2 rounded-xl bg-fuori/12 px-3 py-2 text-[13px]">
          <p className="flex items-center gap-1.5 font-semibold text-fuori">
            <TriangleAlert className="size-4 shrink-0" /> Da verificare
          </p>
          {avvisi.map((a) => (
            <p key={a}>{a}</p>
          ))}
        </div>
      )}
      {torre && voce && el.tipo === 'apparecchio' && (
        <>
          <PezziTorre torre={voce} t={torre} titolo="Com’è fatta" modificabile={modificabile} cambia={(p) => p && cambia(adattaTorre({ ...el, pezzi: p }, voce))} />
          <p className="mt-1.5 text-nota text-testo-tenue">Altezza, pesi e controventi di una torre in piedi da sola vanno verificati con le tabelle del costruttore: qui si contano solo i pezzi.</p>
        </>
      )}
      {campi.length > 0 && <div className="mt-3 grid grid-cols-2 gap-2 @md:grid-cols-3 @2xl:grid-cols-4">{campi}</div>}
      {ePoligonale(el) && modificabile && vertice === null && <p className="mt-2 text-nota text-testo-tenue">{conMouse('Tocca un punto per scriverne il lato o toglierlo; trascina il «+» per aggiungerne uno.')}</p>}
      {azioni.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{azioni}</div>}
    </section>
  )
}

// ---------------------------------------------------------------------
// Menu (vista, scala, immagine, esportazione, planimetria)
// ---------------------------------------------------------------------

type PropsMenu = {
  /** da dove si apre («Esporta» va dritto lì) */
  inizio: 'menu' | 'esporta'
  chiudi: () => void
  p: Planimetria
  lavoro: LavoroCompleto | null
  doc: Documento
  nome: string
  rinomina: (n: string) => void
  modificabile: boolean
  sfondoPath: string | null
  sfondoUrl: string | null
  griglia: boolean
  setGriglia: (b: boolean) => void
  misure: boolean
  setMisure: (b: boolean) => void
  adatta: () => void
  cambiaDoc: (d: Documento) => void
  /** carica (o toglie, con null) l'immagine e salva il documento che la descrive */
  cambiaSfondo: (immagine: Blob | null, nuovoDoc: Documento) => Promise<void>
  imposta: () => void
  allinea: () => void
  mostraAllestimento: boolean
  setMostraAllestimento: (b: boolean) => void
}

function Riga({ icona, titolo, testo, onClick, destra, pericolo = false, disabled = false }: { icona: ReactNode; titolo: string; testo?: string; onClick?: () => void; destra?: ReactNode; pericolo?: boolean; disabled?: boolean }) {
  return (
    <li>
      <button type="button" onClick={onClick} disabled={disabled} className={`flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left active:bg-superficie-2 disabled:opacity-40 ${pericolo ? 'text-guasto' : ''}`}>
        <span className={`shrink-0 ${pericolo ? '' : 'text-primario'}`}>{icona}</span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{titolo}</span>
          {testo && <span className="block text-[13px] text-testo-tenue">{testo}</span>}
        </span>
        {destra}
      </button>
    </li>
  )
}

function Interruttore({ acceso }: { acceso: boolean }) {
  return (
    <span aria-hidden className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${acceso ? 'bg-disponibile' : 'bg-testo/20'}`}>
      <span className={`absolute top-0.5 size-6 rounded-full bg-white shadow transition-all ${acceso ? 'left-[1.375rem]' : 'left-0.5'}`} />
    </span>
  )
}

export function MenuEditor(m: PropsMenu) {
  const naviga = useNavigate()
  const online = useOnline()
  const [vista, setVista] = useState<'menu' | 'esporta' | 'sfondo' | 'nome'>(m.inizio)
  const [nome, setNome] = useState(m.nome)
  const [occupato, setOccupato] = useState(false)
  const elimina = useEliminaPlanimetria()
  const duplica = useDuplicaPlanimetria()
  const s = m.doc.sfondo

  async function nuovaImmagine(blob: Blob | null, larghezza = 0, altezza = 0) {
    setOccupato(true)
    try {
      const doc: Documento = blob ? { ...m.doc, sfondo: sfondoIniziale(m.doc, larghezza, altezza, m.p.origine) } : { ...m.doc, sfondo: null }
      await m.cambiaSfondo(blob, doc)
      toast.success(blob ? 'Immagine caricata: ora imposta la scala' : 'Immagine rimossa')
      return true
    } catch (e) {
      toast.error(messaggioErrore(e))
      return false
    } finally {
      setOccupato(false)
    }
  }

  return (
    <PannelloLaterale chiave="planimetria" etichetta="Planimetria" chiudi={m.chiudi} modale>
      {(esci) => {
        if (vista === 'esporta') {
          return <Esportazione nome={m.nome} doc={m.doc} lavoro={m.lavoro} sfondoUrl={m.sfondoUrl} misure={m.misure} indietro={() => setVista('menu')} />
        }
        if (vista === 'sfondo') {
          return (
            <div className="px-4 pt-1 pb-4">
              <h2 className="text-xl font-bold">{s ? 'Sostituisci immagine' : 'Immagine di riferimento'}</h2>
              <p className="mt-1 mb-3 text-[14px] text-testo-tenue">Foto del luogo, schermata della mappa o planimetria (immagine o PDF). Dopo si imposta la scala con una misura nota.</p>
              <SceltaImmagine
                fotocamera
                scelta={async (img) => {
                  if (await nuovaImmagine(img.blob, img.larghezza, img.altezza)) esci()
                  URL.revokeObjectURL(img.url)
                }}
              />
              {occupato && <p className="mt-3 text-sm text-testo-tenue">Caricamento…</p>}
              <Pulsante variante="fantasma" pieno className="mt-3" onClick={() => setVista('menu')}>
                Indietro
              </Pulsante>
            </div>
          )
        }
        if (vista === 'nome') {
          return (
            <form
              className="px-4 pt-1 pb-4"
              onSubmit={(e) => {
                e.preventDefault()
                const n = nome.trim()
                if (!n) return
                m.rinomina(n.slice(0, 80))
                esci()
              }}
            >
              <h2 className="mb-3 text-xl font-bold">Rinomina</h2>
              <input autoFocus value={nome} maxLength={80} onChange={(e) => setNome(e.target.value)} className="h-12 w-full rounded-xl bg-superficie-2 px-4 text-[16px] outline-none focus:ring-4 focus:ring-primario/15" />
              <Pulsante type="submit" pieno className="mt-3" disabled={!nome.trim()}>
                Salva nome
              </Pulsante>
            </form>
          )
        }
        return (
          <div className="pb-3">
            <div className="px-4 pt-3">
              <h2 className="truncate text-xl font-bold">{m.nome}</h2>
              <p className="text-[13px] text-testo-tenue">
                {ORIGINI[m.p.origine]} · {m.doc.scalaVerificata ? 'scala verificata' : 'scala non verificata'}
              </p>
            </div>
            <ul className="lista-ios mt-2 border-y border-bordo">
              <Riga icona={<Download className="size-5" />} titolo="Esporta PDF o immagine" testo="Da stampare o mandare a cliente, tecnici, location" onClick={() => setVista('esporta')} />
              <Riga
                icona={<Expand className="size-5" />}
                titolo="Vedi tutto il disegno"
                onClick={() => {
                  m.adatta()
                  esci()
                }}
              />
              <Riga icona={<Ruler className="size-5" />} titolo="Misure sui muri e sulle zone" onClick={() => m.setMisure(!m.misure)} destra={<Interruttore acceso={m.misure} />} />
              {m.doc.voci.length > 0 && (
                <>
                  <Riga icona={<Layers className="size-5" />} titolo="Mostra l’allestimento" testo="Strutture, luci, audio, video" onClick={() => m.setMostraAllestimento(!m.mostraAllestimento)} destra={<Interruttore acceso={m.mostraAllestimento} />} />
                </>
              )}
              {m.modificabile && <Riga icona={<MousePointer2 className="size-5" />} titolo="Aggancio alla griglia" testo="Spento: punti liberi, rotazione di grado in grado" onClick={() => m.setGriglia(!m.griglia)} destra={<Interruttore acceso={m.griglia} />} />}
              {m.modificabile && (
                <Riga
                  icona={<Scaling className="size-5" />}
                  titolo="Imposta la scala"
                  testo="Con una misura che conosci: un muro, una porta, la barra della mappa"
                  onClick={() => {
                    m.imposta()
                    esci()
                  }}
                />
              )}
            </ul>

            {(s || m.modificabile) && (
              <>
                <p className="mt-4 mb-1 px-4 text-[13px] font-semibold text-testo-tenue uppercase">Immagine di riferimento</p>
                <ul className="lista-ios border-y border-bordo">
                  {s && (
                    <>
                      <Riga
                        icona={s.visibile ? <Eye className="size-5" /> : <EyeOff className="size-5" />}
                        titolo="Mostra immagine"
                        onClick={() => m.cambiaDoc({ ...m.doc, sfondo: { ...s, visibile: !s.visibile } })}
                        destra={<Interruttore acceso={s.visibile} />}
                      />
                      <li className="px-4 py-2">
                        <p className="mb-1.5 text-[13px] text-testo-tenue">Trasparenza</p>
                        <Chips
                          etichetta="Opacità dell'immagine"
                          opzioni={[0.25, 0.5, 0.75, 1].map((o) => ({ valore: String(o), etichetta: `${o * 100}%` }))}
                          valore={String([0.25, 0.5, 0.75, 1].reduce((a, b) => (Math.abs(b - s.opacita) < Math.abs(a - s.opacita) ? b : a)))}
                          cambia={(o) => m.cambiaDoc({ ...m.doc, sfondo: { ...s, opacita: Number(o) } })}
                        />
                      </li>
                      {m.modificabile && (
                        <Riga
                          icona={<Move className="size-5" />}
                          titolo="Allinea l’immagine al disegno"
                          onClick={() => {
                            m.allinea()
                            esci()
                          }}
                        />
                      )}
                    </>
                  )}
                  {m.modificabile && (
                    <Riga icona={<ImagePlus className="size-5" />} titolo={s ? 'Sostituisci immagine' : 'Aggiungi immagine'} disabled={!online} testo={online ? undefined : 'Serve la rete'} onClick={() => setVista('sfondo')} />
                  )}
                  {m.modificabile && s && (
                    <Riga
                      icona={<Trash2 className="size-5" />}
                      titolo="Rimuovi immagine"
                      pericolo
                      disabled={!online || occupato}
                      onClick={async () => {
                        if (!window.confirm('Rimuovere l’immagine di riferimento? Il disegno resta.')) return
                        if (await nuovaImmagine(null)) esci()
                      }}
                    />
                  )}
                </ul>
              </>
            )}

            {m.modificabile && (
              <>
                <p className="mt-4 mb-1 px-4 text-[13px] font-semibold text-testo-tenue uppercase">Planimetria</p>
                <ul className="lista-ios border-y border-bordo">
                  <Riga icona={<Pencil className="size-5" />} titolo="Rinomina" onClick={() => setVista('nome')} />
                  <Riga
                    icona={<Copy className="size-5" />}
                    titolo="Duplica planimetria"
                    testo={online ? 'Una copia nello stesso lavoro, per provare un’altra disposizione' : 'Serve la rete'}
                    disabled={!online || duplica.isPending}
                    onClick={() =>
                      duplica.mutate(
                        { lavoro_id: m.p.lavoro_id, nome: m.nome, origine: m.p.origine, documento: m.doc, sfondo_path: m.sfondoPath },
                        {
                          onSuccess: (copia) => {
                            toast.success('Copia creata: ora stai modificando la copia')
                            naviga(`/lavori/${copia.lavoro_id}/planimetrie/${copia.id}`, { replace: true })
                          },
                          onError: (e) => toast.error(messaggioErrore(e)),
                        },
                      )
                    }
                  />
                  <Riga
                    icona={<Trash2 className="size-5" />}
                    titolo="Elimina planimetria"
                    pericolo
                    disabled={!online || elimina.isPending}
                    onClick={() => {
                      if (!window.confirm(`Eliminare «${m.nome}»? Non si può annullare.`)) return
                      elimina.mutate(
                        { id: m.p.id, lavoro_id: m.p.lavoro_id, sfondo_path: m.sfondoPath },
                        {
                          onSuccess: () => {
                            toast.success('Planimetria eliminata')
                            naviga(`/lavori/${m.p.lavoro_id}`, { replace: true })
                          },
                          onError: (e) => toast.error(messaggioErrore(e)),
                        },
                      )
                    }}
                  />
                </ul>
              </>
            )}
          </div>
        )
      }}
    </PannelloLaterale>
  )
}
