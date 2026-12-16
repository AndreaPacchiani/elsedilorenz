/**
 * Oggetti da evento: veicoli, transenne, sedute, servizi. Sulla pianta sono
 * «ostacoli» con un modello (Oggetto.modello). Qui ci sono le misure vere e il
 * simbolo visto dall'alto; le forme 3D stanno in arredi3d.ts.
 * Niente React e niente three.js. Misure in metri; il fronte guarda +y.
 */

export type GruppoArredi = 'veicoli' | 'barriere' | 'pubblico' | 'servizi' | 'persone' | 'musica'
/**
 * Come si allarga:
 *  - fisso: ha le sue misure (un'auto non si stira);
 *  - riga: pezzi uguali uno di fianco all'altro (transenne): allargando se ne aggiungono;
 *  - blocco: pezzi uguali in righe e colonne (sedie);
 *  - libero: si fa grande quanto serve (tendone).
 */
export type UsoArredo = 'fisso' | 'riga' | 'blocco' | 'libero'

export type Arredo = {
  nome: string
  plurale: string
  gruppo: GruppoArredi
  uso: UsoArredo
  /** misure di un pezzo */
  larghezza: number
  profondita: number
  altezza: number
  /** quanti pezzi mettere con un tocco solo [in larghezza, in profondità] */
  inizio?: [number, number]
  /** tetto su pali: sta sotto agli altri simboli, così quello che copre si vede e si tocca */
  copertura?: boolean
  /** quante figure diverse si mescolano (la folla) */
  varianti?: number
  /** nasce girato di tanti gradi: il pubblico guarda verso l'alto del foglio, dove di solito c'è il palco */
  gira?: number
}

export const GRUPPI_ARREDI: Record<GruppoArredi, string> = {
  barriere: 'Transenne e barriere',
  veicoli: 'Veicoli',
  pubblico: 'Pubblico e tavoli',
  servizi: 'Servizi e coperture',
  persone: 'Persone e musicisti',
  musica: 'Strumenti musicali',
}

const CATALOGO = {
  transenna: { nome: 'Transenna', plurale: 'transenne', gruppo: 'barriere', uso: 'riga', larghezza: 2.5, profondita: 0.5, altezza: 1.1 },
  antipanico: { nome: 'Transenna antipanico', plurale: 'transenne antipanico', gruppo: 'barriere', uso: 'riga', larghezza: 1, profondita: 1.2, altezza: 1.2 },
  recinzione: { nome: 'Recinzione da cantiere', plurale: 'pannelli', gruppo: 'barriere', uso: 'riga', larghezza: 3.5, profondita: 0.5, altezza: 2 },
  jersey: { nome: 'New jersey', plurale: 'new jersey', gruppo: 'barriere', uso: 'riga', larghezza: 2, profondita: 0.5, altezza: 0.8 },
  tendinastro: { nome: 'Colonnine con nastro', plurale: 'tratti di nastro', gruppo: 'barriere', uso: 'riga', larghezza: 2, profondita: 0.35, altezza: 1 },
  passacavi: { nome: 'Passacavi', plurale: 'passacavi', gruppo: 'barriere', uso: 'riga', larghezza: 0.9, profondita: 0.5, altezza: 0.06 },
  cono: { nome: 'Cono', plurale: 'coni', gruppo: 'barriere', uso: 'fisso', larghezza: 0.35, profondita: 0.35, altezza: 0.5 },

  auto: { nome: 'Auto', plurale: 'auto', gruppo: 'veicoli', uso: 'fisso', larghezza: 2, profondita: 4.6, altezza: 1.46 },
  suv: { nome: 'SUV', plurale: 'SUV', gruppo: 'veicoli', uso: 'fisso', larghezza: 2.1, profondita: 4.7, altezza: 1.75 },
  sportiva: { nome: 'Auto sportiva', plurale: 'auto sportive', gruppo: 'veicoli', uso: 'fisso', larghezza: 2.05, profondita: 4.5, altezza: 1.28 },
  limousine: { nome: 'Limousine', plurale: 'limousine', gruppo: 'veicoli', uso: 'fisso', larghezza: 2.1, profondita: 8.5, altezza: 1.5 },
  pickup: { nome: 'Pick-up', plurale: 'pick-up', gruppo: 'veicoli', uso: 'fisso', larghezza: 2.1, profondita: 5.3, altezza: 1.82 },
  furgone: { nome: 'Furgone', plurale: 'furgoni', gruppo: 'veicoli', uso: 'fisso', larghezza: 2.35, profondita: 5.9, altezza: 2.5 },
  camion: { nome: 'Camion', plurale: 'camion', gruppo: 'veicoli', uso: 'fisso', larghezza: 2.85, profondita: 9, altezza: 3.7 },
  bilico: { nome: 'Bilico', plurale: 'bilici', gruppo: 'veicoli', uso: 'fisso', larghezza: 2.9, profondita: 16.5, altezza: 4 },
  bus: { nome: 'Autobus', plurale: 'autobus', gruppo: 'veicoli', uso: 'fisso', larghezza: 2.95, profondita: 12, altezza: 3.4 },
  ambulanza: { nome: 'Ambulanza', plurale: 'ambulanze', gruppo: 'veicoli', uso: 'fisso', larghezza: 2.35, profondita: 6, altezza: 2.7 },
  pompieri: { nome: 'Vigili del fuoco', plurale: 'mezzi dei vigili del fuoco', gruppo: 'veicoli', uso: 'fisso', larghezza: 2.85, profondita: 8.6, altezza: 3.3 },
  muletto: { nome: 'Muletto', plurale: 'muletti', gruppo: 'veicoli', uso: 'fisso', larghezza: 1.2, profondita: 3.6, altezza: 2.15 },
  foodtruck: { nome: 'Food truck', plurale: 'food truck', gruppo: 'veicoli', uso: 'fisso', larghezza: 5, profondita: 2.3, altezza: 2.7 },

  sedie: { nome: 'Sedie in fila', plurale: 'sedie', gruppo: 'pubblico', uso: 'blocco', larghezza: 0.5, profondita: 0.9, altezza: 0.85, inizio: [10, 5], gira: 180 },
  tribuna: { nome: 'Tribuna', plurale: 'posti', gruppo: 'pubblico', uso: 'blocco', larghezza: 0.5, profondita: 0.8, altezza: 0.4, inizio: [12, 5], gira: 180 },
  tondo: { nome: 'Tavolo tondo con 8 sedie', plurale: 'tavoli', gruppo: 'pubblico', uso: 'blocco', larghezza: 3, profondita: 3, altezza: 0.75, inizio: [1, 1] },
  tavolo: { nome: 'Tavolo', plurale: 'tavoli', gruppo: 'pubblico', uso: 'riga', larghezza: 2, profondita: 0.8, altezza: 0.75 },
  birreria: { nome: 'Tavolo con panche', plurale: 'tavoli con panche', gruppo: 'pubblico', uso: 'blocco', larghezza: 2.5, profondita: 1.9, altezza: 0.77, inizio: [1, 1] },
  alto: { nome: 'Tavolino alto', plurale: 'tavolini', gruppo: 'pubblico', uso: 'fisso', larghezza: 0.7, profondita: 0.7, altezza: 1.1 },
  divano: { nome: 'Divano', plurale: 'divani', gruppo: 'pubblico', uso: 'fisso', larghezza: 2, profondita: 0.85, altezza: 0.75 },

  persona: { nome: 'Uomo', plurale: 'persone', gruppo: 'persone', uso: 'fisso', larghezza: 0.6, profondita: 0.4, altezza: 1.75 },
  donna: { nome: 'Donna', plurale: 'persone', gruppo: 'persone', uso: 'fisso', larghezza: 0.6, profondita: 0.4, altezza: 1.68 },
  bambino: { nome: 'Bambino', plurale: 'bambini', gruppo: 'persone', uso: 'fisso', larghezza: 0.4, profondita: 0.3, altezza: 1.2 },
  pubblico: { nome: 'Pubblico in piedi', plurale: 'persone', gruppo: 'persone', uso: 'blocco', inizio: [8, 4], varianti: 5, gira: 180, larghezza: 0.7, profondita: 0.7, altezza: 1.75 },
  seduta: { nome: 'Persone sedute', plurale: 'persone sedute', gruppo: 'persone', uso: 'blocco', inizio: [1, 1], varianti: 5, gira: 180, larghezza: 0.5, profondita: 0.9, altezza: 1.35 },
  carrozzina: { nome: 'Persona in carrozzina', plurale: 'persone in carrozzina', gruppo: 'persone', uso: 'fisso', larghezza: 0.65, profondita: 1.05, altezza: 1.4 },
  cantante: { nome: 'Cantante', plurale: 'cantanti', gruppo: 'persone', uso: 'fisso', larghezza: 0.9, profondita: 0.65, altezza: 1.75 },
  chitarrista: { nome: 'Chitarrista', plurale: 'chitarristi', gruppo: 'persone', uso: 'fisso', larghezza: 1.3, profondita: 0.6, altezza: 1.75 },
  bassista: { nome: 'Bassista', plurale: 'bassisti', gruppo: 'persone', uso: 'fisso', larghezza: 1.6, profondita: 0.6, altezza: 1.75 },
  batterista: { nome: 'Batterista con batteria', plurale: 'batteristi', gruppo: 'persone', uso: 'fisso', larghezza: 2, profondita: 1.8, altezza: 1.45 },
  tastierista: { nome: 'Tastierista con tastiera', plurale: 'tastieristi', gruppo: 'persone', uso: 'fisso', larghezza: 1.3, profondita: 1, altezza: 1.75 },
  dj: { nome: 'DJ con console', plurale: 'DJ', gruppo: 'persone', uso: 'fisso', larghezza: 1.8, profondita: 1.5, altezza: 1.8 },
  violinista: { nome: 'Violinista', plurale: 'violinisti', gruppo: 'persone', uso: 'fisso', larghezza: 0.8, profondita: 1.25, altezza: 1.75 },
  sassofonista: { nome: 'Sassofonista', plurale: 'sassofonisti', gruppo: 'persone', uso: 'fisso', larghezza: 0.65, profondita: 0.95, altezza: 1.75 },
  tecnico: { nome: 'Tecnico con casco', plurale: 'tecnici', gruppo: 'persone', uso: 'fisso', larghezza: 0.6, profondita: 0.4, altezza: 1.8 },
  sicurezza: { nome: 'Addetto alla sicurezza', plurale: 'addetti', gruppo: 'persone', uso: 'fisso', larghezza: 0.65, profondita: 0.45, altezza: 1.8 },
  cameriere: { nome: 'Cameriere', plurale: 'camerieri', gruppo: 'persone', uso: 'fisso', larghezza: 0.9, profondita: 0.85, altezza: 1.75 },

  batteria: { nome: 'Batteria', plurale: 'batterie', gruppo: 'musica', uso: 'fisso', larghezza: 2, profondita: 1.8, altezza: 1.3 },
  percussioni: { nome: 'Congas', plurale: 'congas', gruppo: 'musica', uso: 'fisso', larghezza: 0.75, profondita: 0.4, altezza: 0.82 },
  chitarra: { nome: 'Chitarra sul supporto', plurale: 'chitarre', gruppo: 'musica', uso: 'fisso', larghezza: 0.45, profondita: 0.45, altezza: 1.2 },
  basso: { nome: 'Basso sul supporto', plurale: 'bassi', gruppo: 'musica', uso: 'fisso', larghezza: 0.45, profondita: 0.45, altezza: 1.4 },
  ampli: { nome: 'Amplificatore per chitarra', plurale: 'amplificatori', gruppo: 'musica', uso: 'fisso', larghezza: 0.7, profondita: 0.3, altezza: 0.6 },
  cassabasso: { nome: 'Testata e cassa per basso', plurale: 'casse', gruppo: 'musica', uso: 'fisso', larghezza: 0.65, profondita: 0.45, altezza: 1.4 },
  tastiera: { nome: 'Tastiera', plurale: 'tastiere', gruppo: 'musica', uso: 'fisso', larghezza: 1.3, profondita: 0.4, altezza: 0.96 },
  console: { nome: 'Console DJ', plurale: 'console', gruppo: 'musica', uso: 'fisso', larghezza: 1.8, profondita: 0.8, altezza: 1.05 },
  piano: { nome: 'Pianoforte a coda', plurale: 'pianoforti', gruppo: 'musica', uso: 'fisso', larghezza: 1.55, profondita: 3.1, altezza: 1.8 },
  verticale: { nome: 'Pianoforte verticale', plurale: 'pianoforti', gruppo: 'musica', uso: 'fisso', larghezza: 1.5, profondita: 1.1, altezza: 1.22 },
  contrabbasso: { nome: 'Contrabbasso', plurale: 'contrabbassi', gruppo: 'musica', uso: 'fisso', larghezza: 0.75, profondita: 0.6, altezza: 2 },
  violoncello: { nome: 'Violoncello', plurale: 'violoncelli', gruppo: 'musica', uso: 'fisso', larghezza: 0.5, profondita: 0.55, altezza: 1.4 },
  sax: { nome: 'Sassofono', plurale: 'sassofoni', gruppo: 'musica', uso: 'fisso', larghezza: 0.4, profondita: 0.4, altezza: 0.85 },
  microfono: { nome: 'Asta con microfono', plurale: 'microfoni', gruppo: 'musica', uso: 'fisso', larghezza: 0.3, profondita: 0.3, altezza: 1.6 },
  leggio: { nome: 'Leggio', plurale: 'leggii', gruppo: 'musica', uso: 'fisso', larghezza: 0.5, profondita: 0.5, altezza: 1.4 },

  gazebo: { nome: 'Gazebo 3 × 3', plurale: 'gazebo', gruppo: 'servizi', uso: 'blocco', larghezza: 3, profondita: 3, altezza: 3.1, inizio: [1, 1], copertura: true },
  tendone: { nome: 'Tensostruttura', plurale: 'tensostrutture', gruppo: 'servizi', uso: 'libero', larghezza: 10, profondita: 15, altezza: 5, copertura: true },
  bancone: { nome: 'Bancone bar', plurale: 'metri di bancone', gruppo: 'servizi', uso: 'riga', larghezza: 1, profondita: 0.7, altezza: 1.1, inizio: [3, 1] },
  bagno: { nome: 'Bagno chimico', plurale: 'bagni', gruppo: 'servizi', uso: 'riga', larghezza: 1.15, profondita: 1.2, altezza: 2.3 },
  generatore: { nome: 'Generatore', plurale: 'generatori', gruppo: 'servizi', uso: 'fisso', larghezza: 3, profondita: 1.2, altezza: 1.75 },
  container: { nome: 'Container 20 piedi', plurale: 'container', gruppo: 'servizi', uso: 'fisso', larghezza: 6.06, profondita: 2.44, altezza: 2.59 },
  torrefaro: { nome: 'Torre faro', plurale: 'torri faro', gruppo: 'servizi', uso: 'fisso', larghezza: 2, profondita: 2, altezza: 7 },
  estintore: { nome: 'Estintore', plurale: 'estintori', gruppo: 'servizi', uso: 'fisso', larghezza: 0.3, profondita: 0.3, altezza: 0.95 },
  cestino: { nome: 'Bidone dei rifiuti', plurale: 'bidoni', gruppo: 'servizi', uso: 'riga', larghezza: 0.6, profondita: 0.7, altezza: 1.05 },
  pianta: { nome: 'Pianta in vaso', plurale: 'piante', gruppo: 'servizi', uso: 'riga', larghezza: 0.8, profondita: 0.8, altezza: 1.7 },
  siepe: { nome: 'Siepe', plurale: 'metri di siepe', gruppo: 'servizi', uso: 'riga', larghezza: 1, profondita: 0.5, altezza: 1.2, inizio: [2, 1] },
  albero: { nome: 'Albero', plurale: 'alberi', gruppo: 'servizi', uso: 'libero', larghezza: 4, profondita: 4, altezza: 6, copertura: true },
} satisfies Record<string, Arredo>

export type IdArredo = keyof typeof CATALOGO
export const ARREDI: Record<IdArredo, Arredo> = CATALOGO
export const ID_ARREDI = Object.keys(CATALOGO) as IdArredo[]

/** Il modello di un oggetto, se l'app lo conosce */
export const arredo = (o: { modello?: string }): (Arredo & { id: IdArredo }) | null => (o.modello && Object.hasOwn(CATALOGO, o.modello) ? { ...ARREDI[o.modello as IdArredo], id: o.modello as IdArredo } : null)

/** Quanti pezzi ci stanno in larghezza e in profondità */
export function pezziArredo(o: { modello?: string; larghezza: number; profondita: number }): [number, number] {
  const a = arredo(o)
  if (!a || a.uso === 'fisso' || a.uso === 'libero') return [1, 1]
  return [Math.max(1, Math.round(o.larghezza / a.larghezza)), a.uso === 'riga' ? 1 : Math.max(1, Math.round(o.profondita / a.profondita))]
}

const n2 = (n: number) => Math.round(n * 1000) / 1000

/** Misure giuste per il modello: pezzi interi in riga e in blocco, misure sue se è fisso */
export function misuraArredo(id: IdArredo, larghezza: number, profondita: number): { larghezza: number; profondita: number; altezza?: number } {
  const a = ARREDI[id]
  if (a.uso === 'fisso') return { larghezza: a.larghezza, profondita: a.profondita }
  if (a.uso === 'libero') return { larghezza: Math.max(0.5, larghezza), profondita: Math.max(0.5, profondita) }
  const [x, y] = pezziArredo({ modello: id, larghezza, profondita })
  return {
    larghezza: n2(x * a.larghezza),
    profondita: n2(y * a.profondita),
    // la tribuna sale di un gradone a ogni fila
    ...(id === 'tribuna' ? { altezza: n2(y * a.altezza) } : {}),
  }
}

/** Misure con un tocco solo */
export function misuraIniziale(id: IdArredo) {
  const a = ARREDI[id]
  const [x, y] = a.inizio ?? [1, 1]
  return { altezza: a.altezza, ...misuraArredo(id, a.larghezza * x, a.profondita * y) }
}

/** «12 transenne», «10 file da 20: 200 sedie» («» se è uno solo e fisso) */
export function testoPezzi(o: { modello?: string; larghezza: number; profondita: number }): string {
  const a = arredo(o)
  if (!a || a.uso === 'fisso' || a.uso === 'libero') return ''
  const [x, y] = pezziArredo(o)
  if (x * y === 1) return `1 ${a.nome.toLowerCase()}`
  if ((o.modello === 'sedie' || o.modello === 'tribuna') && y > 1) return `${y} file da ${x}: ${x * y} ${a.plurale}`
  return `${x * y} ${a.plurale}`
}

// ---------------------------------------------------------------------
// Simboli visti dall'alto
// ---------------------------------------------------------------------

/** Un livello del simbolo: tracciato SVG in metri. tinta = riempimento; tratto = spessore della linea (in pixel) */
export type Strato = { d: string; tinta?: string; opaco?: number; tratto?: number; colore?: string; tratteggio?: boolean }

const f = (n: number) => String(Math.round(n * 1000) / 1000)
const R = (x: number, y: number, w: number, h: number, r = 0): string => {
  const q = Math.min(r, w / 2, h / 2)
  return q <= 0
    ? `M${f(x)} ${f(y)}h${f(w)}v${f(h)}h${f(-w)}z`
    : `M${f(x + q)} ${f(y)}h${f(w - 2 * q)}a${f(q)} ${f(q)} 0 0 1 ${f(q)} ${f(q)}v${f(h - 2 * q)}a${f(q)} ${f(q)} 0 0 1 ${f(-q)} ${f(q)}h${f(-(w - 2 * q))}a${f(q)} ${f(q)} 0 0 1 ${f(-q)} ${f(-q)}v${f(-(h - 2 * q))}a${f(q)} ${f(q)} 0 0 1 ${f(q)} ${f(-q)}z`
}
const E = (cx: number, cy: number, rx: number, ry = rx): string => `M${f(cx - rx)} ${f(cy)}a${f(rx)} ${f(ry)} 0 1 0 ${f(2 * rx)} 0a${f(rx)} ${f(ry)} 0 1 0 ${f(-2 * rx)} 0z`
const L = (...p: number[]): string => {
  let d = ''
  for (let i = 0; i < p.length; i += 2) d += `${i ? 'L' : 'M'}${f(p[i])} ${f(p[i + 1])}`
  return d
}
const P = (...p: number[]): string => `${L(...p)}z`

const VETRO = '#64748b'
const LEGNO = '#e7d3b1'
const VERDE = '#86b97b'

/** Veicolo visto dall'alto: il muso è verso +y */
function veicolo(w: number, l: number, tinta: string, tipo: 'auto' | 'furgone' | 'cabina', extra: (x: number, y: number) => Strato[] = () => []) {
  return (x: number, y: number): Strato[] => {
    // gli specchi escono di 10 cm per parte
    const c = w / 2 - 0.1
    const fronte = y + l / 2
    const retro = y - l / 2
    const s: Strato[] = []
    if (tipo === 'cabina') {
      s.push({ d: R(x - c, fronte - 2.2, 2 * c, 2.2, 0.25), tinta, tratto: 1.5 })
      s.push({ d: R(x - c + 0.12, fronte - 0.5, 2 * c - 0.24, 0.3, 0.1), tinta: VETRO })
      s.push({ d: R(x - c - 0.1, fronte - 0.75, 0.14, 0.3) + R(x + c - 0.04, fronte - 0.75, 0.14, 0.3), tinta: '#334155' })
    } else {
      const muso = tipo === 'auto' ? 0.28 * Math.min(l, 4.6) : 0.75
      const a = fronte - muso
      s.push({ d: R(x - c, retro, 2 * c, l, tipo === 'auto' ? 0.45 : 0.25), tinta, tratto: 1.5 })
      s.push({ d: R(x - c - 0.1, a - 0.35, 0.16, 0.2) + R(x + c - 0.06, a - 0.35, 0.16, 0.2), tinta: '#334155' })
      s.push({ d: P(x - c + 0.12, a, x + c - 0.12, a, x + c - 0.26, a - 0.5, x - c + 0.26, a - 0.5), tinta: VETRO })
      if (tipo === 'auto') s.push({ d: P(x - c + 0.26, retro + 0.95, x + c - 0.26, retro + 0.95, x + c - 0.16, retro + 0.6, x - c + 0.16, retro + 0.6), tinta: VETRO })
      else s.push({ d: L(x - c, a - 1, x + c, a - 1), tratto: 1 })
      s.push({ d: R(x - c + 0.1, fronte - 0.16, 0.32, 0.1) + R(x + c - 0.42, fronte - 0.16, 0.32, 0.1), tinta: '#fde68a' })
    }
    return [...s, ...extra(x, y)]
  }
}

const sedia = (x: number, y: number): string => R(x - 0.2, y - 0.16, 0.4, 0.38, 0.06) + R(x - 0.2, y - 0.24, 0.4, 0.07)
/** Sedie attorno a un centro, rivolte verso di lui */
const intorno = (x: number, y: number, r: number, n: number): string =>
  Array.from({ length: n }, (_, i) => E(x + Math.cos((i * 2 * Math.PI) / n) * r, y + Math.sin((i * 2 * Math.PI) / n) * r, 0.21)).join('')

/** Persona dall'alto: spalle, testa e una punta verso dove guarda (+y) */
const omino = (x: number, y: number, tinta: string, s = 1, testa = '#475569'): Strato[] => [
  { d: E(x, y, 0.25 * s, 0.14 * s), tinta, tratto: 1 },
  { d: E(x, y, 0.11 * s) + P(x - 0.06 * s, y + 0.09 * s, x + 0.06 * s, y + 0.09 * s, x, y + 0.18 * s), tinta: testa },
]
/** Chitarra imbracciata, lunga l con il centro in (x, y): la cassa a −x, lunga c, e il manico a +x */
const chitarra = (x: number, y: number, l: number, c: number): string =>
  R(x - l / 2, y - 0.05, c, 0.1, 0.05) + R(x - l / 2 + c, y - 0.02, l - c - 0.1, 0.04) + R(x + l / 2 - 0.1, y - 0.03, 0.1, 0.06)
/** La batteria dall'alto, senza chi la suona */
const tamburi = (x: number, y: number): Strato[] => [
  { d: R(x - 0.29, y + 0.12, 0.58, 0.46, 0.05), tinta: '#d98b92', tratto: 1.3 },
  { d: E(x - 0.56, y - 0.2, 0.21) + E(x + 0.3, y - 0.2, 0.18) + E(x - 0.19, y + 0.25, 0.17) + E(x + 0.19, y + 0.25, 0.155), tinta: '#f8fafc', tratto: 1.3 },
  { d: E(x + 0.68, y - 0.15, 0.18) + E(x + 0.6, y + 0.4, 0.21) + E(x - 0.66, y + 0.3, 0.26), tinta: '#f5d77a', opaco: 0.85, tratto: 1 },
]
const cassa = (x: number, y: number, w: number, d: number): Strato[] => [
  { d: R(x - w / 2, y - d / 2, w, d, 0.03), tinta: '#94a3b8', tratto: 1.5 },
  { d: L(x - w / 2 + 0.04, y + d / 2 - 0.05, x + w / 2 - 0.04, y + d / 2 - 0.05), tratto: 2.5 },
]
const pianola = (x: number, y: number, w: number): Strato[] => {
  const tasto = (i: number) => x - w / 2 + 0.06 + ((i + 1) * (w - 0.12)) / 13
  return [
    { d: R(x - w / 2, y - 0.17, w, 0.34, 0.03), tinta: '#64748b', tratto: 1.3 },
    { d: R(x - w / 2 + 0.06, y - 0.16, w - 0.12, 0.15), tinta: '#ffffff', tratto: 1 },
    { d: Array.from({ length: 12 }, (_, i) => L(tasto(i), y - 0.1, tasto(i), y - 0.01)).join(''), tratto: 1.5 },
  ]
}
const consoleDj = (x: number, y: number, w: number): Strato[] => [
  { d: R(x - w / 2, y - 0.37, w, 0.75, 0.04), tinta: '#94a3b8', tratto: 1.5 },
  { d: E(x - 0.5, y - 0.03, 0.15) + E(x + 0.5, y - 0.03, 0.15) + R(x - 0.17, y - 0.2, 0.34, 0.4, 0.03), tinta: '#e2e8f0', tratto: 1.2 },
]

type Simbolo = (x: number, y: number, w: number, d: number) => Strato[]
/** Simbolo di un pezzo con il centro in (x, y), largo w e profondo d */
const SIMBOLI: Record<IdArredo, Simbolo> = {
  transenna: (x, y, w) => [
    { d: L(x - w / 2 + 0.06, y, x + w / 2 - 0.06, y), tratto: 3 },
    { d: L(x - w * 0.34, y - 0.25, x - w * 0.34, y + 0.25) + L(x + w * 0.34, y - 0.25, x + w * 0.34, y + 0.25), tratto: 2 },
  ],
  antipanico: (x, y, w, d) => [
    { d: R(x - w / 2, y - d / 2, w, d), tinta: '#e2e8f0', tratto: 1 },
    { d: L(x - w / 2, y - 0.1, x + w / 2, y - 0.1), tratto: 4 },
  ],
  recinzione: (x, y, w) => [
    { d: L(x - w / 2, y, x + w / 2, y), tratto: 2, tratteggio: true },
    { d: R(x - w / 2 - 0.12, y - 0.25, 0.24, 0.5) + R(x + w / 2 - 0.12, y - 0.25, 0.24, 0.5), tinta: '#94a3b8', tratto: 1 },
  ],
  jersey: (x, y, w, d) => [
    { d: R(x - w / 2 + 0.02, y - d / 2, w - 0.04, d, 0.05), tinta: '#fca5a5', tratto: 1.5 },
    { d: L(x - w / 2 + 0.05, y, x + w / 2 - 0.05, y), tratto: 2 },
  ],
  tendinastro: (x, y, w) => [
    { d: L(x - w / 2, y, x + w / 2, y), tratto: 2, colore: '#b91c1c' },
    { d: E(x - w / 2 + 0.17, y, 0.17) + E(x + w / 2 - 0.17, y, 0.17), tinta: '#94a3b8', tratto: 1 },
  ],
  passacavi: (x, y, w, d) => [
    { d: R(x - w / 2, y - d / 2, w, d), tinta: '#fde047', tratto: 1.2 },
    { d: [-0.14, 0, 0.14].map((k) => L(x - w / 2, y + k, x + w / 2, y + k)).join(''), tratto: 1 },
  ],
  cono: (x, y, w) => [
    { d: R(x - w / 2, y - w / 2, w, w), tinta: '#fb923c', tratto: 1.2 },
    { d: E(x, y, w * 0.32), tinta: '#ffffff', tratto: 1 },
    { d: E(x, y, w * 0.13), tinta: '#ea580c' },
  ],

  auto: veicolo(2, 4.6, '#bfd0e6', 'auto'),
  suv: veicolo(2.1, 4.7, '#b6c0cd', 'auto'),
  sportiva: veicolo(2.05, 4.5, '#f2b4ae', 'auto'),
  limousine: veicolo(2.1, 8.5, '#aab2bd', 'auto'),
  pickup: veicolo(2.1, 5.3, '#b9d3c0', 'auto', (x, y) => [{ d: R(x - 0.8, y - 2.5, 1.6, 1.7, 0.08), tinta: '#8aa893', tratto: 1 }]),
  furgone: veicolo(2.35, 5.9, '#eef2f7', 'furgone'),
  ambulanza: veicolo(2.35, 6, '#ffffff', 'furgone', (x, y) => [{ d: R(x - 0.17, y - 1.6, 0.34, 1.1) + R(x - 0.55, y - 1.22, 1.1, 0.34), tinta: '#dc2626' }]),
  camion: veicolo(2.85, 9, '#bfd0e6', 'cabina', (x, y) => [{ d: R(x - 1.27, y - 4.5, 2.54, 6.65), tinta: '#eef2f7', tratto: 1.5 }, { d: L(x - 1.27, y - 4.5, x + 1.27, y + 2.15) + L(x + 1.27, y - 4.5, x - 1.27, y + 2.15), tratto: 0.7 }]),
  bilico: veicolo(2.9, 16.5, '#bfd0e6', 'cabina', (x, y) => [
    { d: R(x - 0.45, y + 5.3, 0.9, 0.8), tinta: '#64748b' },
    { d: R(x - 1.27, y - 8.25, 2.54, 13.6), tinta: '#eef2f7', tratto: 1.5 },
    { d: L(x - 1.27, y - 8.25, x + 1.27, y + 5.35) + L(x + 1.27, y - 8.25, x - 1.27, y + 5.35), tratto: 0.7 },
  ]),
  bus: (x, y, w, d) => [
    { d: R(x - w / 2 + 0.2, y - d / 2, w - 0.4, d, 0.3), tinta: '#bcd3ee', tratto: 1.5 },
    { d: R(x - w / 2 + 0.4, y + d / 2 - 0.45, w - 0.8, 0.28, 0.1), tinta: VETRO },
    { d: [-0.28, 0.02, 0.3].map((k) => R(x - 0.45, y + d * k - 0.45, 0.9, 0.9, 0.1)).join(''), tinta: '#e2e8f0', tratto: 1 },
  ],
  pompieri: veicolo(2.85, 8.6, '#f19a94', 'furgone', (x, y) => [
    { d: L(x - 0.4, y - 4, x - 0.4, y + 2.4) + L(x + 0.4, y - 4, x + 0.4, y + 2.4) + Array.from({ length: 14 }, (_, i) => L(x - 0.4, y - 3.8 + i * 0.46, x + 0.4, y - 3.8 + i * 0.46)).join(''), tratto: 1.2 },
  ]),
  muletto: (x, y) => [
    { d: R(x - 0.55, y - 1.8, 1.1, 2.3, 0.15), tinta: '#fcd34d', tratto: 1.5 },
    { d: R(x - 0.42, y - 1.2, 0.84, 1), tinta: '#ffffff', opaco: 0.7, tratto: 1 },
    { d: R(x - 0.5, y + 0.5, 1, 0.14) + R(x - 0.36, y + 0.64, 0.14, 1.15) + R(x + 0.22, y + 0.64, 0.14, 1.15), tinta: '#475569' },
  ],
  foodtruck: (x, y, w, d) => [
    { d: R(x - w / 2, y - d / 2, w, d - 0.3, 0.2), tinta: '#fed7aa', tratto: 1.5 },
    { d: R(x - w * 0.32, y + d / 2 - 0.6, w * 0.56, 0.6), tinta: '#f97316', opaco: 0.65, tratto: 1 },
    { d: R(x + w / 2 - 0.42, y - d / 2 + 0.2, 0.26, d - 0.7, 0.06), tinta: VETRO },
  ],

  sedie: (x, y) => [{ d: sedia(x, y), tinta: '#cbd5e1', tratto: 0.8 }],
  tribuna: (x, y, w, d) => [
    { d: R(x - w / 2, y - d / 2, w, d), tinta: '#e2e8f0', tratto: 0.8 },
    { d: R(x - 0.19, y - 0.2, 0.38, 0.36, 0.05), tinta: '#94a3b8' },
  ],
  tondo: (x, y) => [
    { d: intorno(x, y, 1.17, 8), tinta: '#cbd5e1', tratto: 1 },
    { d: E(x, y, 0.85), tinta: '#ffffff', tratto: 1.5 },
  ],
  tavolo: (x, y, w, d) => [{ d: R(x - w / 2, y - d / 2, w, d), tinta: LEGNO, tratto: 1.2 }],
  birreria: (x, y) => [
    { d: R(x - 1.1, y - 0.68, 2.2, 0.25) + R(x - 1.1, y + 0.43, 2.2, 0.25), tinta: LEGNO, tratto: 1 },
    { d: R(x - 1.1, y - 0.25, 2.2, 0.5), tinta: LEGNO, tratto: 1.5 },
  ],
  alto: (x, y, w) => [{ d: E(x, y, w / 2), tinta: '#ffffff', tratto: 1.5 }, { d: E(x, y, 0.06), tinta: '#475569' }],
  divano: (x, y, w, d) => [
    { d: R(x - w / 2, y - d / 2, w, d, 0.12), tinta: '#c4b5fd', tratto: 1.5 },
    { d: L(x - w / 2 + 0.18, y + d / 2, x - w / 2 + 0.18, y - d / 2 + 0.24, x + w / 2 - 0.18, y - d / 2 + 0.24, x + w / 2 - 0.18, y + d / 2) + L(x, y - d / 2 + 0.24, x, y + d / 2), tratto: 1 },
  ],

  persona: (x, y) => omino(x, y, '#93c5fd'),
  donna: (x, y) => omino(x, y, '#f0a8cb'),
  bambino: (x, y) => omino(x, y, '#fcd34d', 0.7),
  pubblico: (x, y) => omino(x, y, '#bfdbfe'),
  seduta: (x, y) => [{ d: sedia(x, y), tinta: '#cbd5e1', tratto: 0.8 }, ...omino(x, y - 0.04, '#93c5fd', 0.85)],
  carrozzina: (x, y) => [
    { d: R(x - 0.29, y - 0.4, 0.06, 0.6, 0.03) + R(x + 0.23, y - 0.4, 0.06, 0.6, 0.03), tinta: '#1f2937' },
    { d: R(x - 0.22, y - 0.25, 0.44, 0.5, 0.05) + R(x - 0.16, y + 0.3, 0.32, 0.18, 0.03), tinta: '#cbd5e1', tratto: 1 },
    ...omino(x, y, '#93c5fd', 0.9),
  ],
  cantante: (x, y) => [...omino(x, y - 0.12, '#fca5a5'), { d: E(x, y + 0.16, 0.06), tinta: '#1f2937' }],
  chitarrista: (x, y) => [...omino(x, y, '#cbd5e1'), { d: chitarra(x + 0.1, y + 0.19, 0.95, 0.42), tinta: '#e58a7f', tratto: 1.2 }],
  bassista: (x, y) => [...omino(x, y, '#cbd5e1'), { d: chitarra(x + 0.12, y + 0.19, 1.1, 0.4), tinta: '#8fb4d9', tratto: 1.2 }],
  batterista: (x, y) => [...tamburi(x, y), ...omino(x, y - 0.65, '#cbd5e1')],
  tastierista: (x, y, w) => [...pianola(x, y + 0.25, w), ...omino(x, y - 0.25, '#a7d3b5')],
  dj: (x, y, w) => [...consoleDj(x, y + 0.35, w), ...omino(x, y - 0.35, '#c4b5fd')],
  violinista: (x, y) => [
    ...omino(x, y, '#cbd5e1'),
    { d: P(x + 0.06, y + 0.14, x + 0.2, y + 0.07, x + 0.32, y + 0.34, x + 0.38, y + 0.47, x + 0.33, y + 0.5, x + 0.2, y + 0.4), tinta: '#c98d5e', tratto: 1 },
    { d: L(x - 0.26, y + 0.36, x + 0.4, y + 0.24), tratto: 1.2 },
  ],
  sassofonista: (x, y) => [...omino(x, y, '#93b4e0'), { d: E(x, y + 0.28, 0.07, 0.1), tinta: '#e0b040', tratto: 1.2 }],
  tecnico: (x, y) => omino(x, y, '#fdba74', 1, '#facc15'),
  sicurezza: (x, y) => omino(x, y, '#fef08a'),
  cameriere: (x, y) => [...omino(x, y - 0.1, '#ffffff'), { d: E(x + 0.28, y + 0.24, 0.15), tinta: '#e2e8f0', tratto: 1 }],

  batteria: (x, y) => [...tamburi(x, y), { d: E(x, y - 0.65, 0.17), tinta: '#475569' }],
  percussioni: (x, y) => [{ d: E(x - 0.2, y, 0.15) + E(x + 0.2, y, 0.135), tinta: '#f3ead8', tratto: 1.5 }],
  chitarra: (x, y) => [{ d: L(x - 0.16, y + 0.14, x, y - 0.1, x + 0.16, y + 0.14) + L(x, y - 0.1, x, y - 0.2), tratto: 1 }, { d: R(x - 0.16, y - 0.02, 0.32, 0.1, 0.05), tinta: '#e58a7f', tratto: 1.2 }, { d: R(x - 0.025, y - 0.16, 0.05, 0.14), tinta: '#7a4a26' }],
  basso: (x, y) => [{ d: L(x - 0.16, y + 0.14, x, y - 0.1, x + 0.16, y + 0.14) + L(x, y - 0.1, x, y - 0.2), tratto: 1 }, { d: R(x - 0.16, y - 0.02, 0.32, 0.1, 0.05), tinta: '#8fb4d9', tratto: 1.2 }, { d: R(x - 0.025, y - 0.2, 0.05, 0.18), tinta: '#7a4a26' }],
  ampli: (x, y, w, d) => cassa(x, y, w, d),
  cassabasso: (x, y, w, d) => cassa(x, y, w, d),
  tastiera: (x, y, w) => pianola(x, y, w),
  console: (x, y, w) => consoleDj(x, y, w),
  piano: (x, y) => [
    { d: P(x + 0.75, y - 0.75, x + 0.75, y + 1.2, x + 0.66, y + 1.43, x + 0.42, y + 1.55, x + 0.16, y + 1.47, x + 0.02, y + 1.23, x - 0.12, y + 0.91, x - 0.42, y + 0.61, x - 0.68, y + 0.31, x - 0.75, y, x - 0.75, y - 0.75), tinta: '#64748b', tratto: 1.5 },
    { d: R(x - 0.62, y - 0.715, 1.24, 0.15), tinta: '#ffffff', tratto: 1 },
    { d: R(x - 0.37, y - 1.37, 0.75, 0.34, 0.04), tinta: '#475569' },
  ],
  verticale: (x, y) => [
    { d: R(x - 0.75, y + 0.17, 1.5, 0.36) + R(x - 0.75, y - 0.12, 1.5, 0.29), tinta: '#b98b6e', tratto: 1.5 },
    { d: R(x - 0.62, y - 0.075, 1.24, 0.15), tinta: '#ffffff', tratto: 1 },
    { d: R(x - 0.3, y - 0.53, 0.6, 0.32, 0.04), tinta: '#475569' },
  ],
  contrabbasso: (x, y) => [{ d: E(x, y, 0.35, 0.14), tinta: '#c98d5e', tratto: 1.5 }, { d: R(x - 0.06, y - 0.22, 0.12, 0.2, 0.03), tinta: '#5a3418' }],
  violoncello: (x, y) => [{ d: E(x, y + 0.02, 0.23, 0.1), tinta: '#c98d5e', tratto: 1.5 }, { d: R(x - 0.04, y - 0.2, 0.08, 0.2, 0.03), tinta: '#5a3418' }],
  sax: (x, y) => [{ d: E(x, y, 0.17), tinta: '#ffffff', tratto: 1 }, { d: R(x - 0.03, y - 0.1, 0.06, 0.16, 0.03) + E(x, y + 0.08, 0.075), tinta: '#e0b040', tratto: 1.2 }],
  microfono: (x, y) => [{ d: E(x, y, 0.14), tinta: '#e2e8f0', tratto: 1.2 }, { d: E(x, y - 0.06, 0.05), tinta: '#1f2937' }],
  leggio: (x, y) => [{ d: R(x - 0.25, y - 0.1, 0.5, 0.2), tinta: '#ffffff', tratto: 1.5 }, { d: L(x, y - 0.1, x, y + 0.1), tratto: 0.8 }],

  gazebo: (x, y, w, d) => [
    { d: R(x - w / 2 + 0.03, y - d / 2 + 0.03, w - 0.06, d - 0.06), tinta: '#e0f2fe', opaco: 0.6, tratto: 1.5 },
    { d: L(x - w / 2, y - d / 2, x + w / 2, y + d / 2) + L(x + w / 2, y - d / 2, x - w / 2, y + d / 2), tratto: 0.8, tratteggio: true },
  ],
  tendone: (x, y, w, d) => {
    const n = Math.max(1, Math.round(d / 5))
    const pali: string[] = []
    let campate = ''
    for (let i = 0; i <= n; i++) {
      const q = y - d / 2 + (d * i) / n
      pali.push(R(x - w / 2 - 0.1, q - 0.1, 0.2, 0.2), R(x + w / 2 - 0.1, q - 0.1, 0.2, 0.2))
      if (i > 0 && i < n) campate += L(x - w / 2, q, x + w / 2, q)
    }
    return [
      { d: R(x - w / 2, y - d / 2, w, d), tinta: '#e0f2fe', opaco: 0.5, tratto: 1.8 },
      { d: L(x, y - d / 2, x, y + d / 2) + campate, tratto: 0.8, tratteggio: true },
      { d: pali.join(''), tinta: '#475569' },
    ]
  },
  bancone: (x, y, w, d) => [
    { d: R(x - w / 2, y - d / 2, w, d), tinta: LEGNO, tratto: 1 },
    { d: R(x - w / 2, y + d / 2 - 0.2, w, 0.2), tinta: '#b98b4e' },
  ],
  bagno: (x, y, w, d) => [
    { d: R(x - w / 2 + 0.03, y - d / 2, w - 0.06, d), tinta: '#bfdbfe', tratto: 1.5 },
    { d: E(x, y - 0.22, 0.2, 0.25), tinta: '#ffffff', tratto: 1 },
    { d: L(x - w / 2 + 0.2, y + d / 2, x + w / 2 - 0.2, y + d / 2), tratto: 3.5, colore: '#1d4ed8' },
  ],
  generatore: (x, y, w, d) => [
    { d: R(x - w / 2, y - d / 2, w, d, 0.08), tinta: '#fde68a', tratto: 1.5 },
    { d: P(x + 0.08, y - 0.42, x - 0.24, y + 0.06, x - 0.02, y + 0.06, x - 0.08, y + 0.42, x + 0.24, y - 0.06, x + 0.02, y - 0.06), tinta: '#1f2937' },
  ],
  container: (x, y, w, d) => [
    { d: R(x - w / 2, y - d / 2, w, d), tinta: '#a7c4bc', tratto: 1.8 },
    { d: Array.from({ length: 19 }, (_, i) => L(x - w / 2 + (w * (i + 1)) / 20, y - d / 2, x - w / 2 + (w * (i + 1)) / 20, y + d / 2)).join(''), tratto: 0.5 },
  ],
  torrefaro: (x, y, w, d) => [
    { d: L(x - w / 2, y - d / 2, x + w / 2, y + d / 2) + L(x + w / 2, y - d / 2, x - w / 2, y + d / 2), tratto: 2 },
    { d: R(x - 0.4, y - 0.4, 0.8, 0.8), tinta: '#fde047', tratto: 1.5 },
  ],
  estintore: (x, y, w) => [{ d: E(x, y, w / 2), tinta: '#dc2626', tratto: 1.5 }, { d: R(x - 0.03, y - 0.08, 0.06, 0.16), tinta: '#ffffff' }],
  cestino: (x, y, w, d) => [
    { d: R(x - w / 2 + 0.03, y - d / 2, w - 0.06, d, 0.06), tinta: '#86a38d', tratto: 1.3 },
    { d: L(x - w / 2 + 0.05, y - d / 2 + 0.14, x + w / 2 - 0.05, y - d / 2 + 0.14), tratto: 1 },
  ],
  pianta: (x, y, w) => [
    { d: E(x, y, w * 0.46), tinta: VERDE, tratto: 1 },
    { d: [0, 1, 2, 3, 4].map((i) => L(x, y, x + Math.cos(i * 1.257) * w * 0.4, y + Math.sin(i * 1.257) * w * 0.4)).join(''), tratto: 0.8 },
  ],
  siepe: (x, y, w, d) => [{ d: R(x - w / 2, y - d / 2, w, d, 0.1), tinta: VERDE, tratto: 1 }, { d: E(x - w * 0.2, y, w * 0.16, d * 0.28) + E(x + w * 0.22, y, w * 0.16, d * 0.28), tinta: '#6ca262' }],
  albero: (x, y, w, d) => [
    { d: Array.from({ length: 9 }, (_, i) => `${i ? '' : `M${f(x + w * 0.42)} ${f(y)}`}A${f(w * 0.17)} ${f(d * 0.17)} 0 0 1 ${f(x + Math.cos(((i + 1) * 2 * Math.PI) / 9) * w * 0.42)} ${f(y + Math.sin(((i + 1) * 2 * Math.PI) / 9) * d * 0.42)}`).join('') + 'z', tinta: VERDE, opaco: 0.55, tratto: 1.2 },
    { d: E(x, y, 0.18), tinta: '#7c5a3a' },
  ],
}

/**
 * Simbolo dell'oggetto, con il centro in (0, 0) e non ruotato. I pezzi uguali
 * finiscono in un tracciato solo: 2.000 sedie sono sempre due tracciati.
 */
export function simboloArredo(o: { modello?: string; larghezza: number; profondita: number }): Strato[] {
  const a = arredo(o)
  if (!a) return []
  const [nx, ny] = pezziArredo(o)
  const w = o.larghezza / nx
  const d = o.profondita / ny
  const fatti: Strato[] = []
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      SIMBOLI[a.id](-o.larghezza / 2 + (i + 0.5) * w, -o.profondita / 2 + (j + 0.5) * d, w, d).forEach((s, k) => {
        if (fatti[k]) fatti[k].d += s.d
        else fatti[k] = { ...s }
      })
    }
  }
  return fatti
}
