import {
  AppWindow,
  ArrowDown,
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpFromLine,
  BrickWall,
  Check,
  Copy,
  Crosshair,
  Armchair,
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
  Plus,
  RectangleHorizontal,
  Replace,
  RotateCw,
  Ruler,
  Scaling,
  Speaker,
  Square,
  SquareDashed,
  SquareDashedMousePointer,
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
import { FORME, adattaTorre, appendibile, avvisiTorre, dettaglioStruttura, eForma, moduli, testoAltezze, testoTorre, torreSola, testoMisureModello, type MappaLati, type PuntoStruttura } from './allestimento'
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
  type Poligonale,
  type Punto,
  type Struttura,
  type TipoOggetto,
  type Voce,
} from './modello'
import { Azione, CampoNumero, CampoTesto } from './Campi'
import { arredo, ARREDI, GRUPPI_ARREDI, ID_ARREDI, misuraArredo, pezziArredo, testoPezzi, type GruppoArredi, type IdArredo } from './arredi'
import { Simbolo } from './Disegno'
import { IconaArredo } from './SimboloArredo'
import { FORME_STANZA, lato as latoDi, nicchia, puntiForma, quantiLati, quantoStorto, rettangolo, scriviLato, spezza, togliLato, type Cambiata, type FormaStanza } from './stanze'
import { SceltaImmagine } from './SceltaImmagine'
import { PezziTorre } from './PezziTorre'
import { ProprietaStruttura, type AzioniStruttura } from './ProprietaStruttura'
import { IconaVoce } from './Simboli'

export type Strumento =
  | { tipo: 'seleziona' }
  | { tipo: 'parete' }
  | { tipo: 'stanza'; forma: FormaStanza }
  | { tipo: 'zona'; genere: GenereZona }
  /** modello = oggetto da evento (auto, transenne…); rotazione in gradi, la sceglie «Ruota 90°» */
  | { tipo: 'oggetto'; oggetto: TipoOggetto; modello?: IdArredo; rotazione?: number }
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

type StrumentoOggetto = Extract<Strumento, { tipo: 'oggetto' }>
const LUOGO: TipoOggetto[] = ['palco', 'ostacolo', 'colonna', 'pilastro', 'scala']
const NEL_MURO = (Object.keys(OGGETTI) as TipoOggetto[]).filter((t) => APERTURE.has(t))

/** Un oggetto del luogo visto dall'alto, in piccolo */
function IconaOggetto({ tipo }: { tipo: TipoOggetto }) {
  const o = OGGETTI[tipo]
  const k = Math.min(80 / o.larghezza, 56 / o.profondita, 60)
  return (
    <svg width={88} height={64} viewBox="-44 -32 88 64" aria-hidden="true">
      <g transform={`scale(${k})`}>
        <Simbolo o={{ id: '', livello: 'ambiente', etichetta: '', note: '', tipo, x: 0, y: 0, rotazione: 0, specchio: false, larghezza: o.larghezza, profondita: o.profondita, altezza: o.altezza }} u={1 / k} />
      </g>
    </svg>
  )
}

function Casella({ icona, nome, testo, scegli }: { icona: ReactNode; nome: string; testo: string; scegli: () => void }) {
  return (
    <li>
      <button type="button" onClick={scegli} className="flex h-full w-full flex-col items-stretch rounded-2xl bg-superficie-2 p-1.5 text-left active:bg-testo/15">
        {/* i simboli sono disegnati per la carta: stanno sempre sul bianco */}
        <span className="flex h-[4.5rem] items-center justify-center overflow-hidden rounded-xl bg-white">{icona}</span>
        <span className="px-1.5 pt-1.5 text-[15px] leading-tight font-semibold">{nome}</span>
        <span className="px-1.5 pt-0.5 pb-1 text-nota leading-snug text-testo-tenue">{testo}</span>
      </button>
    </li>
  )
}

/** Gli oggetti da mettere sulla pianta (le porte no: si scelgono nella barra in basso) */
export function CatalogoOggetti({ scegli, chiudi }: { scegli: (s: StrumentoOggetto) => void; chiudi: () => void }) {
  return (
    <PannelloLaterale chiave="oggetti" etichetta="Oggetti" icona={Armchair} chiudi={chiudi} modale>
      {(esci) => {
        const prendi = (s: StrumentoOggetto) => {
          scegli(s)
          esci()
        }
        return (
          <div className="px-4 pt-3 pb-4">
            <p className="mb-3 text-[14px] text-testo-tenue">
              {conMouse('Scegli cosa mettere, poi tocca la pianta dove va. Le misure sono quelle vere.')}
            </p>
            {/* il catalogo è lungo: si salta al gruppo */}
            <nav className="mb-4 flex flex-wrap gap-1.5" aria-label="Vai al gruppo">
              {[...Object.entries(GRUPPI_ARREDI), ['luogo', 'Palco, ostacoli e scale']].map(([g, nome]) => (
                <button key={g} type="button" onClick={() => document.getElementById(`oggetti-${g}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })} className="min-h-10 rounded-full bg-testo/[0.08] px-3.5 text-[14px] font-semibold text-primario active:bg-testo/[0.14]">
                  {nome}
                </button>
              ))}
            </nav>
            {(Object.keys(GRUPPI_ARREDI) as GruppoArredi[]).map((g) => (
              <section key={g} id={`oggetti-${g}`} className="mb-5 scroll-mt-3">
                <h3 className="mb-2 text-[16px] font-bold">{GRUPPI_ARREDI[g]}</h3>
                <ul className="grid grid-cols-2 gap-2 @md:grid-cols-3 @2xl:grid-cols-4">
                  {ID_ARREDI.filter((id) => ARREDI[id].gruppo === g).map((id) => (
                    <Casella
                      key={id}
                      icona={<IconaArredo id={id} />}
                      nome={ARREDI[id].nome}
                      testo={`${formatta(ARREDI[id].larghezza)} × ${formatta(ARREDI[id].profondita)} m${ARREDI[id].uso === 'riga' || ARREDI[id].uso === 'blocco' ? ' l’uno' : ''}`}
                      scegli={() => prendi({ tipo: 'oggetto', oggetto: 'ostacolo', modello: id, rotazione: ARREDI[id].gira })}
                    />
                  ))}
                </ul>
              </section>
            ))}
            <section id="oggetti-luogo" className="scroll-mt-3">
              <h3 className="mb-2 text-[16px] font-bold">Palco, ostacoli e scale</h3>
              <ul className="grid grid-cols-2 gap-2 @md:grid-cols-3 @2xl:grid-cols-4">
                {LUOGO.map((t) => (
                  <Casella
                    key={t}
                    icona={<IconaOggetto tipo={t} />}
                    nome={OGGETTI[t].nome}
                    testo={`${formatta(OGGETTI[t].larghezza)} × ${formatta(OGGETTI[t].profondita)} m${OGGETTI[t].aiuto ? ` · ${OGGETTI[t].aiuto}` : ''}`}
                    scegli={() => prendi({ tipo: 'oggetto', oggetto: t })}
                  />
                ))}
              </ul>
            </section>
          </div>
        )
      }}
    </PannelloLaterale>
  )
}

/** La forma della stanza, in piccolo */
function IconaForma({ forma }: { forma: FormaStanza }) {
  return (
    <svg width={22} height={18} viewBox="0 0 22 18" aria-hidden="true" className="shrink-0">
      <polygon points={puntiForma(forma, forma === 'tonda' ? 3 : 2, 2, forma === 'tonda' ? 16 : 18, 14).map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinejoin="round" />
    </svg>
  )
}

type PropsBarra = {
  strumento: Strumento
  cambia: (s: Strumento) => void
  livello: Livello
  /** c'è un'immagine ancora da mettere in scala */
  conScala: boolean
  /** elenco aperto da un pulsante della barra: finché si vede è acceso quello, non lo strumento */
  elenco: 'oggetti' | 'strutture' | Famiglia | null
  apriOggetti: () => void
  chiudiElenco: () => void
  /** famiglia del tipo che si sta mettendo (per evidenziare il pulsante) */
  famigliaAttiva: Famiglia | null
  apriTipi: (f: Famiglia) => void
  apriPannello: (v: 'strutture') => void
  /** si stanno scegliendo più elementi insieme */
  insieme: boolean
  scegliInsieme: () => void
}

/**
 * Un solo pulsante acceso alla volta: quello dell'elenco che si vede o dello
 * strumento in uso. Toccandolo di nuovo si smette (o si chiude l'elenco).
 */
export function BarraStrumenti({ strumento, cambia, insieme, scegliInsieme, livello, conScala, elenco, apriOggetti, chiudiElenco, famigliaAttiva, apriTipi, apriPannello }: PropsBarra) {
  type VoceBarra = { chiave: string; nome: string; icona: ReactNode; attivo: boolean; azione: () => void }
  const sel: VoceBarra = { chiave: 'seleziona', nome: 'Seleziona', icona: <MousePointer2 className="size-5" />, attivo: strumento.tipo === 'seleziona' && !insieme && !elenco, azione: () => cambia({ tipo: 'seleziona' }) }
  const piu: VoceBarra = { chiave: 'insieme', nome: 'Scegli più', icona: <SquareDashedMousePointer className="size-5" />, attivo: insieme && !elenco, azione: insieme ? () => cambia({ tipo: 'seleziona' }) : scegliInsieme }
  /** lo strumento si accende; se era già acceso si torna a «Seleziona» */
  const voce = (chiave: string, s: Strumento, nome: string, icona: ReactNode, inUso: boolean): VoceBarra => ({
    chiave,
    nome,
    icona,
    attivo: inUso && !elenco,
    azione: () => cambia(inUso && !elenco ? { tipo: 'seleziona' } : s),
  })
  const strum = (s: Strumento, nome: string, icona: ReactNode) => voce(s.tipo, s, nome, icona, strumento.tipo === s.tipo)
  /** si sta mettendo una porta (true), un oggetto (false) o altro (null) */
  const nelMuro = strumento.tipo === 'oggetto' ? APERTURE.has(strumento.oggetto) : null
  const fam = (f: Famiglia, nome: string, icona: ReactNode): VoceBarra => ({ chiave: f, nome, icona, attivo: elenco ? elenco === f : famigliaAttiva === f && strumento.tipo === 'apparecchio', azione: () => (elenco === f ? chiudiElenco() : apriTipi(f)) })
  const oggetti: VoceBarra = {
    chiave: 'oggetti',
    nome: 'Oggetti',
    icona: <Armchair className="size-5" />,
    attivo: elenco ? elenco === 'oggetti' : nelMuro === false,
    azione: () => (elenco === 'oggetti' ? chiudiElenco() : apriOggetti()),
  }
  const voci: VoceBarra[] =
    livello === 'ambiente'
      ? [
          sel,
          piu,
          strum({ tipo: 'stanza', forma: 'rettangolo' }, 'Stanza', <RectangleHorizontal className="size-5" />),
          strum({ tipo: 'parete' }, 'Muri', <BrickWall className="size-5" />),
          voce('porte', { tipo: 'oggetto', oggetto: 'porta' }, 'Porte', <DoorOpen className="size-5" />, nelMuro === true),
          oggetti,
          strum({ tipo: 'zona', genere: 'area' }, 'Zona', <SquareDashed className="size-5" />),
          strum({ tipo: 'quota' }, 'Quota', <Ruler className="size-5" />),
          strum({ tipo: 'testo' }, 'Testo', <Type className="size-5" />),
          // (sta anche nel menu «Planimetria»)
          ...(conScala || strumento.tipo === 'scala' ? [strum({ tipo: 'scala' }, 'Scala', <Scaling className="size-5" />)] : []),
        ]
      : [
          sel,
          piu,
          {
            chiave: 'strutture',
            nome: 'Strutture',
            icona: <Fence className="size-5" />,
            attivo: elenco ? elenco === 'strutture' : strumento.tipo === 'struttura' || strumento.tipo === 'sostegno' || strumento.tipo === 'modello' || strumento.tipo === 'traverso',
            azione: () => (elenco === 'strutture' ? chiudiElenco() : apriPannello('strutture')),
          },
          fam('luci', 'Luci', <Lightbulb className="size-5" />),
          fam('audio', 'Audio', <Speaker className="size-5" />),
          fam('video', 'Video', <MonitorPlay className="size-5" />),
          fam('altro', 'Altro', <Package className="size-5" />),
          oggetti,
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
              onClick={v.azione}
              className={`flex min-w-[3.15rem] flex-1 flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-mini font-semibold whitespace-nowrap lg:text-[15px] ${attivo ? 'bg-primario-pieno text-su-primario' : 'text-testo/80 active:bg-superficie-2'}`}
            >
              {v.icona}
              {v.nome}
            </button>
          )
        })}
      </div>
    </nav>
  )
}

// ---------------------------------------------------------------------
// Più elementi scelti insieme
// ---------------------------------------------------------------------

const AIUTO_INSIEME = conMouse('Tocca gli elementi uno a uno, oppure trascina un riquadro per prenderli tutti.')
const AIUTO_SPOSTA = conMouse('Trascina uno di quelli blu per spostarli insieme. Tocca un elemento per aggiungerlo o lasciarlo fuori.')

type PropsInsieme = {
  quanti: number
  /** «Auto × 3, Stanza» */
  testo: string
  /** l'altro livello del disegno, se c'è qualcosa dentro */
  altro: string | null
  anche: boolean
  cambiaAnche: () => void
  tutti: () => void
  nessuno: () => void
  elimina: () => void
}

export function BarraInsieme(p: PropsInsieme) {
  return (
    <div className="z-20 border-t border-bordo bg-superficie px-3 pt-2 pb-2" role="region" aria-label="Elementi scelti insieme">
      <p className="text-[15px] font-semibold" role="status">
        {p.quanti === 0 ? 'Scegli più elementi' : p.quanti === 1 ? '1 elemento scelto' : `${p.quanti} elementi scelti`}
      </p>
      {p.quanti > 0 && <p className="truncate text-[13px] text-testo-tenue">{p.testo}</p>}
      <p className="mt-0.5 text-[13px] text-testo-tenue">{p.quanti ? AIUTO_SPOSTA : AIUTO_INSIEME}</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {p.quanti > 0 && (
          <Azione icona={<Trash2 className="size-4" />} pericolo onClick={p.elimina}>
            {p.quanti === 1 ? 'Elimina' : `Elimina tutti e ${p.quanti}`}
          </Azione>
        )}
        <Azione icona={<SquareDashedMousePointer className="size-4" />} onClick={p.tutti}>
          Scegli tutto
        </Azione>
        {p.quanti > 0 && (
          <Azione icona={<X className="size-4" />} onClick={p.nessuno}>
            Ricomincia
          </Azione>
        )}
        {p.altro && (
          <Azione icona={p.anche ? <Check className="size-4" /> : <Layers className="size-4" />} onClick={p.cambiaAnche}>
            {p.anche ? p.altro.replace('Anche', 'Con') : p.altro}
          </Azione>
        )}
      </div>
    </div>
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
  cambiaForma: (f: FormaStanza) => void
  /** porta, finestra, uscita o accesso */
  cambiaApertura: (t: TipoOggetto) => void
  /** apre il catalogo per mettere un altro oggetto */
  apriOggetti: () => void
  /** oggetto da mettere: ruotato di 90° */
  ruotaOggetto: () => void
  /** lascia lo strumento (per quelli che non hanno un pulsante nella barra in basso) */
  lascia: () => void
  /** tipo che si sta mettendo (americane e apparecchi) */
  voce: Voce | null
  /** quanti apparecchi (o pezzi: transenne, auto…) di questo tipo sono già sulla pianta */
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
  stanza: 'Premi dove va un angolo e trascina fino a quello opposto. Oppure scrivi le misure.',
  zona: 'Trascina per fare un rettangolo, oppure tocca i punti del contorno (tocca il primo per chiudere).',
  oggetto: '',
  quota: 'Trascina dall’inizio alla fine della misura da mostrare (o tocca i due punti).',
  testo: 'Tocca dove scrivere.',
  scala: 'Tocca l’inizio e la fine di qualcosa di cui conosci la misura: un muro, una porta, la barra della scala sulla mappa.',
  sfondo: 'Trascina l’immagine per allinearla al disegno. Due dita per spostare il foglio.',
  struttura: 'Tocca gli angoli della struttura (tocca il primo per chiuderla ad anello), oppure scrivi la lunghezza e scegli la direzione.',
  sostegno: 'tocca la struttura dove va; vicino a un angolo si aggancia lì. Si numerano da soli.',
  apparecchio: '',
  traverso: 'Tocca il punto giallo da dove parte il traverso.',
  modello: 'Tocca la pianta dove va il centro della struttura (si aggancia alla griglia). Poi la puoi trascinare.',
}

/** le stesse istruzioni, con le parole del mouse al computer */
const AIUTI = Object.fromEntries(Object.entries(TESTI).map(([k, t]) => [k, conMouse(t)])) as typeof TESTI

const AIUTO_TORRE = conMouse('tocca un punto giallo sull’americana: il cubo si mette da solo. Su un punto libero della pianta fai una torre in piedi da sola.')

export function BarraDisegno(p: PropsDisegno) {
  const { strumento: s } = p
  const [lunghezza, setLunghezza] = useState('')
  const [stanza, setStanza] = useState({ l: '', h: '' })
  const [reale, setReale] = useState('')
  const [testo, setTesto] = useState('')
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
          {s.primo ? `Ora ${conMouse('tocca')} dove arriva, su un altro lato: il punto giallo è quello dritto di fronte. Il cubo si mette da solo.` : AIUTI.traverso}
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
            {m && eForma(m.forma) ? `${FORME[m.forma].nome} ${testoMisureModello(m.forma, m.misure.larghezza ?? 0, m.misure.profondita ?? 0)}` : 'Struttura'} · {testoAltezze(dettaglioStruttura(s.struttura, p.doc.voci).altezze)}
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
            {am ? 'Chiudi ad anello' : 'Chiudi stanza'}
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
        <div className="overflow-hidden">
          <Chips etichetta="Forma della stanza" opzioni={(Object.keys(FORME_STANZA) as FormaStanza[]).map((f) => ({ valore: f, etichetta: FORME_STANZA[f], icona: <IconaForma forma={f} /> }))} valore={s.forma} cambia={p.cambiaForma} />
        </div>
        <p className="mt-2 text-[13px] text-testo-tenue">{AIUTI.stanza}</p>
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
    const a = arredo(s)
    const come =
      a?.uso === 'fisso'
        ? 'Tocca dove va. Puoi metterne quanti vuoi.'
        : a?.uso === 'riga'
          ? 'Tocca per metterne uno, oppure trascina: la fila si riempie da sola.'
          : 'Tocca dove va, oppure trascina per farlo della grandezza che vuoi.'
    corpo = APERTURE.has(s.oggetto) ? (
      <>
        <Chips etichetta="Cosa mettere nel muro" opzioni={NEL_MURO.map((t) => ({ valore: t, etichetta: OGGETTI[t].nome }))} valore={s.oggetto} cambia={p.cambiaApertura} />
        <p className="mt-2 text-[13px] text-testo-tenue">{conMouse('Tocca il muro dove va: si aggancia da sola.')}</p>
      </>
    ) : (
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
        <p className="min-w-[12rem] flex-1 text-[13px] text-testo-tenue">
          <b className="text-[15px] text-testo">{a?.nome ?? OGGETTI[s.oggetto].nome}</b>
          {p.messi > 0 ? ` · sulla pianta: ${p.messi}` : ''}
          <br />
          {conMouse(come)}
        </p>
        <Azione icona={<RotateCw className="size-4" />} onClick={p.ruotaOggetto}>
          Ruota 90°
        </Azione>
        <Azione icona={<Replace className="size-4" />} onClick={p.apriOggetti}>
          Cambia
        </Azione>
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

  // si cambia o si lascia lo strumento dalla barra in basso; questi lì non hanno un pulsante loro
  const uscita = s.tipo === 'sfondo' ? 'Fatto' : s.tipo === 'modello' || s.tipo === 'traverso' ? 'Lascia stare' : null

  return (
    <div className="z-20 overflow-hidden border-t border-bordo bg-superficie px-3 pt-2 pb-2">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">{corpo}</div>
        {uscita && (
          <Azione icona={s.tipo === 'sfondo' ? <Check className="size-4" /> : <X className="size-4" />} onClick={p.lascia}>
            {uscita}
          </Azione>
        )}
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
  /** stanze e zone: muro scelto, angoli a squadra o liberi, forma cambiata (porte e finestre seguono) */
  forma: {
    lato: number | null
    setLato: (i: number | null) => void
    liberi: boolean
    /** mette dritti i lati quasi dritti */
    raddrizza: (el: Poligonale) => void
    setLiberi: (s: boolean) => void
    cambia: (prima: Poligonale, r: Cambiata) => void
    apri: (p: Poligonale, lato: number, tipo: 'porta' | 'finestra') => void
  }
  suStruttura: (a: Apparecchio) => Apparecchio
  /** l'apparecchio appeso portato a terra (o sul palco) sotto di sé; null se non è appeso */
  aTerra: (a: Apparecchio) => { app: Apparecchio; testo: string } | null
  modificaVoce: (id: string) => void
  /** apparecchio selezionato da passare a un altro tipo */
  cambiaTipo: (a: Apparecchio) => void
  /** azioni per le strutture (con i loro apparecchi appesi) */
  struttura: Pick<AzioniStruttura, 'applica' | 'mettiSostegno' | 'mettiIn' | 'apriTipi' | 'cambiaTipo' | 'lavoro' | 'traverso' | 'vistaLato'> & { trasforma: (prima: Struttura, dopo: Struttura, mappa?: MappaLati) => boolean }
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
  if (eOggetto(el)) return `${testoPezzi(el) ? `${testoPezzi(el)} · ` : ''}${metri(el.larghezza, v)} × ${metri(el.profondita, v)}`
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
        lato={props.forma.lato}
        verificata={verificata}
        modificabile={modificabile}
        azioni={{ ...z, trasforma: (dopo, mappa) => z.trasforma(el, dopo, mappa), elimina, chiudi, setVertice, setLato: props.forma.setLato, modificaVoce }}
      />
    )
  }
  return <ProprietaElemento {...props} />
}

function ProprietaElemento({ el, doc, vertice, verificata, modificabile, cambia, suMuro, duplica, elimina, chiudi, setVertice, forma, suStruttura, aTerra, modificaVoce, cambiaTipo }: PropsProprieta) {
  const lato = ePoligonale(el) && forma.lato !== null && forma.lato < quantiLati(el) ? forma.lato : null
  const dentro = useDentroLaterale()
  const v = verificata
  const campi: ReactNode[] = []
  const voce = el.tipo === 'apparecchio' ? trovaVoce(doc, el.voce) : null
  // torre in piedi da sola: si monta a pezzi come quelle delle strutture
  const torre = el.tipo === 'apparecchio' && voce?.simbolo === 'torre' ? torreSola(el, voce) : null
  const avvisi = torre && voce ? avvisiTorre(torre, voce, null) : []

  if (modificabile) {
    if (el.tipo === 'testo') {
      campi.push(<CampoTesto key="t" etichetta="Testo" valore={el.etichetta} cambia={(t) => t && cambia({ ...el, etichetta: t })} />)
      campi.push(<CampoNumero key="h" etichetta="Altezza" unita="m" valore={el.altezza} min={0.05} max={100} cambia={(n) => cambia({ ...el, altezza: n })} />)
      campi.push(<CampoNumero key="r" etichetta="Rotazione" unita="°" cifre={0} valore={el.rotazione} min={-360} max={360} cambia={(n) => cambia({ ...el, rotazione: n })} />)
    } else if (lato === null) {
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
    if (ePoligonale(el)) {
      const misura = (chiave: string, etichetta: string, i: number) => (
        <CampoNumero key={chiave} etichetta={etichetta} unita="m" valore={latoDi(el, i).l} min={0.05} max={5000} cambia={(n) => forma.cambia(el, scriviLato(el, i, n))} />
      )
      if (lato !== null) campi.unshift(misura(`lato${lato}`, el.tipo === 'parete' ? 'Lunghezza del muro scelto' : 'Lunghezza del lato scelto', lato))
      else if (rettangolo(el)) {
        // «larghezza» è il lato più orizzontale
        const o = Math.abs(latoDi(el, 0).u.x) >= Math.abs(latoDi(el, 1).u.x) ? 0 : 1
        campi.unshift(misura('larga', 'Larghezza', o), misura('lunga', 'Lunghezza', 1 - o))
      }
    }
    // scelto un muro si vedono solo le cose di quel muro
    if (el.tipo === 'parete' && lato === null) {
      campi.push(<CampoNumero key="s" etichetta="Spessore muro" unita="cm" cifre={0} valore={el.spessore * 100} min={1} max={200} cambia={(n) => cambia({ ...el, spessore: n / 100 })} />)
      campi.push(<CampoNumero key="h" etichetta="Altezza muro (3D)" unita="m" valore={el.altezza} min={0.1} max={100} cambia={(n) => cambia({ ...el, altezza: n })} />)
    }
    const a = eOggetto(el) ? arredo(el) : null
    if (eOggetto(el) && a && a.uso !== 'libero') {
      // misure vere: si scelgono i pezzi, non i centimetri
      const [x, y] = pezziArredo(el)
      const pezzi = (nx: number, ny: number) => cambia({ ...el, ...misuraArredo(a.id, nx * a.larghezza, ny * a.profondita) })
      const file = a.id === 'sedie' || a.id === 'tribuna'
      if (a.uso !== 'fisso') campi.push(<CampoNumero key="px" etichetta={a.uso === 'riga' ? 'Quanti' : file ? 'Posti per fila' : 'Quanti in larghezza'} unita="pz" cifre={0} valore={x} min={1} max={400} cambia={(n) => pezzi(Math.round(n), y)} />)
      if (a.uso === 'blocco') campi.push(<CampoNumero key="py" etichetta={file ? 'File' : 'Quanti in profondità'} unita={file ? '' : 'pz'} cifre={0} valore={y} min={1} max={400} cambia={(n) => pezzi(x, Math.round(n))} />)
      campi.push(<CampoNumero key="r" etichetta="Rotazione" unita="°" cifre={1} valore={el.rotazione} min={-360} max={360} cambia={(n) => cambia({ ...el, rotazione: n })} />)
    } else if (eOggetto(el)) {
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
  }

  const azioni: ReactNode[] = []
  if (modificabile) {
    if (el.tipo === 'zona' && lato === null) {
      azioni.push(
        <div key="g" className="w-full">
          <Chips etichetta="Tipo di zona" opzioni={(Object.keys(ZONE) as GenereZona[]).map((g) => ({ valore: g, etichetta: ZONE[g].nome }))} valore={el.genere} cambia={(g) => cambia({ ...el, genere: g })} />
        </div>,
      )
    }
    if (ePoligonale(el) && lato !== null) {
      if (el.tipo === 'parete') {
        azioni.push(
          <Azione key="po" icona={<DoorOpen className="size-4" />} onClick={() => forma.apri(el, lato, 'porta')}>
            Metti una porta
          </Azione>,
          <Azione key="fi" icona={<AppWindow className="size-4" />} onClick={() => forma.apri(el, lato, 'finestra')}>
            Metti una finestra
          </Azione>,
        )
      }
      azioni.push(
        <Azione key="ri" icona={<ArrowDownToLine className="size-4" />} onClick={() => forma.cambia(el, nicchia(el, lato, true))}>
          Rientranza
        </Azione>,
        <Azione key="sp" icona={<ArrowUpFromLine className="size-4" />} onClick={() => forma.cambia(el, nicchia(el, lato, false))}>
          Sporgenza
        </Azione>,
        <Azione key="pu" icona={<Plus className="size-4" />} onClick={() => forma.cambia(el, spezza(el, lato))}>
          Aggiungi un angolo
        </Azione>,
      )
      if (el.tipo === 'parete' && el.chiusa) {
        azioni.push(
          <Azione key="tm" icona={<X className="size-4" />} onClick={() => forma.cambia(el, togliLato(el, lato))}>
            Togli questo muro
          </Azione>,
        )
      }
    }
    if (ePoligonale(el) && el.punti.length >= 3 && el.punti.length <= 16 && lato === null) {
      azioni.push(
        <Azione key="an" icona={<Square className="size-4" />} onClick={() => forma.setLiberi(!forma.liberi)}>
          {forma.liberi ? 'Angoli liberi: rimetti a squadra' : 'Muovi gli angoli liberamente'}
        </Azione>,
      )
    }
    const storto = ePoligonale(el) ? quantoStorto(el) : 0
    if (ePoligonale(el) && storto > 0) {
      azioni.push(
        <Azione key="dr" icona={<Ruler className="size-4" />} onClick={() => forma.raddrizza(el)}>
          Raddrizza ({storto < 0.1 ? 'meno di 0,1' : formatta(storto, 1)}°)
        </Azione>,
      )
    }
    if (el.tipo === 'parete' && el.punti.length >= 3 && !el.chiusa) {
      azioni.push(
        <Azione key="c" icona={<RectangleHorizontal className="size-4" />} onClick={() => cambia({ ...el, chiusa: true })}>
          Chiudi la stanza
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
            const nuovo = { ...el, punti: el.punti.filter((_, k) => k !== vertice) }
            forma.cambia(el, { el: nuovo, da: el.punti.map((_, k) => k).filter((k) => k !== vertice).slice(0, quantiLati(nuovo)) })
            setVertice(null)
          }}
        >
          Togli questo angolo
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
    if (lato !== null) {
      azioni.push(
        <Azione key="ts" icona={<ArrowLeft className="size-4" />} onClick={() => forma.setLato(null)}>
          {el.tipo === 'parete' ? (el.chiusa ? 'Tutta la stanza' : 'Tutto il muro') : 'Tutta la zona'}
        </Azione>,
      )
    } else {
      azioni.push(
        <Azione key="d" icona={<Copy className="size-4" />} onClick={() => duplica(duplicaElemento(el))}>
          Duplica
        </Azione>,
        <Azione key="x" icona={<Trash2 className="size-4" />} pericolo onClick={elimina}>
          Elimina
        </Azione>,
      )
    }
  }

  return (
    <section className={dentro ? 'px-4 pt-3 pb-3' : 'z-20 max-h-[42dvh] overflow-y-auto border-t border-bordo bg-superficie px-3 pt-2 pb-3'} aria-label="Elemento selezionato">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 truncate font-semibold">
            {voce && <IconaVoce voce={voce} dim={22} />}
            <span className="truncate">
              {lato !== null ? (el.tipo === 'parete' ? 'Muro della stanza' : 'Lato della zona') : nomeElemento(el, doc.voci)}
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
      {ePoligonale(el) && modificabile && vertice === null && lato === null && (
        <p className="mt-2 text-[14px] leading-snug text-testo-tenue">
          {conMouse(el.tipo === 'parete' ? 'Trascina un muro per allargare o stringere. Tocca un muro per metterci una porta, fare una rientranza o scriverne la misura.' : 'Trascina un lato per allargare o stringere. Tocca un lato per scriverne la misura.')}
        </p>
      )}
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
