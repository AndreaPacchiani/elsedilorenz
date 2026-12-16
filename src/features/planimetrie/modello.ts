/**
 * Modello della planimetria: tutto in METRI, origine in alto a sinistra,
 * y verso il basso (come lo schermo). Il documento si salva come JSON in
 * planimetrie.documento (0012_planimetrie.sql).
 *
 * Due livelli:
 *  - "ambiente": pareti, porte, colonne, zone, quote, testi (fase 1);
 *  - "allestimento": strutture (americane, ring, portali, con torri e
 *    motori) e apparecchi (luci, casse, ledwall…) della fase 2. Ogni
 *    apparecchio, struttura e sostegno è di un TIPO della legenda
 *    (documento.voci): sigla, colore, simbolo e articolo del magazzino.
 * Le altezze (muri, oggetti, quota degli apparecchi) servono alla vista 3D.
 */

import { conSerie, leggiSerieVoce, type SerieVoce } from './americane/catalogo'
import { arredo, misuraIniziale, type IdArredo } from './arredi'

export type Punto = { x: number; y: number }

export type GenereZona = 'area' | 'riservata' | 'tecnica' | 'passaggio'
export type TipoOggetto = 'porta' | 'finestra' | 'colonna' | 'pilastro' | 'ostacolo' | 'palco' | 'scala' | 'uscita' | 'accesso'
export type Livello = 'ambiente' | 'allestimento'

/**
 * Versione del documento: un'app più vecchia non deve salvare sopra una più
 * nuova (0013). 3 = strutture al posto delle americane (lati anche curvi,
 * torri e motori come sostegni); 4 = strutture dai modelli, con i pezzi
 * scelti salvati nei lati (un'app della 3 li perderebbe salvando); 5 = torri
 * in americana fatte di pezzi come le americane (quelli scelti per le torri di
 * una struttura) e torri che stanno in piedi da sole sulla pianta; 6 = oggetti
 * da evento (auto, transenne, sedie…): ostacoli con un modello; 7 = americane
 * dal catalogo: la serie con i suoi pezzi nel tipo, il giunto scelto sul nodo e
 * come è girata la sezione di ogni lato.
 */
export const VERSIONE_DOCUMENTO = 7

type Comune = { id: string; livello: Livello; etichetta: string; note: string }

/** altezza = altezza del muro (vista 3D) */
export type Parete = Comune & { tipo: 'parete'; punti: Punto[]; chiusa: boolean; spessore: number; altezza: number }
export type Zona = Comune & { tipo: 'zona'; punti: Punto[]; genere: GenereZona }
/**
 * Oggetto rettangolare centrato in (x, y), ruotato in gradi (senso orario).
 * Le aperture (porta, finestra, uscita, accesso) sono il vano nel muro:
 * larghezza = luce del vano, profondità = spessore del muro; il lato +y è
 * "dentro" (verso cui si apre la porta). specchio = cerniera dall'altra parte.
 * altezza = altezza in 3D (per le aperture: altezza del vano).
 * modello = solo per gli ostacoli: che oggetto è (arredi.ts: «auto»,
 * «transenna»…). Larghezza e profondità dicono anche quanti pezzi sono.
 */
export type Oggetto = Comune & { tipo: TipoOggetto; x: number; y: number; larghezza: number; profondita: number; rotazione: number; specchio: boolean; altezza: number; modello?: string }
export type Quota = Comune & { tipo: 'quota'; a: Punto; b: Punto }
/** Il testo è nell'etichetta; altezza in metri (scala con il disegno) */
export type Testo = Comune & { tipo: 'testo'; x: number; y: number; altezza: number; rotazione: number }

// ---------------------------------------------------------------------
// Allestimento (fase 2)
// ---------------------------------------------------------------------

export type Famiglia = 'struttura' | 'luci' | 'audio' | 'video' | 'altro'
export type Simbolo =
  | 'americana' | 'torre' | 'elevatrice' | 'motore'
  | 'testa-spot' | 'testa-wash' | 'testa-beam' | 'par' | 'barra-led' | 'blinder' | 'strobo' | 'sagomatore' | 'seguipersona' | 'macchina-fumo'
  | 'line-array' | 'cassa' | 'sub' | 'monitor' | 'console'
  | 'ledwall' | 'schermo' | 'proiettore' | 'monitor-video'
  | 'regia' | 'quadro-elettrico' | 'generico'

/** Articolo del magazzino, copiato nel documento (nome e codice si vedono anche offline e nei file) */
export type ArticoloRif = { id: string; nome: string; codice: string }

/** Pezzo d'americana del magazzino: diritto (raggio 0) o curvo; lunghezza misurata sull'asse */
export type Pezzo = { articolo: ArticoloRif; lunghezza: number; raggio: number }
/** Articolo che va con ogni sostegno (es. fascia, grillo e cavo di sicurezza per ogni motore) */
export type Accessorio = { articolo: ArticoloRif; quantita: number }
/** Cosa si mette dove l'americana gira: un cubo (angolo multiplo) o un angolo a 2 vie */
export type Giunto = 'cubo' | 'angolo'

/**
 * Tipo di materiale del progetto (una riga della legenda): «L1 Testa mobile
 * wash», «T1 Americana 29 cm», «T2 Torre 29 cm», «T3 Motore 500 kg»… Gli
 * apparecchi e i sostegni sulla pianta ne sono le copie.
 * larghezza × profondità × alto = ingombro di un apparecchio (per il ledwall:
 * il modulo; per americana e torre: il lato della sezione; per la torre
 * elevatrice: la base con gli stabilizzatori).
 * I campi delle strutture valgono solo per il loro simbolo; per gli altri
 * restano vuoti.
 */
export type Voce = {
  id: string
  sigla: string
  nome: string
  famiglia: Famiglia
  simbolo: Simbolo
  colore: string
  articolo: ArticoloRif | null
  larghezza: number
  profondita: number
  alto: number
  /** americana: pezzi del magazzino (diritti e curvi); torre: i pezzi verticali */
  pezzi: Pezzo[]
  /** americana: angolo a 2 vie, cubo, quale si usa dove gira e quanto è lungo il braccio dell'angolo */
  angolo: ArticoloRif | null
  cubo: ArticoloRif | null
  giunto: Giunto
  braccio: number
  /** americana: campata massima tra due sostegni (indicativa, non è un calcolo) */
  campata: number
  /** torre: base (croce o peso). Sleeve e top restano nei disegni salvati ma non si usano: torre e americana le unisce il cubo */
  base: ArticoloRif | null
  sleeve: ArticoloRif | null
  top: ArticoloRif | null
  /** torre elevatrice: altezze di lavoro (0 = non indicata) */
  altezzaMin: number
  altezzaMax: number
  /** torre elevatrice e motore: portata in kg (0 = non indicata) */
  portata: number
  /** motore: articoli in più per ogni punto; torre: per ogni torre (pesi, controventi…) */
  accessori: Accessorio[]
  /**
   * americana e torre: la serie del catalogo con i suoi pezzi (americane/catalogo.ts).
   * Se c'è comanda lei: pezzi, misure, cubo e angolo qui sopra si ricavano da lei.
   */
  serie?: SerieVoce
}

/**
 * Lato di una struttura, tra due nodi. curva = freccia dell'arco in metri
 * (0 = dritto; positiva = l'arco sporge a destra andando da a verso b, con
 * la y verso il basso). pezzi = lunghezze dei pezzi scelti dal modello, in
 * ordine (es. [3, 3, 2]): valgono finché la loro somma torna con il lato;
 * se il lato cambia a mano si ricompone da solo. giro = di quanti gradi è
 * girata la sezione attorno all'asse andando da a a b (0 o assente = dritta, con
 * l'apice in su per le triangolari; 90 = verso destra, 180 = in giù).
 * piano = da che parte sporge l'arco, in gradi attorno alla corda: 0 o assente =
 * di lato, in piano (come si vede in pianta); 90 = in alto, -90 = in basso; gli
 * altri stanno in mezzo (arco inclinato).
 */
export type Lato = { a: number; b: number; curva: number; pezzi?: number[]; giro?: number; piano?: number }
/**
 * Nodo di una struttura. giunto = il pezzo del catalogo scelto a mano; «vecchio»
 * = nei disegni di prima qui si contava un cubo o un angolo a 90° anche se i
 * lati sono messi in un altro modo: resta così, con un avviso, finché non lo si
 * corregge o non si cambia l'angolo (gradi = com'erano messi i lati).
 * z = metri sopra il nodo più basso della struttura (assente = 0): con due
 * nodi ad altezze diverse il lato è in pendenza, o verticale.
 */
export type GiuntoScelto = { pezzo: string } | { vecchio: 'cubo' | 'angolo'; gradi: number[] }
export type Nodo = Punto & { giunto?: GiuntoScelto; z?: number }
/**
 * Sostegno di una struttura (torre in americana, torre elevatrice, motore):
 * sta sul lato «lato», a t (0…1) della sua lunghezza (0 e 1 = sui nodi), così
 * segue la struttura quando la si sposta, ruota o cambia. Il tipo dice cos'è.
 */
export type Sostegno = { id: string; voce: string; numero: number; lato: number; t: number }
/** Modello da cui è nata la struttura (procedura guidata): si ricompone cambiando le misure */
export type ModelloStruttura = { forma: string; misure: Record<string, number>; centro: Punto; rotazione: number }
/**
 * Struttura d'americana: ring, americana dritta, portale, ground support…
 * Un grafo di nodi e lati (così anche T, H e ring doppi), con i suoi sostegni.
 * quota = altezza da terra del fondo dell'americana (nel nodo più basso, se i
 * nodi hanno altezze diverse).
 * Si sposta, ruota, alza e duplica come un blocco, apparecchi appesi compresi.
 */
export type Struttura = Comune & {
  tipo: 'struttura'
  voce: string
  nome: string
  quota: number
  nodi: Nodo[]
  lati: Lato[]
  sostegni: Sostegno[]
  /**
   * torri in americana: pezzi scelti, dal basso (es. [3, 3]), per ogni tipo di
   * torre (id → lunghezze). Valgono per tutte le torri di quel tipo finché
   * arrivano all'altezza della struttura; senza, si compongono da sole.
   */
  torri?: Record<string, number[]>
  modello: ModelloStruttura | null
  /** non si sposta né si modifica finché non la si sblocca */
  bloccata: boolean
  /** non si vede nell'editor e nel 3D (nei file e nel materiale c'è sempre) */
  nascosta: boolean
}
/**
 * Apparecchio (faro, cassa, ledwall…) centrato in (x, y); il fronte (fascio,
 * bocca della cassa, schermo) guarda verso +y. quota = altezza da terra del
 * fondo; alto = ingombro in altezza; quantita = quanti articoli rappresenta
 * (es. le casse di un line array). Per ledwall e schermo larghezza e alto
 * sono quelli della superficie.
 */
export type Apparecchio = Comune & {
  tipo: 'apparecchio'
  voce: string
  numero: number
  x: number
  y: number
  rotazione: number
  larghezza: number
  profondita: number
  alto: number
  quota: number
  quantita: number
  /**
   * solo per una torre in americana che sta in piedi da sola: i suoi pezzi dal
   * basso (es. [3, 3]); alto è la loro somma. [] = il tipo non ha ancora pezzi.
   */
  pezzi?: number[]
}

export type Elemento = Parete | Zona | Oggetto | Quota | Testo | Struttura | Apparecchio
export type Poligonale = Parete | Zona

/** Immagine di riferimento: il pixel (0,0) è in (x, y) metri */
export type Sfondo = {
  x: number
  y: number
  metriPerPixel: number
  larghezzaPx: number
  altezzaPx: number
  opacita: number
  visibile: boolean
}

export type Documento = {
  versione: typeof VERSIONE_DOCUMENTO
  elementi: Elemento[]
  /** legenda dell'allestimento */
  voci: Voce[]
  sfondo: Sfondo | null
  /** true dopo che la scala è stata impostata con una misura reale (o il disegno è nato con misure scritte) */
  scalaVerificata: boolean
}

export type Origine = 'disegno' | 'foto' | 'satellite' | 'planimetria'

// ---------------------------------------------------------------------
// Catalogo degli oggetti ambientali
// ---------------------------------------------------------------------

export const OGGETTI: Record<TipoOggetto, { nome: string; larghezza: number; profondita: number; altezza: number; aiuto: string }> = {
  porta: { nome: 'Porta', larghezza: 0.9, profondita: 0.2, altezza: 2.1, aiuto: 'Toccando un muro si aggancia; l’arco mostra l’apertura' },
  finestra: { nome: 'Finestra', larghezza: 1.2, profondita: 0.2, altezza: 1.2, aiuto: 'Toccando un muro si aggancia' },
  colonna: { nome: 'Colonna', larghezza: 0.5, profondita: 0.5, altezza: 4, aiuto: 'Tonda' },
  pilastro: { nome: 'Pilastro', larghezza: 0.4, profondita: 0.4, altezza: 4, aiuto: 'Quadrato o rettangolare' },
  ostacolo: { nome: 'Ostacolo', larghezza: 1, profondita: 1, altezza: 1, aiuto: 'Ingombro fisso: banco, impianto, arredo…' },
  palco: { nome: 'Palco / pedana', larghezza: 6, profondita: 4, altezza: 1, aiuto: 'Il lato in basso è il fronte' },
  scala: { nome: 'Scala', larghezza: 1.2, profondita: 3, altezza: 1, aiuto: 'La freccia indica la salita' },
  uscita: { nome: 'Uscita di sicurezza', larghezza: 1.2, profondita: 0.2, altezza: 2.1, aiuto: 'La freccia indica l’esterno' },
  accesso: { nome: 'Accesso', larghezza: 1.2, profondita: 0.2, altezza: 2.5, aiuto: 'Ingresso del pubblico o di carico' },
}

/** Davanzale delle finestre in 3D */
export const DAVANZALE = 1

export const ZONE: Record<GenereZona, { nome: string; colore: string }> = {
  area: { nome: 'Area', colore: '#64748b' },
  riservata: { nome: 'Area riservata', colore: '#dc2626' },
  tecnica: { nome: 'Zona tecnica', colore: '#d97706' },
  passaggio: { nome: 'Area di passaggio', colore: '#16a34a' },
}

export const ORIGINI: Record<Origine, string> = {
  disegno: 'Disegno',
  foto: 'Foto del sopralluogo',
  satellite: 'Immagine satellitare',
  planimetria: 'Planimetria esistente',
}

export const SPESSORE_PARETE = 0.2
export const ALTEZZA_PARETE = 4

// ---------------------------------------------------------------------
// Catalogo dell'allestimento
// ---------------------------------------------------------------------

type InfoSimbolo = {
  nome: string
  larghezza: number
  profondita: number
  alto: number
  /** quota del fondo quando lo si mette a terra (o sul palco) */
  quota: number
  /** ledwall e schermo: larghezza e altezza scelte per ognuno */
  superficie?: boolean
  /** riconoscimento dal nome dell'articolo */
  ricerca?: RegExp
}

export const SIMBOLI: Record<Simbolo, InfoSimbolo> = {
  americana: { nome: 'Americana', larghezza: 0.29, profondita: 0.29, alto: 0.29, quota: 5 },
  torre: { nome: 'Torre in americana (ground support)', larghezza: 0.29, profondita: 0.29, alto: 0.29, quota: 0, ricerca: /torre|tower|ground/i },
  elevatrice: { nome: 'Torre elevatrice', larghezza: 1.6, profondita: 1.6, alto: 0.3, quota: 0, ricerca: /elevat|lift|wind ?up|genie/i },
  motore: { nome: 'Motore (punto d’appendimento)', larghezza: 0.3, profondita: 0.3, alto: 0.45, quota: 0, ricerca: /paranco|motore|hoist|chain/i },
  'testa-spot': { nome: 'Testa mobile spot', larghezza: 0.42, profondita: 0.32, alto: 0.62, quota: 0, ricerca: /spot/i },
  'testa-wash': { nome: 'Testa mobile wash', larghezza: 0.4, profondita: 0.3, alto: 0.52, quota: 0, ricerca: /wash/i },
  'testa-beam': { nome: 'Testa mobile beam', larghezza: 0.36, profondita: 0.3, alto: 0.56, quota: 0, ricerca: /beam|sharpy/i },
  par: { nome: 'PAR / faro fisso', larghezza: 0.28, profondita: 0.24, alto: 0.3, quota: 0, ricerca: /\bpar\b|flat ?pro|faro/i },
  'barra-led': { nome: 'Barra LED', larghezza: 1, profondita: 0.12, alto: 0.12, quota: 0, ricerca: /barra|\bbar\b|batten|pixel/i },
  blinder: { nome: 'Blinder', larghezza: 0.5, profondita: 0.2, alto: 0.26, quota: 0, ricerca: /blinder/i },
  strobo: { nome: 'Strobo', larghezza: 0.5, profondita: 0.16, alto: 0.22, quota: 0, ricerca: /strob/i },
  sagomatore: { nome: 'Sagomatore', larghezza: 0.26, profondita: 0.7, alto: 0.36, quota: 0, ricerca: /sagomat|profil|ellips/i },
  seguipersona: { nome: 'Seguipersona', larghezza: 0.35, profondita: 1.2, alto: 0.45, quota: 0, ricerca: /seguipersona|follow ?spot/i },
  'macchina-fumo': { nome: 'Fumo / hazer', larghezza: 0.6, profondita: 0.32, alto: 0.32, quota: 0, ricerca: /fumo|haze|nebbia|smoke|fog/i },
  'line-array': { nome: 'Line array (cluster)', larghezza: 0.7, profondita: 0.5, alto: 0.3, quota: 4, ricerca: /line ?array|\barray\b/i },
  cassa: { nome: 'Cassa', larghezza: 0.4, profondita: 0.38, alto: 0.65, quota: 1.4, ricerca: /cassa|diffusor|speaker|satellit|full ?range|\btop\b/i },
  sub: { nome: 'Subwoofer', larghezza: 0.6, profondita: 0.75, alto: 0.55, quota: 0, ricerca: /\bsub|bassi\b/i },
  monitor: { nome: 'Monitor da palco', larghezza: 0.55, profondita: 0.45, alto: 0.34, quota: 0, ricerca: /monitor|spia/i },
  console: { nome: 'Mixer / console', larghezza: 0.9, profondita: 0.6, alto: 0.2, quota: 0.8, ricerca: /mixer|console|banco|regia/i },
  ledwall: { nome: 'Ledwall', larghezza: 0.5, profondita: 0.1, alto: 0.5, quota: 0.5, superficie: true, ricerca: /led ?wall|pannell|modul|tile|cabinet/i },
  schermo: { nome: 'Schermo', larghezza: 5, profondita: 0.1, alto: 3, quota: 1, superficie: true, ricerca: /schermo|telo|screen/i },
  proiettore: { nome: 'Proiettore', larghezza: 0.55, profondita: 0.5, alto: 0.2, quota: 1, ricerca: /proiettor|projector/i },
  'monitor-video': { nome: 'Monitor video', larghezza: 1.25, profondita: 0.1, alto: 0.72, quota: 1, ricerca: /monitor|tv\b|display/i },
  regia: { nome: 'Regia / tavolo', larghezza: 2, profondita: 1, alto: 0.75, quota: 0, ricerca: /regia|tavol/i },
  'quadro-elettrico': { nome: 'Quadro elettrico', larghezza: 0.6, profondita: 0.3, alto: 0.8, quota: 0, ricerca: /quadro|distribu|corrente|cee/i },
  generico: { nome: 'Altro', larghezza: 1, profondita: 1, alto: 1, quota: 0 },
}

export const FAMIGLIE: Record<Famiglia, { nome: string; singolare: string; prefisso: string; categoria: RegExp; simboli: Simbolo[] }> = {
  struttura: { nome: 'Strutture', singolare: 'struttura', prefisso: 'T', categoria: /strutt|truss|americ|rigging/i, simboli: ['americana', 'torre', 'elevatrice', 'motore'] },
  luci: {
    nome: 'Luci',
    singolare: 'luce',
    prefisso: 'L',
    categoria: /luc|light/i,
    simboli: ['testa-spot', 'testa-wash', 'testa-beam', 'par', 'barra-led', 'blinder', 'strobo', 'sagomatore', 'seguipersona', 'macchina-fumo', 'console'],
  },
  audio: { nome: 'Audio', singolare: 'audio', prefisso: 'A', categoria: /audio|suono/i, simboli: ['line-array', 'cassa', 'sub', 'monitor', 'console'] },
  video: { nome: 'Video', singolare: 'video', prefisso: 'V', categoria: /video/i, simboli: ['ledwall', 'schermo', 'proiettore', 'monitor-video', 'console'] },
  altro: { nome: 'Altro', singolare: 'altro', prefisso: 'X', categoria: /./, simboli: ['regia', 'quadro-elettrico', 'console', 'generico'] },
}

export const ORDINE_FAMIGLIE: Famiglia[] = ['struttura', 'luci', 'audio', 'video', 'altro']

/** Colori della legenda, in ordine fisso: ogni tipo nuovo prende il primo libero */
export const COLORI = ['#2563eb', '#dc2626', '#16a34a', '#ea580c', '#9333ea', '#0891b2', '#c026d3', '#a16207', '#475569', '#0f766e', '#be123c', '#4338ca']

/** Oggetti che stanno nel muro: si agganciano alla parete più vicina */
export const APERTURE: ReadonlySet<TipoOggetto> = new Set(['porta', 'finestra', 'uscita', 'accesso'])

export function eOggetto(e: Elemento): e is Oggetto {
  return e.tipo in OGGETTI
}

export function ePoligonale(e: Elemento): e is Poligonale {
  return e.tipo === 'parete' || e.tipo === 'zona'
}

/** Simboli dei sostegni delle strutture */
export const SOSTEGNI: ReadonlySet<Simbolo> = new Set(['torre', 'elevatrice', 'motore'])

export function eApparecchio(e: Elemento): e is Apparecchio {
  return e.tipo === 'apparecchio'
}

/** Elementi con un centro, una rotazione e un rettangolo di ingombro */
export function eRuotabile(e: Elemento): e is Oggetto | Apparecchio {
  return eOggetto(e) || e.tipo === 'apparecchio'
}

export function trovaVoce(doc: Pick<Documento, 'voci'>, id: string): Voce | null {
  return doc.voci.find((v) => v.id === id) ?? null
}

export function nomeElemento(e: Elemento, voci: Voce[] = []): string {
  if (eOggetto(e)) return arredo(e)?.nome ?? OGGETTI[e.tipo].nome
  if (e.tipo === 'parete') return e.chiusa ? 'Stanza' : 'Muro'
  if (e.tipo === 'zona') return ZONE[e.genere].nome
  if (e.tipo === 'quota') return 'Quota'
  if (e.tipo === 'struttura') return e.nome || 'Struttura'
  if (e.tipo === 'apparecchio') {
    const v = voci.find((x) => x.id === e.voce)
    return v ? `${v.sigla}.${e.numero} ${v.nome}` : 'Apparecchio'
  }
  return 'Testo'
}

// ---------------------------------------------------------------------
// Creazione
// ---------------------------------------------------------------------

export function nuovoId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

const comune = (): Comune => ({ id: nuovoId(), livello: 'ambiente', etichetta: '', note: '' })

export function documentoVuoto(): Documento {
  return { versione: VERSIONE_DOCUMENTO, elementi: [], voci: [], sfondo: null, scalaVerificata: false }
}

export function nuovaParete(punti: Punto[], chiusa: boolean, spessore = SPESSORE_PARETE, altezza = ALTEZZA_PARETE): Parete {
  return { ...comune(), tipo: 'parete', punti, chiusa, spessore, altezza }
}

export function nuovaZona(punti: Punto[], genere: GenereZona = 'area'): Zona {
  return { ...comune(), tipo: 'zona', punti, genere }
}

export function nuovoOggetto(tipo: TipoOggetto, centro: Punto): Oggetto {
  const c = OGGETTI[tipo]
  return { ...comune(), tipo, x: centro.x, y: centro.y, larghezza: c.larghezza, profondita: c.profondita, rotazione: 0, specchio: false, altezza: c.altezza }
}

/** Oggetto da evento (auto, transenna, sedie…) con le sue misure vere */
export function nuovoArredo(id: IdArredo, centro: Punto): Oggetto {
  return { ...nuovoOggetto('ostacolo', centro), ...misuraIniziale(id), modello: id }
}

export function nuovaQuota(a: Punto, b: Punto): Quota {
  return { ...comune(), tipo: 'quota', a, b }
}

export function nuovoTesto(p: Punto, testo: string, altezza: number): Testo {
  return { ...comune(), tipo: 'testo', x: p.x, y: p.y, altezza, rotazione: 0, etichetta: testo }
}

/** Rettangolo di pareti chiuso (stanza) con l'angolo in alto a sinistra in (x, y) */
export function stanzaRettangolare(x: number, y: number, larghezza: number, lunghezza: number, spessore = SPESSORE_PARETE): Parete {
  return nuovaParete(
    [
      { x, y },
      { x: x + larghezza, y },
      { x: x + larghezza, y: y + lunghezza },
      { x, y: y + lunghezza },
    ],
    true,
    spessore,
  )
}

/** Copia con un nuovo id, spostata di poco (per «Duplica») */
export function duplicaElemento(e: Elemento, d = 0.5): Elemento {
  const sposta = (p: Punto) => ({ x: p.x + d, y: p.y + d })
  const id = nuovoId()
  if (ePoligonale(e)) return { ...e, id, punti: e.punti.map(sposta) }
  if (e.tipo === 'quota') return { ...e, id, a: sposta(e.a), b: sposta(e.b) }
  if (e.tipo === 'struttura') {
    return {
      ...e,
      id,
      nodi: e.nodi.map(sposta),
      sostegni: e.sostegni.map((x) => ({ ...x, id: nuovoId() })),
      modello: e.modello && { ...e.modello, centro: sposta(e.modello.centro) },
    }
  }
  return { ...e, id, x: e.x + d, y: e.y + d }
}

// ---------------------------------------------------------------------
// Geometria
// ---------------------------------------------------------------------

export const distanza = (a: Punto, b: Punto) => Math.hypot(b.x - a.x, b.y - a.y)
export const gradi = (rad: number) => (rad * 180) / Math.PI
export const radianti = (g: number) => (g * Math.PI) / 180

export function ruota(p: Punto, centro: Punto, angoloGradi: number): Punto {
  const a = radianti(angoloGradi)
  const c = Math.cos(a)
  const s = Math.sin(a)
  const dx = p.x - centro.x
  const dy = p.y - centro.y
  return { x: centro.x + dx * c - dy * s, y: centro.y + dx * s + dy * c }
}

/** Angoli di un rettangolo locale (x0,y0)-(x1,y1) dell'oggetto, già ruotati e spostati */
function angoliLocali(o: { x: number; y: number; rotazione: number }, x0: number, y0: number, x1: number, y1: number): Punto[] {
  const c = { x: o.x, y: o.y }
  return [
    { x: o.x + x0, y: o.y + y0 },
    { x: o.x + x1, y: o.y + y0 },
    { x: o.x + x1, y: o.y + y1 },
    { x: o.x + x0, y: o.y + y1 },
  ].map((p) => ruota(p, c, o.rotazione))
}

/** Angoli di un oggetto o apparecchio (in senso orario dall'alto a sinistra), già ruotati */
export function angoliOggetto(o: Oggetto | Apparecchio): Punto[] {
  return angoliLocali(o, -o.larghezza / 2, -o.profondita / 2, o.larghezza / 2, o.profondita / 2)
}

/** Ingombro disegnato: la porta conta anche l'arco, uscite e accessi la freccia */
export function ingombroOggetto(o: Oggetto): Punto[] {
  const w = o.larghezza / 2
  const h = o.profondita / 2
  if (o.tipo === 'porta') return angoliLocali(o, -w, -h, w, h + o.larghezza)
  if (o.tipo === 'uscita' || o.tipo === 'accesso') return angoliLocali(o, -w, -h - 1, w, h)
  return angoliOggetto(o)
}

export function lunghezzaPoligonale(punti: Punto[], chiusa: boolean): number {
  let l = 0
  for (let i = 1; i < punti.length; i++) l += distanza(punti[i - 1], punti[i])
  if (chiusa && punti.length > 2) l += distanza(punti[punti.length - 1], punti[0])
  return l
}

/** Superficie di un poligono (formula dell'area di Gauss) */
export function area(punti: Punto[]): number {
  let s = 0
  for (let i = 0; i < punti.length; i++) {
    const a = punti[i]
    const b = punti[(i + 1) % punti.length]
    s += a.x * b.y - b.x * a.y
  }
  return Math.abs(s) / 2
}

export type Riquadro = { minX: number; minY: number; maxX: number; maxY: number }

export function puntiElemento(e: Elemento): Punto[] {
  if (ePoligonale(e)) return e.punti
  if (e.tipo === 'quota') return [e.a, e.b]
  if (e.tipo === 'testo') {
    const l = Math.max(1, e.etichetta.length) * e.altezza * 0.6
    return [{ x: e.x - l / 2, y: e.y - e.altezza }, { x: e.x + l / 2, y: e.y + e.altezza / 2 }]
  }
  if (e.tipo === 'apparecchio') return angoliOggetto(e)
  // un arco in alto o in basso, visto da sopra, è una linea
  if (e.tipo === 'struttura') return e.lati.flatMap((l) => (e.nodi[l.a] && e.nodi[l.b] ? puntiLato(e.nodi[l.a], e.nodi[l.b], l.curva * Math.cos(radianti(l.piano ?? 0))) : []))
  return ingombroOggetto(e)
}

export function riquadro(punti: Punto[]): Riquadro | null {
  if (!punti.length) return null
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const p of punti) {
    minX = Math.min(minX, p.x)
    minY = Math.min(minY, p.y)
    maxX = Math.max(maxX, p.x)
    maxY = Math.max(maxY, p.y)
  }
  return { minX, minY, maxX, maxY }
}

/** Ingombro di tutto il disegno (e dello sfondo, se visibile) */
export function riquadroDocumento(doc: Documento, conSfondo = true): Riquadro | null {
  const punti = doc.elementi.flatMap(puntiElemento)
  const s = doc.sfondo
  if (conSfondo && s && s.visibile) {
    punti.push({ x: s.x, y: s.y }, { x: s.x + s.larghezzaPx * s.metriPerPixel, y: s.y + s.altezzaPx * s.metriPerPixel })
  }
  return riquadro(punti)
}

/** Punto più vicino a p sul segmento ab, con la distanza */
export function proiezioneSegmento(p: Punto, a: Punto, b: Punto): { punto: Punto; d: number; t: number } {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const l2 = dx * dx + dy * dy
  const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0
  const punto = { x: a.x + t * dx, y: a.y + t * dy }
  return { punto, d: distanza(p, punto), t }
}

// ---------------------------------------------------------------------
// Lati dritti e curvi delle strutture
// ---------------------------------------------------------------------

/** Arco di un lato curvo: centro, raggio, angolo di partenza e ampiezza con segno (radianti) */
export type Arco = { c: Punto; r: number; a0: number; ampiezza: number }

/** Arco del lato da a a b con freccia «curva» (null se è dritto) */
export function arcoLato(a: Punto, b: Punto, curva: number): Arco | null {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const corda = Math.hypot(dx, dy)
  if (Math.abs(curva) < 1e-4 || corda < 1e-6) return null
  // normale «a destra» di a→b (con la y in basso)
  const n = { x: -dy / corda, y: dx / corda }
  const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
  const h = (corda * corda) / 4 / curva - curva
  const c = { x: m.x - (n.x * h) / 2, y: m.y - (n.y * h) / 2 }
  const r = Math.hypot(a.x - c.x, a.y - c.y)
  const a0 = Math.atan2(a.y - c.y, a.x - c.x)
  // ampiezza (con il verso) che passa dal colmo dell'arco
  const ampiezza = 4 * Math.atan((2 * Math.abs(curva)) / corda)
  const colmo = { x: m.x + n.x * curva, y: m.y + n.y * curva }
  const prova = (s: number) => Math.hypot(c.x + r * Math.cos(a0 + (s * ampiezza) / 2) - colmo.x, c.y + r * Math.sin(a0 + (s * ampiezza) / 2) - colmo.y)
  return { c, r, a0, ampiezza: prova(1) <= prova(-1) ? ampiezza : -ampiezza }
}

/** Lunghezza del lato misurata sull'asse (per un arco: lungo la curva) */
export function lunghezzaLato(a: Punto, b: Punto, curva: number): number {
  const arco = arcoLato(a, b, curva)
  return arco ? arco.r * Math.abs(arco.ampiezza) : distanza(a, b)
}

/** Punto del lato a t (0…1) della sua lunghezza */
export function puntoLato(a: Punto, b: Punto, curva: number, t: number): Punto {
  const arco = arcoLato(a, b, curva)
  if (!arco) return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
  const ang = arco.a0 + arco.ampiezza * t
  return { x: arco.c.x + arco.r * Math.cos(ang), y: arco.c.y + arco.r * Math.sin(ang) }
}

/** Direzione del lato a t, in gradi (come Math.atan2 sulla pianta) */
export function direzioneLato(a: Punto, b: Punto, curva: number, t: number): number {
  const arco = arcoLato(a, b, curva)
  if (!arco) return gradi(Math.atan2(b.y - a.y, b.x - a.x))
  const ang = arco.a0 + arco.ampiezza * t
  return gradi(ang + (arco.ampiezza > 0 ? Math.PI / 2 : -Math.PI / 2))
}

/** Punti lungo il lato (per disegnarlo e toccarlo): gli archi a passi di circa 7,5° */
export function puntiLato(a: Punto, b: Punto, curva: number): Punto[] {
  const arco = arcoLato(a, b, curva)
  if (!arco) return [a, b]
  const n = Math.max(2, Math.ceil(Math.abs(arco.ampiezza) / (Math.PI / 24)))
  return Array.from({ length: n + 1 }, (_, i) => (i === 0 ? a : i === n ? b : puntoLato(a, b, curva, i / n)))
}

/** Punto del lato più vicino a p, con la distanza e la posizione t (0…1) */
export function proiezioneLato(p: Punto, a: Punto, b: Punto, curva: number): { punto: Punto; d: number; t: number } {
  const arco = arcoLato(a, b, curva)
  if (!arco) return proiezioneSegmento(p, a, b)
  // angolo di p dall'inizio dell'arco, nel verso dell'arco
  const giro = 2 * Math.PI
  let rel = (Math.atan2(p.y - arco.c.y, p.x - arco.c.x) - arco.a0) * Math.sign(arco.ampiezza)
  rel = ((rel % giro) + giro) % giro
  const amp = Math.abs(arco.ampiezza)
  let t: number
  if (rel <= amp) t = rel / amp
  else t = rel - amp < giro - rel ? 1 : 0
  const punto = puntoLato(a, b, curva, t)
  return { punto, d: distanza(p, punto), t }
}

/** Freccia di un arco di raggio r sulla corda lunga «corda» (l'arco più corto); 0 se il raggio è troppo piccolo */
export function frecciaDaRaggio(corda: number, r: number): number {
  if (!(r > 0) || r < corda / 2) return 0
  return r - Math.sqrt(r * r - (corda * corda) / 4)
}

/** Ingrandisce tutto il disegno di un fattore rispetto all'origine (scala impostata con una misura) */
export function applicaScala(doc: Documento, k: number): Documento {
  const s = (p: Punto) => ({ x: p.x * k, y: p.y * k })
  const elementi = doc.elementi.map((e): Elemento => {
    if (ePoligonale(e)) return { ...e, punti: e.punti.map(s) }
    if (e.tipo === 'quota') return { ...e, a: s(e.a), b: s(e.b) }
    if (e.tipo === 'struttura') {
      // disegnata a mano: si ingrandisce col disegno; nata da misure scritte: si sposta e tiene le misure
      // (le altezze sono metri veri, scritti a mano: il righello della pianta non le cambia)
      if (!e.modello) return { ...e, nodi: e.nodi.map((p) => ({ ...p, ...s(p) })), lati: e.lati.map((l) => (l.piano ? l : { ...l, curva: l.curva * k })) }
      const c = e.modello.centro
      const dx = c.x * k - c.x
      const dy = c.y * k - c.y
      return { ...e, nodi: e.nodi.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })), modello: { ...e.modello, centro: { x: c.x + dx, y: c.y + dy } } }
    }
    if (e.tipo === 'testo') return { ...e, x: e.x * k, y: e.y * k, altezza: e.altezza * k }
    // gli apparecchi hanno le loro misure vere: si spostano, non si ingrandiscono
    if (e.tipo === 'apparecchio') return { ...e, x: e.x * k, y: e.y * k }
    return { ...e, x: e.x * k, y: e.y * k, larghezza: e.larghezza * k, profondita: e.profondita * k }
  })
  const sfondo = doc.sfondo && { ...doc.sfondo, x: doc.sfondo.x * k, y: doc.sfondo.y * k, metriPerPixel: doc.sfondo.metriPerPixel * k }
  return { ...doc, elementi, sfondo, scalaVerificata: true }
}

/**
 * Mette in scala solo l'immagine di riferimento (il disegno è già giusto):
 * l'immagine si ingrandisce attorno al punto «fisso», che resta dov'è.
 */
export function applicaScalaSfondo(doc: Documento, k: number, fisso: Punto): Documento {
  if (!doc.sfondo) return doc
  const s = doc.sfondo
  return {
    ...doc,
    sfondo: { ...s, x: fisso.x + (s.x - fisso.x) * k, y: fisso.y + (s.y - fisso.y) * k, metriPerPixel: s.metriPerPixel * k },
  }
}

/** Posizione e grandezza iniziali di un'immagine di riferimento nuova (da mettere in scala dopo) */
export function sfondoIniziale(doc: Documento, larghezzaPx: number, altezzaPx: number, origine: Origine): Sfondo {
  const r = riquadroDocumento(doc, false)
  // larghezza ipotetica finché non si imposta la scala
  const larghezzaM = r ? Math.max(10, r.maxX - r.minX) : origine === 'satellite' ? 150 : 30
  return {
    x: r ? r.minX : 0,
    y: r ? r.minY : 0,
    metriPerPixel: larghezzaM / larghezzaPx,
    larghezzaPx,
    altezzaPx,
    opacita: doc.elementi.length ? 0.5 : 0.85,
    visibile: true,
  }
}

// ---------------------------------------------------------------------
// Misure leggibili
// ---------------------------------------------------------------------

/** Numero scritto a mano: va bene sia la virgola sia il punto */
export function leggiNumero(testo: string): number | null {
  const n = Number(testo.trim().replace(/\s/g, '').replace(',', '.'))
  return testo.trim() && Number.isFinite(n) ? n : null
}

const numero = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2 })

/** Numero per i campi: virgola, senza separatore delle migliaia */
export const formatta = (n: number, cifre = 2) => new Intl.NumberFormat('it-IT', { maximumFractionDigits: cifre, useGrouping: false }).format(n)

export function metri(m: number, verificata = true): string {
  return `${verificata ? '' : '≈ '}${numero.format(Math.round(m * 100) / 100)} m`
}

export function metriQuadri(m2: number, verificata = true): string {
  return `${verificata ? '' : '≈ '}${new Intl.NumberFormat('it-IT', { maximumFractionDigits: 1 }).format(m2)} m²`
}

// ---------------------------------------------------------------------
// Lettura sicura del JSON salvato (dati vecchi o sporchi non rompono l'editor)
// ---------------------------------------------------------------------

const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d)
const str = (v: unknown) => (typeof v === 'string' ? v : '')
const punto = (v: unknown): Punto | null => {
  if (!v || typeof v !== 'object') return null
  const p = v as Record<string, unknown>
  return typeof p.x === 'number' && typeof p.y === 'number' && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: p.x, y: p.y } : null
}

const articoloRif = (v: unknown): ArticoloRif | null => {
  if (!v || typeof v !== 'object') return null
  const a = v as Record<string, unknown>
  return str(a.id) ? { id: str(a.id), nome: str(a.nome) || 'Articolo', codice: str(a.codice) } : null
}
const positivo = (v: unknown, d: number, min = 0.01) => Math.max(min, num(v, d))

function leggiVoce(v: unknown): Voce | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const id = str(o.id)
  if (!id) return null
  const famiglia = typeof o.famiglia === 'string' && o.famiglia in FAMIGLIE ? (o.famiglia as Famiglia) : 'altro'
  const simbolo = typeof o.simbolo === 'string' && o.simbolo in SIMBOLI ? (o.simbolo as Simbolo) : famiglia === 'struttura' ? 'americana' : 'generico'
  const d = SIMBOLI[simbolo]
  const pezzi = (Array.isArray(o.pezzi) ? o.pezzi : []).flatMap((p): Pezzo[] => {
    if (!p || typeof p !== 'object') return []
    const q = p as Record<string, unknown>
    const articolo = articoloRif(q.articolo)
    const lunghezza = num(q.lunghezza, 0)
    return articolo && lunghezza > 0 ? [{ articolo, lunghezza, raggio: Math.max(0, num(q.raggio, 0)) }] : []
  })
  const accessori = (Array.isArray(o.accessori) ? o.accessori : []).flatMap((p): Accessorio[] => {
    if (!p || typeof p !== 'object') return []
    const q = p as Record<string, unknown>
    const articolo = articoloRif(q.articolo)
    return articolo ? [{ articolo, quantita: Math.min(99, Math.max(1, Math.round(num(q.quantita, 1)))) }] : []
  })
  const larghezza = positivo(o.larghezza, d.larghezza)
  // versione 2: c'era solo «angolo»; se dal nome è un cubo, diventa il cubo
  let angolo = articoloRif(o.angolo)
  let cubo = articoloRif(o.cubo)
  const v2 = !('giunto' in o)
  if (v2 && angolo && !cubo && /cubo|box|multi/i.test(angolo.nome)) {
    cubo = angolo
    angolo = null
  }
  const giunto: Giunto = o.giunto === 'angolo' || o.giunto === 'cubo' ? o.giunto : v2 && angolo && !cubo ? 'angolo' : 'cubo'
  const serie = simbolo === 'americana' || simbolo === 'torre' ? leggiSerieVoce(o.serie) : null
  const voce: Voce = {
    id,
    sigla: str(o.sigla).slice(0, 6) || FAMIGLIE[famiglia].prefisso,
    nome: str(o.nome) || d.nome,
    famiglia,
    simbolo,
    colore: typeof o.colore === 'string' && /^#[0-9a-f]{6}$/i.test(o.colore) ? o.colore : COLORI[0],
    articolo: articoloRif(o.articolo),
    larghezza,
    profondita: positivo(o.profondita, d.profondita),
    alto: positivo(o.alto, d.alto),
    pezzi,
    angolo,
    cubo,
    giunto,
    braccio: Math.min(5, Math.max(0, num(o.braccio, 0.5))),
    campata: Math.min(100, positivo(o.campata, campataPredefinita(larghezza), 0.5)),
    base: articoloRif(o.base),
    sleeve: articoloRif(o.sleeve),
    top: articoloRif(o.top),
    altezzaMin: Math.max(0, num(o.altezzaMin, 0)),
    altezzaMax: Math.max(0, num(o.altezzaMax, 0)),
    portata: Math.max(0, num(o.portata, 0)),
    accessori,
  }
  return serie ? conSerie(voce, serie) : voce
}

/** Campata massima predefinita (prudente): 6 m per le americane fino a 30 cm, 8 m per quelle più grandi */
export const campataPredefinita = (sezione: number) => (sezione >= 0.35 ? 8 : 6)

/** Tipo «Torre» ricavato da un'americana della versione 2 (le sue torri erano i suoi pezzi più la base) */
const TORRI_V2 = '-torri'

/** Lunghezze di pezzi salvate: solo numeri sensati, altrimenti null */
const lunghezze = (v: unknown): number[] | null => (Array.isArray(v) && v.length <= 200 && v.every((x) => typeof x === 'number' && x > 0 && x <= 50) ? (v as number[]) : null)

/** Nodo di una struttura, con la sua altezza e il suo giunto se è stato scelto (dalla versione 7) */
function nodo(v: unknown): Nodo | null {
  const piano = punto(v)
  const z = piano && num((v as Record<string, unknown>).z, 0)
  const p: Nodo | null = piano && (z ? { ...piano, z } : piano)
  const g = p && (v as Record<string, unknown>).giunto
  if (!p || !g || typeof g !== 'object') return p
  const { pezzo, vecchio, gradi } = g as Record<string, unknown>
  if (str(pezzo)) return { ...p, giunto: { pezzo: str(pezzo) } }
  if ((vecchio === 'cubo' || vecchio === 'angolo') && Array.isArray(gradi) && gradi.every((x) => typeof x === 'number' && Number.isFinite(x))) return { ...p, giunto: { vecchio, gradi: gradi as number[] } }
  return p
}

function leggiStruttura(o: Record<string, unknown>, base: Comune): Struttura | null {
  const voce = str(o.voce)
  if (!voce) return null
  const nodi = (Array.isArray(o.nodi) ? o.nodi : []).map(nodo)
  if (nodi.some((p) => !p)) return null
  const lati = (Array.isArray(o.lati) ? o.lati : []).flatMap((v): Lato[] => {
    if (!v || typeof v !== 'object') return []
    const l = v as Record<string, unknown>
    const a = num(l.a, -1)
    const b = num(l.b, -1)
    const ok = (i: number) => Number.isInteger(i) && i >= 0 && i < nodi.length
    if (!ok(a) || !ok(b) || a === b) return []
    // pezzi scelti dal modello (dalla versione 4): solo numeri sensati, altrimenti si ricompone
    const pezzi = lunghezze(l.pezzi)
    const giro = ((num(l.giro, 0) % 360) + 360) % 360
    const curva = num(l.curva, 0)
    const piano = curva ? ((((num(l.piano, 0) + 180) % 360) + 360) % 360) - 180 : 0
    return [{ a, b, curva, ...(pezzi ? { pezzi } : {}), ...(giro ? { giro } : {}), ...(piano ? { piano } : {}) }]
  })
  if (!lati.length) return null
  const sostegni = (Array.isArray(o.sostegni) ? o.sostegni : []).flatMap((v): Sostegno[] => {
    if (!v || typeof v !== 'object') return []
    const x = v as Record<string, unknown>
    const lato = num(x.lato, -1)
    if (!str(x.voce) || !Number.isInteger(lato) || lato < 0 || lato >= lati.length) return []
    return [{ id: str(x.id) || nuovoId(), voce: str(x.voce), numero: Math.max(0, Math.round(num(x.numero, 0))), lato, t: Math.min(1, Math.max(0, num(x.t, 0))) }]
  })
  // pezzi scelti per le torri (dalla versione 5)
  const torri: Record<string, number[]> = {}
  if (o.torri && typeof o.torri === 'object' && !Array.isArray(o.torri)) {
    for (const [id, v] of Object.entries(o.torri as Record<string, unknown>)) {
      const p = lunghezze(v)
      if (p?.length) torri[id] = p
    }
  }
  let modello: ModelloStruttura | null = null
  if (o.modello && typeof o.modello === 'object') {
    const m = o.modello as Record<string, unknown>
    const centro = punto(m.centro)
    const misure: Record<string, number> = {}
    if (m.misure && typeof m.misure === 'object') {
      for (const [k, v] of Object.entries(m.misure as Record<string, unknown>)) if (typeof v === 'number' && Number.isFinite(v)) misure[k] = v
    }
    if (str(m.forma) && centro) modello = { forma: str(m.forma), misure, centro, rotazione: num(m.rotazione, 0) }
  }
  return {
    ...base,
    livello: 'allestimento',
    tipo: 'struttura',
    voce,
    nome: str(o.nome).slice(0, 60),
    quota: Math.max(0, num(o.quota, SIMBOLI.americana.quota)),
    nodi: nodi as Nodo[],
    lati,
    sostegni,
    ...(Object.keys(torri).length ? { torri } : {}),
    modello,
    bloccata: o.bloccata === true,
    nascosta: o.nascosta === true,
  }
}

/** Americana della versione 2 (spezzata con torri sì/no) → struttura */
function daAmericanaV2(o: Record<string, unknown>, base: Comune, punti: Punto[], chiusa: boolean): Struttura | null {
  const voce = str(o.voce)
  if (!voce) return null
  const n = punti.length
  const lati: Lato[] = Array.from({ length: chiusa ? n : n - 1 }, (_, i) => ({ a: i, b: (i + 1) % n, curva: 0 }))
  // una torre su ogni vertice: sul lato che parte da lì (l'ultimo vertice di una spezzata aperta: alla fine dell'ultimo lato)
  const sostegni: Sostegno[] =
    o.torri === true ? punti.map((_, i) => ({ id: nuovoId(), voce: voce + TORRI_V2, numero: 0, lato: i < lati.length ? i : lati.length - 1, t: i < lati.length ? 0 : 1 })) : []
  return {
    ...base,
    livello: 'allestimento',
    tipo: 'struttura',
    voce,
    nome: '',
    quota: Math.max(0, num(o.quota, SIMBOLI.americana.quota)),
    nodi: punti,
    lati,
    sostegni,
    modello: null,
    bloccata: false,
    nascosta: false,
  }
}

function leggiElemento(v: unknown): Elemento | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const base: Comune = { id: str(o.id) || nuovoId(), livello: 'ambiente', etichetta: str(o.etichetta), note: str(o.note) }
  if (o.tipo === 'struttura') return leggiStruttura(o, base)
  if (o.tipo === 'parete' || o.tipo === 'zona' || o.tipo === 'americana') {
    const punti = (Array.isArray(o.punti) ? o.punti : []).map(punto).filter((p): p is Punto => !!p)
    if (punti.length < 2) return null
    const chiusa = o.chiusa === true && punti.length > 2
    if (o.tipo === 'parete') return { ...base, tipo: 'parete', punti, chiusa, spessore: positivo(o.spessore, SPESSORE_PARETE), altezza: positivo(o.altezza, ALTEZZA_PARETE, 0.1) }
    if (o.tipo === 'americana') return daAmericanaV2(o, base, punti, chiusa)
    const genere = typeof o.genere === 'string' && o.genere in ZONE ? (o.genere as GenereZona) : 'area'
    return punti.length > 2 ? { ...base, tipo: 'zona', punti, genere } : null
  }
  if (o.tipo === 'quota') {
    const a = punto(o.a)
    const b = punto(o.b)
    return a && b ? { ...base, tipo: 'quota', a, b } : null
  }
  if (o.tipo === 'testo') {
    return base.etichetta ? { ...base, tipo: 'testo', x: num(o.x, 0), y: num(o.y, 0), altezza: Math.max(0.05, num(o.altezza, 0.5)), rotazione: num(o.rotazione, 0) } : null
  }
  if (o.tipo === 'apparecchio') {
    if (!str(o.voce)) return null
    const pezzi = lunghezze(o.pezzi)
    return {
      ...base,
      livello: 'allestimento',
      tipo: 'apparecchio',
      voce: str(o.voce),
      numero: Math.max(1, Math.round(num(o.numero, 1))),
      x: num(o.x, 0),
      y: num(o.y, 0),
      rotazione: num(o.rotazione, 0),
      larghezza: positivo(o.larghezza, 0.5),
      profondita: positivo(o.profondita, 0.5),
      alto: positivo(o.alto, 0.5),
      quota: Math.max(0, num(o.quota, 0)),
      quantita: Math.min(999, Math.max(1, Math.round(num(o.quantita, 1)))),
      ...(pezzi ? { pezzi } : {}),
    }
  }
  if (typeof o.tipo === 'string' && o.tipo in OGGETTI) {
    const t = o.tipo as TipoOggetto
    return {
      ...base,
      tipo: t,
      x: num(o.x, 0),
      y: num(o.y, 0),
      larghezza: Math.max(0.05, num(o.larghezza, OGGETTI[t].larghezza)),
      profondita: Math.max(0.05, num(o.profondita, OGGETTI[t].profondita)),
      rotazione: num(o.rotazione, 0),
      specchio: o.specchio === true,
      altezza: positivo(o.altezza, OGGETTI[t].altezza, 0.05),
      ...(t === 'ostacolo' && str(o.modello) ? { modello: str(o.modello).slice(0, 40) } : {}),
    }
  }
  return null
}

export function leggiDocumento(v: unknown): Documento {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  const elementi = (Array.isArray(o.elementi) ? o.elementi : []).map(leggiElemento).filter((e): e is Elemento => !!e)
  const voci: Voce[] = []
  for (const x of Array.isArray(o.voci) ? o.voci : []) {
    const voce = leggiVoce(x)
    if (voce && !voci.some((w) => w.id === voce.id)) voci.push(voce)
  }
  // le torri delle americane della versione 2 diventano un tipo «Torre» con i pezzi e la base dell'americana
  for (const e of elementi) {
    if (e.tipo !== 'struttura') continue
    for (const x of e.sostegni) {
      if (!x.voce.endsWith(TORRI_V2) || voci.some((w) => w.id === x.voce)) continue
      const am = voci.find((w) => w.id === x.voce.slice(0, -TORRI_V2.length))
      if (!am) continue
      const usate = new Set(voci.map((w) => w.sigla.toUpperCase()))
      let n = 1
      while (usate.has(`T${n}`)) n++
      const colori = new Set(voci.map((w) => w.colore.toLowerCase()))
      const torre = leggiVoce({
        id: x.voce,
        sigla: `T${n}`,
        nome: `Torre ${am.nome}`,
        famiglia: 'struttura',
        simbolo: 'torre',
        colore: COLORI.find((c) => !colori.has(c)) ?? am.colore,
        larghezza: am.larghezza,
        profondita: am.larghezza,
        alto: am.larghezza,
        pezzi: am.pezzi.filter((p) => p.raggio === 0),
        base: am.base,
        giunto: 'cubo',
      })
      if (torre) voci.push(torre)
    }
  }
  // un elemento senza il suo tipo non si perde: gli si ricrea un tipo generico
  const manca = (id: string, famiglia: Famiglia, simbolo: Simbolo) => {
    if (voci.some((w) => w.id === id)) return
    const voce = leggiVoce({ id, famiglia, simbolo, sigla: '?', nome: 'Tipo mancante', colore: '#475569' })
    if (voce) voci.push(voce)
  }
  for (const e of elementi) {
    if (e.tipo === 'apparecchio') manca(e.voce, 'altro', 'generico')
    if (e.tipo === 'struttura') {
      manca(e.voce, 'struttura', 'americana')
      for (const x of e.sostegni) manca(x.voce, 'struttura', 'torre')
    }
  }
  // i pezzi li hanno solo le torri in piedi da sole
  for (let i = 0; i < elementi.length; i++) {
    const e = elementi[i]
    if (e.tipo !== 'apparecchio') continue
    const torre = voci.find((w) => w.id === e.voce)?.simbolo === 'torre'
    if (torre === !!e.pezzi) continue
    const { pezzi: _via, ...resto } = e
    elementi[i] = torre ? { ...resto, pezzi: [] } : resto
  }
  // strutture senza nome (dalla versione 2): «Ring 1», «Americana 1»…; sostegni senza numero: il primo libero del tipo
  const nomi = new Set(elementi.flatMap((e) => (e.tipo === 'struttura' && e.nome ? [e.nome] : [])))
  const numeri = new Map<string, number>()
  for (const e of elementi) if (e.tipo === 'struttura') for (const x of e.sostegni) numeri.set(x.voce, Math.max(numeri.get(x.voce) ?? 0, x.numero))
  for (let i = 0; i < elementi.length; i++) {
    const e = elementi[i]
    if (e.tipo !== 'struttura') continue
    let nome = e.nome
    if (!nome) {
      const radice = e.lati.length >= e.nodi.length ? 'Ring' : 'Americana'
      let n = 1
      while (nomi.has(`${radice} ${n}`)) n++
      nome = `${radice} ${n}`
      nomi.add(nome)
    }
    const sostegni = e.sostegni.map((x) => {
      if (x.numero > 0) return x
      const n = (numeri.get(x.voce) ?? 0) + 1
      numeri.set(x.voce, n)
      return { ...x, numero: n }
    })
    elementi[i] = { ...e, nome, sostegni }
  }
  let sfondo: Sfondo | null = null
  if (o.sfondo && typeof o.sfondo === 'object') {
    const s = o.sfondo as Record<string, unknown>
    const larghezzaPx = num(s.larghezzaPx, 0)
    const altezzaPx = num(s.altezzaPx, 0)
    const metriPerPixel = num(s.metriPerPixel, 0)
    if (larghezzaPx > 0 && altezzaPx > 0 && metriPerPixel > 0) {
      sfondo = {
        x: num(s.x, 0),
        y: num(s.y, 0),
        metriPerPixel,
        larghezzaPx,
        altezzaPx,
        opacita: Math.min(1, Math.max(0.1, num(s.opacita, 0.6))),
        visibile: s.visibile !== false,
      }
    }
  }
  return { versione: VERSIONE_DOCUMENTO, elementi, voci, sfondo, scalaVerificata: o.scalaVerificata === true }
}

/** Versione scritta nel JSON salvato (1 se manca): oltre VERSIONE_DOCUMENTO l'app non deve modificarlo */
export function versioneSalvata(v: unknown): number {
  const n = v && typeof v === 'object' ? (v as Record<string, unknown>).versione : undefined
  return typeof n === 'number' && Number.isFinite(n) ? Math.floor(n) : 1
}
