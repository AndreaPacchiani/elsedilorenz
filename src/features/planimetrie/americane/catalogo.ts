import type { ArticoloRif, Voce } from '../modello'
import { gradiTra, per, piu, versore, vettoriale, type V3 } from './spazio'
import f33 from './serie/gt-f33.json'
import f34 from './serie/gt-f34.json'
import s36r from './serie/prolyte-s36r.json'

/**
 * Catalogo delle americane: solo DATI. Un'americana o un angolo nuovo si
 * aggiunge scrivendo una serie (file in «serie/») o un pezzo, senza toccare il
 * codice: la scelta dei giunti, le misure, i disegni e il materiale leggono
 * tutti da qui. Misure in metri; una misura che non si sa resta «da completare»,
 * non si inventa.
 */

export type Corrente = { x: number; y: number; diametro: number; spessore: number }
/**
 * Sezione vista guardando lungo l'americana: x a destra, y in su, origine
 * sull'asse. I correnti dicono tutto (quanti, dove): da loro si capisce anche
 * in quanti modi un pezzo si può girare.
 */
export type Sezione = {
  forma: 'piatta' | 'triangolare' | 'quadrata' | 'rettangolare' | 'tubo' | 'libera'
  larghezza: number
  altezza: number
  correnti: Corrente[]
  diagonali: { schema: 'zigzag' | 'croce' | 'pioli' | 'nessuna'; diametro: number; spessore: number } | null
  /** tipo di giunzione (spinotto): due pezzi si uniscono solo se è lo stesso */
  connessione: string
}

export type Stato = 'verificato' | 'calcolato' | 'da completare'
export type TipoPezzo = 'dritto' | 'curvo' | 'angolo' | 'cubo' | 'cerniera' | 'base' | 'testa' | 'manicotto' | 'pre-rig' | 'pieghevole'

/**
 * Dove un pezzo si collega (come i «Magnet» di GDTF): punto, direzione verso il
 * pezzo che si attacca, e da che parte guarda il «su» della sezione. L'origine
 * del pezzo è il nodo: dove si incontrano gli assi dei lati.
 */
export type Attacco = { p: V3; d: V3; su: V3 }

export type PezzoCatalogo = {
  id: string
  tipo: TipoPezzo
  codice: string
  nome: string
  /** kg (null = non si sa) */
  peso: number | null
  /** dritto: metri */
  lunghezza?: number
  /** curvo: raggio sull'asse e gradi */
  raggio?: number
  angolo?: number
  /** angolo, cubo: dove si collega */
  attacchi?: Attacco[]
  /** cerniera: gradi che fa e metri dal perno all'attacco */
  apertura?: { da: number; a: number; braccio: number }
  fonte?: string
  stato?: Stato
  nota?: string
}

export type Serie = {
  id: string
  produttore: string
  serie: string
  sezione: Sezione
  fonte: string
  stato: Stato
  manca?: string
  pezzi: PezzoCatalogo[]
}

/**
 * Serie usata da un tipo della legenda: una copia dei dati, così il disegno non
 * cambia se il catalogo cambia e si apre anche senza rete. «articoli» = a quale
 * articolo del magazzino corrisponde ogni pezzo.
 */
export type SerieVoce = { id: string; nome: string; sezione: Sezione; pezzi: PezzoCatalogo[]; articoli: Record<string, ArticoloRif>; /** dritti e curvi da usare anche se in magazzino non ci sono */ scelti?: string[] }

// ---------------------------------------------------------------------
// Lettura: dal file o dal disegno salvato, quello che non torna si scarta
// ---------------------------------------------------------------------

const eOggetto = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const testo = (v: unknown, d = '') => (typeof v === 'string' ? v.slice(0, 200) : d)
const numero = (v: unknown, min: number, max: number): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : null)
const TIPI: readonly TipoPezzo[] = ['dritto', 'curvo', 'angolo', 'cubo', 'cerniera', 'base', 'testa', 'manicotto', 'pre-rig', 'pieghevole']
const FORME_SEZIONE: readonly Sezione['forma'][] = ['piatta', 'triangolare', 'quadrata', 'rettangolare', 'tubo', 'libera']
const STATI: readonly Stato[] = ['verificato', 'calcolato', 'da completare']
const SCHEMI = ['zigzag', 'croce', 'pioli', 'nessuna'] as const

function leggiV3(v: unknown): V3 | null {
  if (!Array.isArray(v) || v.length !== 3) return null
  const n = v.map((x) => numero(x, -20, 20))
  return n.every((x) => x !== null) ? (n as unknown as V3) : null
}

function leggiAttacco(v: unknown): Attacco | null {
  if (!eOggetto(v)) return null
  const p = leggiV3(v.p)
  const d = leggiV3(v.d)
  const su = leggiV3(v.su)
  if (!p || !d || !su) return null
  const u = versore(d)
  const lato = vettoriale(u, su)
  if (Math.hypot(...d) < 0.5 || Math.hypot(...lato) < 0.1) return null
  // «su» sempre a squadra con la direzione, anche se è scritto arrotondato
  return { p, d: u, su: vettoriale(versore(lato), u) }
}

export function leggiPezzo(v: unknown): PezzoCatalogo | null {
  if (!eOggetto(v)) return null
  const tipo = TIPI.find((t) => t === v.tipo)
  const id = testo(v.id)
  if (!id || !tipo) return null
  const attacchi = Array.isArray(v.attacchi) ? v.attacchi.flatMap((a) => leggiAttacco(a) ?? []) : []
  const lunghezza = numero(v.lunghezza, 0.01, 50)
  const raggio = numero(v.raggio, 0.1, 500)
  const angolo = numero(v.angolo, 0.1, 360)
  let apertura: PezzoCatalogo['apertura']
  if (eOggetto(v.apertura)) {
    const da = numero(v.apertura.da, 0, 360)
    const a = numero(v.apertura.a, 0, 360)
    const braccio = numero(v.apertura.braccio, 0, 5)
    if (da !== null && a !== null && braccio !== null && a >= da) apertura = { da, a, braccio }
  }
  if (tipo === 'dritto' && lunghezza === null) return null
  if (tipo === 'curvo' && (raggio === null || angolo === null)) return null
  const stato = STATI.find((s) => s === v.stato)
  return {
    id,
    tipo,
    codice: testo(v.codice),
    nome: testo(v.nome) || testo(v.codice) || 'Pezzo',
    peso: numero(v.peso, 0, 5000),
    ...(lunghezza !== null ? { lunghezza } : {}),
    ...(raggio !== null ? { raggio } : {}),
    ...(angolo !== null ? { angolo } : {}),
    ...(attacchi.length ? { attacchi } : {}),
    ...(apertura ? { apertura } : {}),
    ...(testo(v.fonte) ? { fonte: testo(v.fonte) } : {}),
    ...(stato ? { stato } : {}),
    ...(testo(v.nota) ? { nota: testo(v.nota) } : {}),
  }
}

export function leggiSezione(v: unknown): Sezione | null {
  if (!eOggetto(v)) return null
  const correnti = (Array.isArray(v.correnti) ? v.correnti : []).flatMap((c): Corrente[] => {
    if (!eOggetto(c)) return []
    const x = numero(c.x, -3, 3)
    const y = numero(c.y, -3, 3)
    const diametro = numero(c.diametro, 0.005, 0.5)
    return x === null || y === null || diametro === null ? [] : [{ x, y, diametro, spessore: numero(c.spessore, 0, 0.1) ?? 0 }]
  })
  const larghezza = numero(v.larghezza, 0.01, 5)
  const altezza = numero(v.altezza, 0.01, 5)
  if (!correnti.length || correnti.length > 12 || larghezza === null || altezza === null) return null
  const g = eOggetto(v.diagonali) ? v.diagonali : null
  return {
    forma: FORME_SEZIONE.find((f) => f === v.forma) ?? 'libera',
    larghezza,
    altezza,
    correnti,
    diagonali: g ? { schema: SCHEMI.find((s) => s === g.schema) ?? 'zigzag', diametro: numero(g.diametro, 0.002, 0.2) ?? 0.02, spessore: numero(g.spessore, 0, 0.05) ?? 0 } : null,
    connessione: testo(v.connessione),
  }
}

export function leggiSerie(v: unknown): Serie | null {
  if (!eOggetto(v)) return null
  const sezione = leggiSezione(v.sezione)
  const id = testo(v.id)
  if (!sezione || !id) return null
  const pezzi = (Array.isArray(v.pezzi) ? v.pezzi : []).flatMap((p) => leggiPezzo(p) ?? [])
  return { id, produttore: testo(v.produttore), serie: testo(v.serie), sezione, fonte: testo(v.fonte), stato: STATI.find((s) => s === v.stato) ?? 'da completare', ...(testo(v.manca) ? { manca: testo(v.manca) } : {}), pezzi }
}

const rif = (v: unknown): ArticoloRif | null => (eOggetto(v) && testo(v.id) ? { id: testo(v.id), nome: testo(v.nome) || 'Articolo', codice: testo(v.codice) } : null)

export function leggiSerieVoce(v: unknown): SerieVoce | null {
  if (!eOggetto(v)) return null
  const sezione = leggiSezione(v.sezione)
  const id = testo(v.id)
  if (!sezione || !id) return null
  const articoli: Record<string, ArticoloRif> = {}
  if (eOggetto(v.articoli)) {
    for (const [k, a] of Object.entries(v.articoli)) {
      const r = rif(a)
      if (r) articoli[k] = r
    }
  }
  const scelti = (Array.isArray(v.scelti) ? v.scelti : []).slice(0, 500).flatMap((x) => testo(x) || [])
  return { id, nome: testo(v.nome) || id, sezione, ...(scelti.length ? { scelti } : {}), pezzi: (Array.isArray(v.pezzi) ? v.pezzi : []).slice(0, 500).flatMap((p) => leggiPezzo(p) ?? []), articoli }
}

/** Le serie che l'app conosce, dai file dei dati */
export const SERIE: readonly Serie[] = [f34, f33, s36r].flatMap((s) => leggiSerie(s) ?? [])

export const nomeSerie = (s: Pick<Serie, 'produttore' | 'serie'>) => `${s.produttore} ${s.serie}`.trim()

// ---------------------------------------------------------------------
// Dal tipo della legenda ai suoi pezzi
// ---------------------------------------------------------------------

/** Metri sull'asse di un pezzo dritto o curvo */
export const lunghezzaPezzo = (p: PezzoCatalogo) => (p.tipo === 'curvo' ? Math.round((((p.raggio ?? 0) * (p.angolo ?? 0) * Math.PI) / 180) * 1000) / 1000 : (p.lunghezza ?? 0))

const CATALOGO = 'catalogo:'
/** Pezzo del catalogo non ancora collegato al magazzino: si conta lo stesso, con il suo codice */
export const rifCatalogo = (s: Pick<SerieVoce, 'nome'>, p: PezzoCatalogo): ArticoloRif => ({ id: CATALOGO + p.id, nome: `${s.nome} – ${p.nome}`, codice: p.codice })
/** L'articolo è un pezzo del catalogo, non una cosa del magazzino */
export const soloCatalogo = (articolo: string) => articolo.startsWith(CATALOGO)

/** Articolo di un pezzo: quello del magazzino, o il pezzo stesso */
export const articoloDi = (s: SerieVoce, p: PezzoCatalogo): ArticoloRif | null => s.articoli[p.id] ?? (s.id === SERIE_MISURE ? null : rifCatalogo(s, p))

/** Serie ricavata dalle misure scritte a mano nel tipo (i disegni di prima, o un'americana senza catalogo) */
const SERIE_MISURE = 'misure'
export const eDaMisure = (s: SerieVoce) => s.id === SERIE_MISURE

/** Sezione quadrata di lato L: tubi da 50 mm, più sottili se è piccola */
export function sezioneQuadrata(L: number): Sezione {
  const diametro = Math.min(0.05, L * 0.2)
  const h = (L - diametro) / 2
  return {
    forma: 'quadrata',
    larghezza: L,
    altezza: L,
    correnti: [
      [h, h],
      [-h, h],
      [-h, -h],
      [h, -h],
    ].map(([x, y]) => ({ x, y, diametro, spessore: 0.002 })),
    diagonali: { schema: 'zigzag', diametro: diametro * 0.4, spessore: 0.002 },
    connessione: 'uguale',
  }
}

/** Le sei facce di un cubo componibile, a «k» metri dal centro */
export const facceCubo = (k: number): Attacco[] =>
  (
    [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, -1, 0],
      [0, 0, 1],
      [0, 0, -1],
    ] as V3[]
  ).map((d) => ({ p: per(d, k), d, su: d[2] ? [1, 0, 0] : [0, 0, 1] }))

/** Angolo a 2 vie in piano di «g» gradi, con due bracci lunghi «braccio» dal nodo */
export function attacchiAngolo(g: number, braccio: number): Attacco[] {
  const r = (g * Math.PI) / 180
  const d: V3 = [Math.cos(r), Math.sin(r), 0]
  return [
    { p: [braccio, 0, 0], d: [1, 0, 0], su: [0, 0, 1] },
    { p: per(d, braccio), d, su: [0, 0, 1] },
  ]
}

const ricavate = new WeakMap<Voce, SerieVoce>()

/**
 * La serie di un tipo: quella scelta dal catalogo o, per i tipi fatti con le
 * misure scritte a mano, una ricavata da quelle (sezione quadrata, un cubo
 * grande quanto la sezione, un angolo a 90° con il suo braccio): così il resto
 * dell'app ragiona in un modo solo e i disegni di prima restano identici.
 */
export function serieDi(voce: Voce): SerieVoce {
  if (voce.serie) return voce.serie
  let s = ricavate.get(voce)
  if (!s) {
    const pezzi: PezzoCatalogo[] = [{ id: 'cubo', tipo: 'cubo', codice: '', nome: 'Cubo', peso: null, attacchi: facceCubo(voce.larghezza / 2) }]
    const articoli: Record<string, ArticoloRif> = {}
    if (voce.cubo) articoli.cubo = voce.cubo
    if (voce.angolo || voce.giunto === 'angolo') {
      pezzi.push({ id: 'angolo', tipo: 'angolo', codice: '', nome: 'Angolo 2 vie 90°', peso: null, attacchi: attacchiAngolo(90, voce.braccio) })
      if (voce.angolo) articoli.angolo = voce.angolo
    }
    s = { id: SERIE_MISURE, nome: voce.nome, sezione: sezioneQuadrata(voce.larghezza), pezzi, articoli }
    ricavate.set(voce, s)
  }
  return s
}

/** Gradi tra i due lati degli angoli a 2 vie che la serie ha */
export const angoliSerie = (voce: Voce): number[] => [...new Set(serieDi(voce).pezzi.flatMap((p) => (p.tipo === 'angolo' && p.attacchi?.length === 2 ? [Math.round(gradiTra(p.attacchi[0].d, p.attacchi[1].d))] : [])))]

/** Il cubo componibile della serie, se c'è */
export const cuboDi = (s: SerieVoce): PezzoCatalogo | null => s.pezzi.find((p) => p.tipo === 'cubo' && !!p.attacchi) ?? null
/** Quanto è largo il cubo, da faccia a faccia */
export function largoCubo(voce: Voce): number {
  const c = cuboDi(serieDi(voce))
  return c?.attacchi ? 2 * Math.max(...c.attacchi.map((a) => Math.hypot(...a.p))) : voce.larghezza
}

/** Posizione dei correnti attorno a un asse: d = direzione, su = il «su» della sezione */
export function correntiIn(sez: Sezione, d: V3, su: V3): V3[] {
  const destra = vettoriale(d, su)
  return sez.correnti.map((c) => piu(per(destra, c.x), per(su, c.y)))
}

/**
 * Tiene in pari i campi «di sempre» del tipo (pezzi, larghezza, altezza, cubo,
 * angolo) con la serie scelta: chi li legge non deve sapere del catalogo.
 */
export function conSerie(voce: Voce, serie: SerieVoce): Voce {
  const pezzi = serie.pezzi
    .filter((p) => p.tipo === 'dritto' || p.tipo === 'curvo')
    .map((p) => ({ articolo: articoloDi(serie, p)!, lunghezza: lunghezzaPezzo(p), raggio: p.tipo === 'curvo' ? (p.raggio ?? 0) : 0 }))
    .sort((a, b) => a.raggio - b.raggio || b.lunghezza - a.lunghezza)
  const cubo = cuboDi(serie)
  const angolo = serie.pezzi.find((p) => p.tipo === 'angolo' && p.attacchi?.length === 2 && serie.articoli[p.id]) ?? serie.pezzi.find((p) => p.tipo === 'angolo' && p.attacchi?.length === 2)
  return {
    ...voce,
    serie,
    pezzi: voce.simbolo === 'torre' ? pezzi.filter((p) => p.raggio === 0) : pezzi,
    larghezza: serie.sezione.larghezza,
    profondita: serie.sezione.larghezza,
    alto: serie.sezione.altezza,
    cubo: cubo ? articoloDi(serie, cubo) : null,
    angolo: angolo ? articoloDi(serie, angolo) : null,
  }
}

const eStandard = (L: number) => Math.abs(L * 2 - Math.round(L * 2)) < 1e-6

/**
 * Copia di una serie per un tipo: gli angoli tutti; dei dritti e dei curvi
 * quelli collegati al magazzino o scelti apposta («scelti») e, se non ce ne
 * sono, i dritti ogni mezzo metro fino a 3 m (quelli fuori misura si usano solo
 * se uno li vuole davvero).
 */
export function serieVoce(s: Serie, articoli: Record<string, ArticoloRif> = {}, scelti: readonly string[] = []): SerieVoce {
  const extra = new Set(scelti)
  const dritti = s.pezzi.filter((p) => p.tipo === 'dritto')
  const miei = dritti.filter((p) => articoli[p.id] || extra.has(p.id))
  const usati = new Set((miei.length ? miei : dritti.filter((p) => eStandard(p.lunghezza!) && p.lunghezza! <= 3)).map((p) => p.id))
  const pezzi = s.pezzi.filter((p) => (p.tipo === 'dritto' ? usati.has(p.id) : p.tipo === 'curvo' ? !!articoli[p.id] || extra.has(p.id) || (!extra.size && !Object.keys(articoli).length) : true))
  const ids = new Set(pezzi.map((p) => p.id))
  const tenuti = scelti.filter((x) => ids.has(x) && !articoli[x])
  return { id: s.id, nome: nomeSerie(s), sezione: s.sezione, pezzi, ...(tenuti.length ? { scelti: tenuti } : {}), articoli: Object.fromEntries(Object.entries(articoli).filter(([k]) => ids.has(k))) }
}
