import { articoloDi, cuboDi, eDaMisure, largoCubo, serieDi } from './americane/catalogo'
import { ePiatta, eVerticale, latiStruttura, orientato, type LatoMondo } from './americane/asse'
import { articoloIncastro, braccio, incastri, mancante, scegli, stessaSezione, type Incastro, type Via } from './americane/giunti'
import { conBase, profilo } from './americane/quote'
import { attorno, daPianta, GIU, gradiTra, lungo, meno, scalare, SU, vettoriale, type V3 } from './americane/spazio'
import { arredo } from './arredi'
import {
  COLORI,
  FAMIGLIE,
  ORDINE_FAMIGLIE,
  SIMBOLI,
  SOSTEGNI,
  angoliOggetto,
  campataPredefinita,
  distanza,
  eOggetto,
  frecciaDaRaggio,
  gradi,
  nuovoId,
  riquadro,
  ruota,
  trovaVoce,
  type Apparecchio,
  type ArticoloRif,
  type Documento,
  type Elemento,
  type Famiglia,
  type Lato,
  type Nodo,
  type Oggetto,
  type Pezzo,
  type Punto,
  type Simbolo,
  type Sostegno,
  type Struttura,
  type Voce,
} from './modello'

/**
 * Allestimento: tipi della legenda, numerazione, strutture (americane,
 * ring, portali con torri e motori), composizione con i pezzi del magazzino
 * e lista del materiale. Funzioni pure, senza React.
 */

// ---------------------------------------------------------------------
// Tipi (legenda)
// ---------------------------------------------------------------------

/** Prima sigla libera della famiglia: L1, L2… */
export function prossimaSigla(doc: Pick<Documento, 'voci'>, famiglia: Famiglia): string {
  const p = FAMIGLIE[famiglia].prefisso
  const usate = new Set(doc.voci.map((v) => v.sigla.toUpperCase()))
  let n = 1
  while (usate.has(`${p}${n}`)) n++
  return `${p}${n}`
}

/** Primo colore non ancora usato (ordine fisso); finiti i colori si ricomincia, ma la sigla resta diversa */
export function prossimoColore(doc: Pick<Documento, 'voci'>): string {
  const usati = new Set(doc.voci.map((v) => v.colore.toLowerCase()))
  return COLORI.find((c) => !usati.has(c)) ?? COLORI[doc.voci.length % COLORI.length]
}

export function nuovaVoce(doc: Pick<Documento, 'voci'>, famiglia: Famiglia, simbolo?: Simbolo): Voce {
  const s = simbolo ?? FAMIGLIE[famiglia].simboli[0]
  const d = SIMBOLI[s]
  return {
    id: nuovoId(),
    sigla: prossimaSigla(doc, famiglia),
    nome: d.nome,
    famiglia,
    simbolo: s,
    colore: prossimoColore(doc),
    articolo: null,
    larghezza: d.larghezza,
    profondita: d.profondita,
    alto: d.alto,
    pezzi: [],
    angolo: null,
    cubo: null,
    giunto: 'cubo',
    braccio: 0.5,
    campata: campataPredefinita(d.larghezza),
    base: null,
    sleeve: null,
    top: null,
    altezzaMin: 0,
    altezzaMax: 0,
    portata: 0,
    accessori: [],
  }
}

/** Simbolo più adatto al nome di un articolo (tra quelli della famiglia) */
export function indovinaSimbolo(nome: string, famiglia: Famiglia): Simbolo | null {
  // l'ordine conta: «Subwoofer line array» è un sub, «Testa mobile beam» non è uno spot, «Torre elevatrice» non è una torre in americana
  const ordine: Simbolo[] = [
    'elevatrice', 'motore', 'torre',
    'console', 'macchina-fumo', 'blinder', 'strobo', 'sagomatore', 'seguipersona', 'testa-beam', 'testa-wash', 'testa-spot', 'barra-led', 'par',
    'sub', 'line-array', 'monitor', 'cassa',
    'ledwall', 'schermo', 'proiettore', 'monitor-video',
    'regia', 'quadro-elettrico',
  ]
  const ammessi = new Set(FAMIGLIE[famiglia].simboli)
  return ordine.find((s) => ammessi.has(s) && SIMBOLI[s].ricerca?.test(nome)) ?? null
}

/** Lunghezza scritta nel nome di un pezzo di americana: «Americana 29 cm – 2 m» → 2, «– 0,5 m» → 0,5 */
export function lunghezzaDaNome(nome: string): number | null {
  const tutte = [...nome.replace(/\bR\s*=?\s*\d+(?:[.,]\d+)?\s*m(?![a-z])/gi, '').matchAll(/(\d+(?:[.,]\d+)?)\s*m(?![a-z])/gi)]
  const ultima = tutte.at(-1)
  if (!ultima) return null
  const n = Number(ultima[1].replace(',', '.'))
  return n > 0 && n <= 50 ? n : null
}

/**
 * Pezzo d'americana dal nome: diritto («– 2 m») o curvo («curva R 5 m 45°»,
 * «R=4 m – 2 m»). Per un curvo la lunghezza è sull'asse (raggio × angolo).
 */
export function pezzoDaNome(nome: string): { lunghezza: number; raggio: number } | null {
  const r = /\bR\s*=?\s*(\d+(?:[.,]\d+)?)\s*m(?![a-z])/i.exec(nome)
  const raggio = r ? Number(r[1].replace(',', '.')) : 0
  if (raggio > 0) {
    const a = /(\d+(?:[.,]\d+)?)\s*°/.exec(nome)
    const angolo = a ? Number(a[1].replace(',', '.')) : 0
    if (angolo > 0 && angolo <= 360) return { lunghezza: Math.round(((raggio * angolo * Math.PI) / 180) * 1000) / 1000, raggio }
    const l = lunghezzaDaNome(nome)
    return l ? { lunghezza: l, raggio } : null
  }
  const l = lunghezzaDaNome(nome)
  return l ? { lunghezza: l, raggio: 0 } : null
}

/** Nome senza la lunghezza finale: «Americana quadra 29 cm – 0,5 m» → «Americana quadra 29 cm» */
export function radiceNome(nome: string): string {
  return nome.replace(/[\s–—-]*\d+(?:[.,]\d+)?\s*m(?![a-z])[^\d]*$/i, '').trim()
}

/** Sezione scritta nel nome: «Americana quadra 29 cm» → 0,29 m */
export function sezioneDaNome(nome: string): number | null {
  // «76x50 cm»: due misure, non si sa quale delle due
  if (/\d\s*[x×]\s*\d+(?:[.,]\d+)?\s*cm/i.test(nome)) return null
  const m = /(\d+(?:[.,]\d+)?)\s*cm(?![a-z])/i.exec(nome)
  if (!m) return null
  const n = Number(m[1].replace(',', '.')) / 100
  return n >= 0.1 && n <= 1 ? n : null
}

export const famigliaDi = (doc: Pick<Documento, 'voci'>, id: string): Famiglia | null => trovaVoce(doc, id)?.famiglia ?? null

/** Tipi in ordine di legenda: per famiglia, poi per sigla (L2 prima di L10) */
export function vociOrdinate(voci: Voce[]): Voce[] {
  return [...voci].sort(
    (a, b) => ORDINE_FAMIGLIE.indexOf(a.famiglia) - ORDINE_FAMIGLIE.indexOf(b.famiglia) || a.sigla.localeCompare(b.sigla, 'it', { numeric: true }),
  )
}

/** Aggiorna un tipo e porta le misure nuove sugli apparecchi già messi */
export function cambiaVoce(doc: Documento, nuova: Voce): Documento {
  const vecchia = trovaVoce(doc, nuova.id)
  if (nuova.simbolo === 'torre') {
    // le torri in piedi da sole prendono sezione e pezzi nuovi, e restano alte uguale (o il meno possibile di più)
    return {
      ...doc,
      voci: doc.voci.map((v) => (v.id === nuova.id ? nuova : v)),
      elementi: doc.elementi.map((e) => (e.tipo === 'apparecchio' && e.voce === nuova.id ? adattaTorre(e, nuova) : e)),
    }
  }
  const superficie = SIMBOLI[nuova.simbolo].superficie
  const misure = vecchia && (vecchia.larghezza !== nuova.larghezza || vecchia.profondita !== nuova.profondita || vecchia.alto !== nuova.alto || vecchia.simbolo !== nuova.simbolo)
  return {
    ...doc,
    voci: doc.voci.map((v) => (v.id === nuova.id ? nuova : v)),
    elementi: misure
      ? doc.elementi.map((e) => {
          if (e.tipo !== 'apparecchio' || e.voce !== nuova.id) return e
          // ledwall e schermo tengono la loro superficie; cambia solo la profondità
          if (superficie) return { ...e, profondita: nuova.profondita }
          return { ...senzaPezzi(e), larghezza: nuova.larghezza, profondita: nuova.profondita, alto: nuova.alto }
        })
      : doc.elementi,
  }
}

/** Toglie un tipo e tutto quello che è di quel tipo (apparecchi, strutture, sostegni) */
export function eliminaVoce(doc: Documento, id: string): Documento {
  return {
    ...doc,
    voci: doc.voci.filter((v) => v.id !== id),
    elementi: doc.elementi.flatMap((e) => {
      if ((e.tipo === 'struttura' || e.tipo === 'apparecchio') && e.voce === id) return []
      if (e.tipo === 'struttura' && e.sostegni.some((x) => x.voce === id)) return [{ ...e, sostegni: e.sostegni.filter((x) => x.voce !== id) }]
      return [e]
    }),
  }
}

/** Quante cose sulla pianta sono di questo tipo */
export function usiVoce(doc: Documento, id: string): number {
  let n = 0
  for (const e of doc.elementi) {
    if ((e.tipo === 'struttura' || e.tipo === 'apparecchio') && e.voce === id) n++
    if (e.tipo === 'struttura') n += e.sostegni.filter((x) => x.voce === id).length
  }
  return n
}

// ---------------------------------------------------------------------
// Apparecchi
// ---------------------------------------------------------------------

/** Primo numero libero del tipo (apparecchi e sostegni hanno ognuno la sua numerazione per tipo) */
export function prossimoNumero(doc: Documento, voce: string): number {
  let n = 0
  for (const e of doc.elementi) {
    if (e.tipo === 'apparecchio' && e.voce === voce) n = Math.max(n, e.numero)
    if (e.tipo === 'struttura') for (const x of e.sostegni) if (x.voce === voce) n = Math.max(n, x.numero)
  }
  return n + 1
}

export function nuovoApparecchio(voce: Voce, p: Punto, numero: number, quota: number): Apparecchio {
  const a: Apparecchio = {
    id: nuovoId(),
    livello: 'allestimento',
    etichetta: '',
    note: '',
    tipo: 'apparecchio',
    voce: voce.id,
    numero,
    x: p.x,
    y: p.y,
    rotazione: 0,
    larghezza: SIMBOLI[voce.simbolo].superficie && voce.simbolo === 'ledwall' ? voce.larghezza * 8 : voce.larghezza,
    profondita: voce.profondita,
    alto: SIMBOLI[voce.simbolo].superficie && voce.simbolo === 'ledwall' ? voce.alto * 6 : voce.alto,
    quota,
    quantita: voce.simbolo === 'line-array' ? 4 : 1,
  }
  return voce.simbolo === 'torre' ? adattaTorre({ ...a, alto: ALTEZZA_TORRE, pezzi: [] }, voce) : a
}

/** L'apparecchio senza i pezzi della torre (quando passa a un tipo che non è una torre) */
function senzaPezzi(a: Apparecchio): Apparecchio {
  if (!a.pezzi) return a
  const { pezzi: _via, ...resto } = a
  return resto
}

/** Lati di una spezzata (con quello di chiusura): per i muri */
export function lati(punti: Punto[], chiusa: boolean): [Punto, Punto][] {
  const n = chiusa && punti.length > 2 ? punti.length : punti.length - 1
  const l: [Punto, Punto][] = []
  for (let i = 0; i < n; i++) l.push([punti[i], punti[(i + 1) % punti.length]])
  return l
}

/** Piano su cui poggia un punto: il palco o la pedana sotto (altrimenti il pavimento) */
export function pianoSotto(doc: Documento, p: Punto): number {
  let h = 0
  for (const e of doc.elementi) {
    if (!eOggetto(e) || e.tipo !== 'palco') continue
    const loc = ruota(p, { x: e.x, y: e.y }, -e.rotazione)
    if (Math.abs(loc.x - e.x) <= e.larghezza / 2 && Math.abs(loc.y - e.y) <= e.profondita / 2) h = Math.max(h, e.altezza)
  }
  return h
}

/** Quota iniziale di un apparecchio messo in p (sul palco, se c'è) */
export function quotaIniziale(doc: Documento, voce: Voce, p: Punto): number {
  return pianoSotto(doc, p) + SIMBOLI[voce.simbolo].quota
}

/**
 * Un apparecchio già sulla pianta passa a un altro tipo (es. da sub a line array):
 * prende le misure del tipo nuovo e il primo numero libero; se era appeso a
 * una struttura ci resta appeso, con la quota rifatta sulla sua altezza.
 */
export function cambiaTipo(doc: Documento, app: Apparecchio, voce: Voce): Apparecchio {
  if (app.voce === voce.id) return app
  const vecchia = trovaVoce(doc, app.voce)
  if (voce.simbolo === 'torre') {
    const torre = { ...app, voce: voce.id, numero: prossimoNumero(doc, voce.id), quantita: 1 }
    return adattaTorre(vecchia?.simbolo === 'torre' ? torre : { ...torre, alto: ALTEZZA_TORRE, pezzi: [] }, voce)
  }
  const appeso = strutturaDi(doc, app)
  const tipo = nuovoApparecchio(voce, app, prossimoNumero(doc, voce.id), app.quota)
  const ledwall = voce.simbolo === 'ledwall' && vecchia?.simbolo === 'ledwall'
  const n: Apparecchio = {
    ...senzaPezzi(app),
    voce: voce.id,
    numero: tipo.numero,
    larghezza: ledwall ? app.larghezza : tipo.larghezza,
    profondita: tipo.profondita,
    alto: ledwall ? app.alto : tipo.alto,
    quantita: (voce.simbolo === 'line-array') === (vecchia?.simbolo === 'line-array') ? app.quantita : tipo.quantita,
  }
  return appeso ? { ...n, quota: quotaAppeso(appeso, n, trovaVoce(doc, appeso.voce), attacco(doc, appeso, app)!) } : n
}

/** Ledwall: moduli in larghezza e in altezza */
export function moduli(app: Pick<Apparecchio, 'larghezza' | 'alto'>, voce: Pick<Voce, 'larghezza' | 'alto'>): { l: number; a: number } {
  return { l: Math.max(1, Math.round(app.larghezza / voce.larghezza)), a: Math.max(1, Math.round(app.alto / voce.alto)) }
}

/** Quanti articoli rappresenta un apparecchio */
export function quantitaApparecchio(app: Apparecchio, voce: Voce | null): number {
  if (voce?.simbolo === 'ledwall') {
    const m = moduli(app, voce)
    return m.l * m.a
  }
  return app.quantita
}

/** Quantità di un tipo: metri per le americane, pezzi per il resto (anche torri e motori) */
export function quantitaVoce(v: Pick<Voce, 'simbolo'>, q: number): string {
  return v.simbolo === 'americana' ? `${new Intl.NumberFormat('it-IT', { maximumFractionDigits: 1 }).format(q)} m` : `${q} pz`
}

/** Rinumera ogni tipo da sinistra a destra e dall'alto in basso */
export function rinumera(doc: Documento): Documento {
  const perVoce = new Map<string, Apparecchio[]>()
  // le torri tengono il loro numero: lo condividono con quelle che reggono le strutture
  for (const e of doc.elementi) if (e.tipo === 'apparecchio' && !e.pezzi) perVoce.set(e.voce, [...(perVoce.get(e.voce) ?? []), e])
  const numeri = new Map<string, number>()
  for (const lista of perVoce.values()) {
    // a righe di 1 m: prima quelli più in alto, poi da sinistra
    lista.sort((a, b) => Math.round(a.y) - Math.round(b.y) || a.x - b.x)
    lista.forEach((a, i) => numeri.set(a.id, i + 1))
  }
  return { ...doc, elementi: doc.elementi.map((e) => (e.tipo === 'apparecchio' ? { ...e, numero: numeri.get(e.id) ?? e.numero } : e)) }
}

// ---------------------------------------------------------------------
// Strutture: geometria
// ---------------------------------------------------------------------

/** Altezza di una torre messa da sola (si cambia aggiungendo e togliendo pezzi) */
export const ALTEZZA_TORRE = 6
/** Sbalzo massimo oltre l'ultimo sostegno (indicativo) */
export const SBALZO_MAX = 1

export { latiStruttura, ePiatta, type LatoMondo }

/** Lati che toccano ogni nodo */
export function gradoNodi(s: Pick<Struttura, 'nodi' | 'lati'>): number[] {
  const g = s.nodi.map(() => 0)
  for (const l of s.lati) {
    g[l.a]++
    g[l.b]++
  }
  return g
}

/** Ha almeno un anello chiuso (un ring)? */
export const eRing = (s: Pick<Struttura, 'nodi' | 'lati'>) => s.lati.length >= s.nodi.length

/** Centro del riquadro della struttura (per ruotarla) */
export function centroStruttura(s: Pick<Struttura, 'nodi' | 'lati'>): Punto {
  const r = riquadro(latiStruttura(s).flatMap((l) => l.punti()))
  return r ? { x: (r.minX + r.maxX) / 2, y: (r.minY + r.maxY) / 2 } : { x: 0, y: 0 }
}

/**
 * Ingombro «larghezza × profondità» lungo la direzione del lato dritto più
 * lungo (così un ring ruotato resta 15 × 8).
 */
export function misureStruttura(s: Pick<Struttura, 'nodi' | 'lati'>): { larghezza: number; profondita: number } {
  let dir = 0
  let lMax = -1
  for (const l of latiStruttura(s)) {
    if (l.curva !== 0) continue
    const L = l.piatto ? l.lunghezza : distanza(l.a, l.b)
    if (L > lMax + 1e-6) {
      lMax = L
      dir = Math.atan2(l.b.y - l.a.y, l.b.x - l.a.x)
    }
  }
  const punti = latiStruttura(s).flatMap((l) => l.punti()).map((p) => ruota(p, { x: 0, y: 0 }, -gradi(dir)))
  const r = riquadro(punti)
  if (!r) return { larghezza: 0, profondita: 0 }
  const lx = r.maxX - r.minX
  const ly = r.maxY - r.minY
  return { larghezza: Math.max(lx, ly), profondita: Math.min(lx, ly) }
}

/** «9,29 × 4,29 m», o «8 m» per un tratto dritto */
export function testoMisure(m: { larghezza: number; profondita: number }): string {
  const f = (n: number) => fmt.format(Math.round(n * 100) / 100)
  return m.profondita < 0.01 ? `${f(m.larghezza)} m` : `${f(m.larghezza)} × ${f(m.profondita)} m`
}

/** Nome libero per una struttura nuova: «Ring 2», «Americana 3» */
export function nomeNuovaStruttura(doc: Documento, ring: boolean | string): string {
  const usati = new Set(doc.elementi.flatMap((e) => (e.tipo === 'struttura' ? [e.nome] : [])))
  const radice = typeof ring === 'string' ? ring : ring ? 'Ring' : 'Americana'
  let n = 1
  while (usati.has(`${radice} ${n}`)) n++
  return `${radice} ${n}`
}

/** Struttura disegnata a tocchi: una spezzata (o un anello) */
export function nuovaStruttura(doc: Documento, voce: Voce, punti: Punto[], chiusa: boolean, quota: number): Struttura {
  const n = punti.length
  const chiudi = chiusa && n > 2
  return {
    id: nuovoId(),
    livello: 'allestimento',
    etichetta: '',
    note: '',
    tipo: 'struttura',
    voce: voce.id,
    nome: nomeNuovaStruttura(doc, chiudi),
    quota,
    nodi: punti,
    lati: Array.from({ length: chiudi ? n : n - 1 }, (_, i) => ({ a: i, b: (i + 1) % n, curva: 0 })),
    sostegni: [],
    modello: null,
    bloccata: false,
    nascosta: false,
  }
}

/** Posizione di un sostegno sulla pianta */
export function puntoSostegno(s: Pick<Struttura, 'nodi' | 'lati'>, x: Pick<Sostegno, 'lato' | 't'>): Punto {
  return latiStruttura(s)[x.lato].punto(x.t)
}

/** Su quale nodo sta il sostegno (null se a metà lato) */
export function nodoSostegno(s: Pick<Struttura, 'lati'>, x: Pick<Sostegno, 'lato' | 't'>): number | null {
  const l = s.lati[x.lato]
  if (x.t < 1e-3) return l.a
  if (x.t > 1 - 1e-3) return l.b
  return null
}

/** Punto (lato e t) che sta su un nodo */
function suNodo(s: Pick<Struttura, 'lati'>, nodo: number): { lato: number; t: number } | null {
  const i = s.lati.findIndex((l) => l.a === nodo || l.b === nodo)
  if (i < 0) return null
  return { lato: i, t: s.lati[i].a === nodo ? 0 : 1 }
}

export type Vicina = { punto: Punto; struttura: Struttura; lato: number; t: number; angolo: number }

/**
 * Struttura sotto il dito (entro 24 px, almeno 30 cm): punto sul suo asse. Le nascoste non contano.
 * px e minimo cambiano la tolleranza; solo = solo quella struttura.
 */
export function strutturaVicina(doc: Documento, p: Punto, k: number, escludi?: string, px = 24, minimo = 0.3, solo?: string): Vicina | null {
  let best: Vicina | null = null
  let dMin = Math.max(minimo, px / k)
  for (const e of doc.elementi) {
    if (e.tipo !== 'struttura' || e.id === escludi || e.nascosta || (solo && e.id !== solo)) continue
    for (const l of latiStruttura(e)) {
      const pr = l.proietta(p)
      if (pr.d < dMin) {
        dMin = pr.d
        best = { punto: pr.punto, struttura: e, lato: l.i, t: pr.t, angolo: l.direzione(pr.t) }
      }
    }
  }
  return best
}

/** Quota del fondo per un apparecchio appeso sotto la struttura, nel punto in cui sta */
export function quotaAppeso(s: Pick<Struttura, 'quota' | 'nodi' | 'lati'>, app: Pick<Apparecchio, 'alto'>, voce: Voce | null, dove: PuntoStruttura): number {
  const sotto = ePiatta(s) ? s.quota : profilo(s, voce).sotto(dove.lato, dove.t)
  return Math.max(0, Math.round((sotto - app.alto) * 100) / 100)
}

/** Il punto della struttura più vicino a p guardando dall'alto (se ce n'è più d'uno, il più in alto) */
export function puntoPiuVicino(s: Pick<Struttura, 'nodi' | 'lati'>, p: Punto): PuntoStruttura & { punto: Punto; d: number } {
  let best: (PuntoStruttura & { punto: Punto; d: number }) | null = null
  const lati = latiStruttura(s)
  for (const l of lati) {
    const pr = l.proietta(p)
    if (!best || pr.d < best.d - 1e-9 || (pr.d < best.d + 1e-6 && l.z(pr.t) > lati[best.lato].z(best.t) + 1e-6)) best = { lato: l.i, t: pr.t, punto: pr.punto, d: pr.d }
  }
  return best!
}

/** Appende l'apparecchio alla struttura vicina (posizione e quota); se non c'è, lo lascia com'è */
export function suStruttura(app: Apparecchio, doc: Documento, k: number): Apparecchio {
  const v = strutturaVicina(doc, app, k)
  if (!v) return app
  return { ...app, x: v.punto.x, y: v.punto.y, quota: quotaAppeso(v.struttura, app, trovaVoce(doc, v.struttura.voce), v) }
}

/** Dove è appeso un apparecchio: lato, posizione e rotazione rispetto al lato */
type Attacco = { lato: number; t: number; rot: number }

function attacco(doc: Pick<Documento, 'voci'>, s: Struttura, app: Apparecchio): Attacco | null {
  // una torre in piedi da sola sta a terra, anche se finisce sotto un'americana
  if (app.pezzi) return null
  let best: Attacco | null = null
  let dMin = 0.02
  if (!ePiatta(s)) {
    // in pendenza o su un arco conta anche l'altezza: si cerca il punto sotto cui è appeso
    const p = profilo(s, trovaVoce(doc, s.voce))
    const cima = app.quota + app.alto
    for (const l of latiStruttura(s)) {
      if (l.proietta(app).d >= dMin) continue
      const r = l.vicino((t) => {
        const q = l.punto(t)
        return Math.hypot(q.x - app.x, q.y - app.y, Math.max(p.sotto(l.i, t), app.alto) - cima)
      })
      if (r.d < dMin) {
        dMin = r.d
        best = { lato: l.i, t: r.t, rot: app.rotazione - l.direzione(r.t) }
      }
    }
    return best
  }
  if (Math.abs(app.quota - quotaAppeso(s, app, null, { lato: 0, t: 0 })) > 0.02) return null
  for (const l of latiStruttura(s)) {
    const pr = l.proietta(app)
    if (pr.d < dMin) {
      dMin = pr.d
      best = { lato: l.i, t: pr.t, rot: app.rotazione - l.direzione(pr.t) }
    }
  }
  return best
}

/** Gli apparecchi appesi a una struttura (sul suo asse, all'altezza che ha lì): si spostano con lei */
export function appesiA(doc: Documento, s: Struttura): Apparecchio[] {
  return doc.elementi.filter((e): e is Apparecchio => e.tipo === 'apparecchio' && !!attacco(doc, s, e))
}

/** La struttura a cui è appeso l'apparecchio (null se sta a terra o sul palco) */
export function strutturaDi(doc: Documento, app: Apparecchio): Struttura | null {
  return doc.elementi.find((e): e is Struttura => e.tipo === 'struttura' && !!attacco(doc, e, app)) ?? null
}

/**
 * Cosa si appende a un'americana: luci, casse, line array, proiettori e
 * televisori. Monitor da palco, sub, banchi, regia, quadri, seguipersona e
 * macchine del fumo stanno sempre a terra; ledwall e schermi si appendono
 * dal pannello (sono grandi: trascinandoli non si agganciano da soli).
 */
export const APPENDIBILI: ReadonlySet<Simbolo> = new Set<Simbolo>([
  'testa-spot',
  'testa-wash',
  'testa-beam',
  'par',
  'barra-led',
  'blinder',
  'strobo',
  'sagomatore',
  'line-array',
  'cassa',
  'proiettore',
  'monitor-video',
])
export const appendibile = (voce: Pick<Voce, 'simbolo'> | null | undefined) => !!voce && APPENDIBILI.has(voce.simbolo)

/**
 * Dove finisce un apparecchio messo in p:
 * - su una struttura: appeso sul suo asse, nel punto più vicino a p, sotto l'americana;
 * - senza struttura: sul piano sotto p (palco o pavimento), alla stessa altezza
 *   sopra il piano che aveva prima (uno stativo resta uno stativo); se era
 *   appeso, all'altezza solita del suo tipo.
 */
export function posaApparecchio(doc: Documento, app: Apparecchio, p: Punto, su: Struttura | null): Apparecchio {
  const tondo = (n: number) => Math.round(n * 100) / 100
  if (su) {
    const q = puntoPiuVicino(su, p)
    return { ...app, x: tondo(q.punto.x), y: tondo(q.punto.y), quota: quotaAppeso(su, app, trovaVoce(doc, su.voce), q) }
  }
  const voce = trovaVoce(doc, app.voce)
  const sopra = strutturaDi(doc, app) ? (voce ? SIMBOLI[voce.simbolo].quota : 0) : Math.max(0, app.quota - pianoSotto(doc, app))
  return { ...app, x: tondo(p.x), y: tondo(p.y), quota: tondo(pianoSotto(doc, p) + sopra) }
}

/** Le strutture entro la tolleranza del dito (24 px, almeno 20 cm) da p, con la loro distanza in metri */
export function struttureVicine(doc: Documento, p: Punto, k: number): Map<string, number> {
  const max = Math.max(0.2, 24 / k)
  const vicine = new Map<string, number>()
  for (const e of doc.elementi) {
    if (e.tipo !== 'struttura' || e.nascosta) continue
    const d = Math.min(...latiStruttura(e).map((l) => l.proietta(p).d))
    if (d < max) vicine.set(e.id, d)
  }
  return vicine
}

/**
 * Le strutture che erano già sopra l'apparecchio quando lo si è preso
 * (id → distanza di partenza) si «armano», cioè tornano buone per appenderlo,
 * quando il dito se ne allontana o ci si avvicina davvero (8 px). Cambia «ignora».
 */
export function armaStrutture(doc: Documento, ignora: Map<string, number>, p: Punto, k: number) {
  if (!ignora.size) return
  const vicine = struttureVicine(doc, p, k)
  for (const [id, d0] of [...ignora]) {
    const d = vicine.get(id)
    if (d === undefined || d < d0 - 8 / k) ignora.delete(id)
  }
}

/**
 * La struttura su cui si appende un apparecchio trascinato in p (pianta, k =
 * pixel per metro): solo per le cose che si appendono. Quella a cui è già
 * appeso tiene di più (si scorre lungo l'americana senza staccarsi).
 * «ignora»: strutture che erano già sopra l'apparecchio quando lo si è preso;
 * non lo prendono finché il dito non se ne allontana (si può far scivolare un
 * faro a terra sotto un'americana senza appenderlo).
 */
export function strutturaPerAppendere(doc: Documento, app: Apparecchio, p: Punto, k: number, ignora?: ReadonlyMap<string, number>): Vicina | null {
  if (!appendibile(trovaVoce(doc, app.voce))) return null
  const sua = strutturaDi(doc, app)
  const sua2 = sua && strutturaVicina(doc, p, k, undefined, 40, 0.3, sua.id)
  if (sua2) return sua2
  if (!ignora?.size) return strutturaVicina(doc, p, k, undefined, 24, 0.2)
  return strutturaVicina({ ...doc, elementi: doc.elementi.filter((e) => !ignora.has(e.id)) }, p, k, undefined, 24, 0.2)
}

/** Apparecchio trascinato in p sulla pianta: appeso alla struttura vicina (che si illumina) o sul piano sotto */
export function trascinaApparecchio(doc: Documento, app: Apparecchio, p: Punto, k: number, ignora?: ReadonlyMap<string, number>): { app: Apparecchio; su: Struttura | null } {
  const v = strutturaPerAppendere(doc, app, p, k, ignora)
  return { app: posaApparecchio(doc, app, v ? v.punto : p, v?.struttura ?? null), su: v?.struttura ?? null }
}

/** Cosa succede lasciando l'apparecchio lì (per l'avviso mentre si trascina) */
export function testoPosa(doc: Documento, app: Apparecchio, su: Struttura | null): string {
  if (su) return `Si appende a ${su.nome || 'la struttura'}`
  return pianoSotto(doc, app) > 0 ? 'Va sul palco' : 'Va a terra'
}

/** Gli apparecchi appoggiati sopra il palco (non quelli appesi alle strutture sopra di lui) */
export function sopraPalco(doc: Documento, palco: Oggetto): Apparecchio[] {
  if (palco.tipo !== 'palco') return []
  const appesi = new Set<string>()
  for (const s of doc.elementi) if (s.tipo === 'struttura') for (const a of appesiA(doc, s)) appesi.add(a.id)
  return doc.elementi.filter((e): e is Apparecchio => {
    if (e.tipo !== 'apparecchio' || appesi.has(e.id) || e.quota < palco.altezza - 0.02) return false
    return dentroOggetto(palco, e)
  })
}

/** Il punto p sta sopra l'oggetto, sulla pianta? */
function dentroOggetto(o: Oggetto, p: Punto): boolean {
  const loc = ruota(p, o, -o.rotazione)
  return Math.abs(loc.x - o.x) <= o.larghezza / 2 + 1e-6 && Math.abs(loc.y - o.y) <= o.profondita / 2 + 1e-6
}

/**
 * Il palco «prima» diventa «dopo» (spostato, ruotato, più alto o più basso;
 * null = tolto): chi ci sta sopra lo segue, nello stesso punto del palco e
 * alla stessa altezza sopra il piano. Gli altri oggetti cambiano e basta.
 */
export function trasformaOggetto(doc: Documento, prima: Oggetto, dopo: Oggetto | null): Documento {
  const elementi = dopo ? doc.elementi.map((e) => (e.id === prima.id ? dopo : e)) : doc.elementi.filter((e) => e.id !== prima.id)
  const sopra = sopraPalco(doc, prima)
  // gli oggetti da evento sul palco (bancone, persone…) vanno con lui; tendoni e alberi no, stanno a terra
  const arredi = dopo && prima.tipo === 'palco' ? doc.elementi.filter((e): e is Oggetto => eOggetto(e) && !!arredo(e) && arredo(e)?.uso !== 'libero' && dentroOggetto(prima, e)) : []
  if (!sopra.length && !arredi.length) return { ...doc, elementi }
  const nuovo: Documento = { ...doc, elementi }
  const mossi = new Map<string, Elemento>()
  if (dopo) {
    for (const a of arredi) {
      const loc = ruota(a, prima, -prima.rotazione)
      const p = ruota({ x: loc.x - prima.x + dopo.x, y: loc.y - prima.y + dopo.y }, dopo, dopo.rotazione)
      mossi.set(a.id, { ...a, x: Math.round(p.x * 1000) / 1000, y: Math.round(p.y * 1000) / 1000, rotazione: angoloNormale(Math.round((a.rotazione + dopo.rotazione - prima.rotazione) * 100) / 100) })
    }
  }
  for (const a of sopra) {
    let p: Punto = a
    let rotazione = a.rotazione
    if (dopo) {
      const loc = ruota(a, prima, -prima.rotazione)
      p = ruota({ x: loc.x - prima.x + dopo.x, y: loc.y - prima.y + dopo.y }, dopo, dopo.rotazione)
      rotazione = angoloNormale(Math.round((a.rotazione + dopo.rotazione - prima.rotazione) * 100) / 100)
    }
    const quota = Math.round((pianoSotto(nuovo, p) + Math.max(0, a.quota - prima.altezza)) * 100) / 100
    mossi.set(a.id, { ...a, x: Math.round(p.x * 1000) / 1000, y: Math.round(p.y * 1000) / 1000, rotazione, quota })
  }
  return { ...nuovo, elementi: elementi.map((e) => mossi.get(e.id) ?? e) }
}

/** Dove finisce un punto (lato, t) dopo che i lati sono cambiati (null = non c'è più) */
export type MappaLati = (lato: number, t: number) => { lato: number; t: number } | null

/** Una struttura girata nello spazio con «gira»: sezioni e archi restano messi com'erano rispetto a lei */
function giraLati(prima: Struttura, nodi: Nodo[], gira: (v: V3) => V3): Lato[] {
  const l0 = latiStruttura(prima)
  return prima.lati.map((_, i) => {
    const sporge = l0[i].sporge
    return orientato({ nodi, lati: prima.lati }, i, sporge && gira(sporge), gira(l0[i].su(0.5)))
  })
}

const angoloNormale = (g: number) => ((g % 360) + 540) % 360 - 180

/**
 * La struttura «prima» (com'è nel documento) diventa «dopo»: gli apparecchi
 * appesi la seguono, nello stesso punto del lato, con la stessa rotazione
 * rispetto al lato e alla nuova quota. «mappa» serve quando cambiano i lati.
 */
export function trasforma(doc: Documento, prima: Struttura, dopo: Struttura, mappa?: MappaLati): Documento {
  const nuovi = new Map<string, Apparecchio>()
  const voce = trovaVoce(doc, dopo.voce)
  for (const e of doc.elementi) {
    if (e.tipo !== 'apparecchio') continue
    const at = attacco(doc, prima, e)
    if (!at) continue
    const dove = mappa ? mappa(at.lato, at.t) : at
    const l = dove && latiStruttura(dopo)[dove.lato]
    if (!dove || !l) continue
    const p = l.punto(dove.t)
    const rotazione = angoloNormale(Math.round((l.direzione(dove.t) + at.rot) * 100) / 100)
    nuovi.set(e.id, { ...e, x: p.x, y: p.y, rotazione, quota: quotaAppeso(dopo, e, voce, dove) })
  }
  return { ...doc, elementi: doc.elementi.map((e) => (e.id === prima.id ? dopo : (nuovi.get(e.id) ?? e))) }
}

export function spostaStruttura(s: Struttura, dx: number, dy: number): Struttura {
  const sp = (p: Punto) => ({ x: p.x + dx, y: p.y + dy })
  return { ...s, nodi: s.nodi.map((p) => ({ ...p, ...sp(p) })), modello: s.modello && { ...s.modello, centro: sp(s.modello.centro) } }
}

/** Un giro qualunque nello spazio (in gradi attorno a «asse», che passa per il centro): pezzi e giunti restano quelli */
export function giraNelloSpazio(s: Struttura, voce: Voce | null, asse: V3, g: number): Struttura {
  const c = centroStruttura(s)
  const gira = (v: V3) => attorno(v, asse, g)
  const nodi = s.nodi.map((p): Nodo => {
    const v = gira([p.x - c.x, c.y - p.y, p.z ?? 0])
    return { ...p, x: c.x + v[0], y: c.y - v[1], z: v[2] }
  })
  const r = conBase({ ...s, nodi, lati: giraLati(s, nodi, gira), modello: null }, voce, profilo(s, voce).base)
  // il punto più basso resta all'altezza scritta
  return { ...r, quota: s.quota }
}

/** Ruota la struttura attorno a un centro (gradi, senso orario come la pianta) */
export function ruotaStruttura(s: Struttura, g: number, centro: Punto = centroStruttura(s)): Struttura {
  const nodi = s.nodi.map((p) => ({ ...p, ...ruota(p, centro, g) }))
  // un montante isolato non ha un lato vicino che gli dica come girarsi: gira con il resto
  const lati = ePiatta(s) ? s.lati : giraLati(s, nodi, (v) => attorno(v, SU, -g))
  return {
    ...s,
    nodi,
    lati,
    modello: s.modello && { ...s.modello, centro: ruota(s.modello.centro, centro, g), rotazione: angoloNormale(s.modello.rotazione + g) },
  }
}

/** Copia della struttura (spostata di d) con i suoi apparecchi appesi: numeri nuovi per sostegni e apparecchi */
export function duplicaStruttura(doc: Documento, s: Struttura, d: Punto = { x: 1, y: 1 }): { doc: Documento; copia: Struttura } {
  const numeri = new Map<string, number>()
  const numero = (voce: string) => {
    const n = numeri.get(voce) ?? prossimoNumero(doc, voce)
    numeri.set(voce, n + 1)
    return n
  }
  const base = spostaStruttura(s, d.x, d.y)
  const copia: Struttura = {
    ...base,
    id: nuovoId(),
    nome: nomeCopia(doc, s.nome),
    bloccata: false,
    nascosta: false,
    sostegni: s.sostegni.map((x) => ({ ...x, id: nuovoId(), numero: numero(x.voce) })),
  }
  const appesi = appesiA(doc, s).map((a): Apparecchio => ({ ...a, id: nuovoId(), x: a.x + d.x, y: a.y + d.y, numero: numero(a.voce) }))
  return { doc: { ...doc, elementi: [...doc.elementi, copia, ...appesi] }, copia }
}

function nomeCopia(doc: Documento, nome: string): string {
  const usati = new Set(doc.elementi.flatMap((e) => (e.tipo === 'struttura' ? [e.nome] : [])))
  const radice = nome.replace(/\s+\(\d+\)$/, '')
  let n = 2
  while (usati.has(`${radice} (${n})`)) n++
  return `${radice} (${n})`
}

/** Sostegni portati sui lati nuovi (quelli che non hanno più un posto si tolgono) */
export function conSostegni(s: Struttura, lati: Lato[], nodi: Nodo[], mappa: MappaLati): Struttura {
  const sostegni = s.sostegni.flatMap((x) => {
    const m = mappa(x.lato, x.t)
    return m ? [{ ...x, lato: m.lato, t: m.t }] : []
  })
  return { ...s, nodi, lati, sostegni, modello: null }
}

/** Aggiunge un nodo a metà del lato i (che diventa due lati) */
export function spezzaLato(s: Struttura, i: number): { struttura: Struttura; mappa: MappaLati } {
  const r = spezzaLatoIn(s, i, 0.5)
  return { struttura: r.struttura, mappa: r.mappa }
}

/**
 * Aggiunge un nodo sul lato i a t (0…1): il lato diventa due (il primo resta
 * al posto i, il secondo va in fondo). Un lato curvo resta un arco con lo
 * stesso raggio. Si toglie la composizione salvata (i pezzi si rifanno).
 */
function spezzaLatoIn(s: Struttura, i: number, t: number): { struttura: Struttura; mappa: MappaLati; nodo: number } {
  const l = s.lati[i]
  const asse = latiStruttura(s)[i]
  const m = asse.nodo(t)
  let c1 = 0
  let c2 = 0
  if (l.curva !== 0) {
    // freccia di un arco di quella lunghezza, dallo stesso raggio
    const r = asse.raggio
    const L = asse.lunghezza
    const freccia = (len: number) => Math.sign(l.curva) * r * (1 - Math.cos(len / r / 2))
    c1 = freccia(t * L)
    c2 = freccia((1 - t) * L)
  }
  const nuovo = s.nodi.length
  const n = s.lati.length
  const lati: Lato[] = s.lati.map((x, k) => (k === i ? { a: l.a, b: nuovo, curva: c1, ...(l.giro ? { giro: l.giro } : {}) } : x))
  lati.push({ a: nuovo, b: l.b, curva: c2, ...(l.giro ? { giro: l.giro } : {}) })
  if (!asse.piatto) {
    const g = { nodi: [...s.nodi, m], lati }
    for (const [k, u] of [[i, t / 2], [n, (1 + t) / 2]] as const) lati[k] = orientato(g, k, asse.fuori(u), asse.su(u))
  }
  const mappa: MappaLati = (lato, u) => (lato !== i ? { lato, t: u } : u < t ? { lato: i, t: u / t } : { lato: n, t: (u - t) / (1 - t) })
  return { struttura: conSostegni(s, lati, [...s.nodi, m], mappa), mappa, nodo: nuovo }
}

/** Punto di una struttura: sul lato «lato» a t (0 e 1 = sui nodi) */
export type PuntoStruttura = { lato: number; t: number }

/**
 * Punto della struttura sotto il dito (k = pixel per metro): sul nodo se è
 * entro 14 px, altrimenti sul lato ai 5 cm. Con «da» (il primo punto di un
 * traverso) si raddrizza: se il punto a squadra sul lato è entro 30 px, va lì.
 * Null se il dito è lontano dalla struttura (oltre 30 px, almeno 40 cm).
 */
export function puntoSuStruttura(s: Struttura, p: Punto, k: number, da?: Punto): (PuntoStruttura & { punto: Punto }) | null {
  const best = puntoPiuVicino(s, p)
  if (best.d > Math.max(0.4, 30 / k)) return null
  const l = latiStruttura(s)[best.lato]
  const L = Math.max(l.lunghezza, 1e-6)
  const nodo = [l.a, l.b].findIndex((n) => distanza(n, p) < 14 / k)
  let t = nodo === 0 ? 0 : nodo === 1 ? 1 : best.t
  let squadra = false
  if (nodo < 0 && da) {
    const piede = l.proietta(da)
    if (distanza(piede.punto, p) < 30 / k) {
      t = piede.t
      squadra = true
    }
  }
  // ai 5 cm lungo il lato (non a squadra: lì conta stare dritti)
  if (!squadra && t > 0 && t < 1) t = Math.min(1, Math.max(0, (Math.round((t * L) / PASSO) * PASSO) / L))
  return { lato: best.lato, t, punto: l.punto(t) }
}

/**
 * Toglie il nodo i: se ci passano due lati diventano uno (dritto), se è
 * un'estremità si toglie il suo lato. Null se non si può (incrocio di tre o
 * più lati, o la struttura sparirebbe).
 */
export function togliNodo(s: Struttura, i: number): { struttura: Struttura; mappa: MappaLati } | null {
  const toccano = s.lati.map((l, k) => ({ l, k })).filter(({ l }) => l.a === i || l.b === i)
  const indice = (j: number) => (j > i ? j - 1 : j)
  const nodi = s.nodi.filter((_, k) => k !== i)
  if (toccano.length === 1) {
    if (s.lati.length === 1) return null
    const via = toccano[0].k
    const lati = s.lati.filter((_, k) => k !== via).map((l) => ({ ...l, a: indice(l.a), b: indice(l.b) }))
    const mappa: MappaLati = (lato, t) => (lato === via ? null : { lato: lato > via ? lato - 1 : lato, t })
    return { struttura: conSostegni(s, lati, nodi, mappa), mappa }
  }
  if (toccano.length !== 2) return null
  const [p, q] = toccano
  const x = p.l.a === i ? p.l.b : p.l.a
  const y = q.l.a === i ? q.l.b : q.l.a
  if (x === y || s.lati.some((l, k) => k !== p.k && k !== q.k && ((l.a === x && l.b === y) || (l.a === y && l.b === x)))) return null
  const Lp = latiStruttura(s)[p.k].lunghezza
  const Lq = latiStruttura(s)[q.k].lunghezza
  const tot = Lp + Lq || 1
  // il lato nuovo va da x a y e prende il posto di p; q sparisce
  const lati: Lato[] = []
  const nuovoIndice: number[] = []
  s.lati.forEach((l, k) => {
    if (k === q.k) {
      nuovoIndice.push(-1)
      return
    }
    nuovoIndice.push(lati.length)
    lati.push(k === p.k ? { a: indice(x), b: indice(y), curva: 0 } : { ...l, a: indice(l.a), b: indice(l.b) })
  })
  const mappa: MappaLati = (lato, t) => {
    if (lato === p.k) return { lato: nuovoIndice[p.k], t: ((p.l.a === x ? t : 1 - t) * Lp) / tot }
    if (lato === q.k) return { lato: nuovoIndice[p.k], t: (Lp + (q.l.a === i ? t : 1 - t) * Lq) / tot }
    return { lato: nuovoIndice[lato], t }
  }
  return { struttura: conSostegni(s, lati, nodi, mappa), mappa }
}

/** Chiude ad anello una struttura aperta con due sole estremità */
export function chiudiAnello(s: Struttura): Struttura | null {
  const g = gradoNodi(s)
  const estremi = g.flatMap((n, i) => (n === 1 ? [i] : []))
  if (estremi.length !== 2 || s.nodi.length < 3) return null
  const [u, v] = estremi
  const fine = s.lati.findIndex((l) => l.b === v) >= 0 ? v : u
  const inizio = fine === v ? u : v
  return { ...s, lati: [...s.lati, { a: fine, b: inizio, curva: 0 }], modello: null }
}

/** Apre un anello semplice togliendo l'ultimo lato (i sostegni sui suoi nodi restano) */
export function apriAnello(s: Struttura): { struttura: Struttura; mappa: MappaLati } | null {
  const g = gradoNodi(s)
  if (s.lati.length !== s.nodi.length || g.some((n) => n !== 2) || s.lati.length < 3) return null
  const via = s.lati.length - 1
  const tolto = s.lati[via]
  const lati = s.lati.slice(0, via)
  const resto = { lati }
  const mappa: MappaLati = (lato, t) => {
    if (lato !== via) return { lato, t }
    if (t < 1e-3) return suNodo(resto, tolto.a)
    if (t > 1 - 1e-3) return suNodo(resto, tolto.b)
    return null
  }
  return { struttura: conSostegni(s, lati, s.nodi, mappa), mappa }
}

/** Sposta un nodo (la struttura diventa «forma libera») */
export function spostaNodo(s: Struttura, i: number, p: Punto & { z?: number }): Struttura {
  return { ...s, nodi: s.nodi.map((q, k) => (k === i ? { ...q, x: p.x, y: p.y, ...(p.z === undefined ? {} : { z: p.z }) } : q)), modello: null }
}

/** Corda di un lato: metri in linea d'aria da un nodo all'altro */
export const corda = (s: Pick<Struttura, 'nodi' | 'lati'>, i: number) => {
  const { a, b } = s.lati[i]
  return Math.hypot(s.nodi[b].x - s.nodi[a].x, s.nodi[b].y - s.nodi[a].y, (s.nodi[b].z ?? 0) - (s.nodi[a].z ?? 0))
}

/**
 * Lato i curvato con raggio r (0 = dritto; meno di metà corda = mezzo
 * cerchio). Un lato dritto che diventa curvo sporge verso l'esterno.
 */
export function curvaLato(s: Struttura, i: number, r: number): Struttura {
  const l = s.lati[i]
  const a = s.nodi[l.a]
  const b = s.nodi[l.b]
  const c = corda(s, i)
  let curva = 0
  if (r > 0 && c > 1e-6) {
    let segno = Math.sign(l.curva)
    if (!segno) {
      const centro = centroStruttura(s)
      // normale a destra di a→b (y verso il basso): (−dy, dx)
      const n = { x: -(b.y - a.y), y: b.x - a.x }
      segno = n.x * ((a.x + b.x) / 2 - centro.x) + n.y * ((a.y + b.y) / 2 - centro.y) >= 0 ? 1 : -1
    }
    const f = frecciaDaRaggio(c, Math.max(r, c / 2)) || c / 2
    curva = segno * Math.round(f * 10000) / 10000
  }
  return { ...s, lati: s.lati.map((x, k) => (k === i ? { ...x, curva } : x)), modello: null }
}

/** Lato i lungo «lunghezza» (sull'asse) partendo dal nodo «da»: si sposta l'altro nodo (curvo: stessa forma, in scala) */
export function lunghezzaLatoDa(s: Struttura, voce: Voce | null, i: number, da: number, lunghezza: number): Struttura {
  const l = s.lati[i]
  const altro = l.a === da ? l.b : l.a
  const p = s.nodi[da]
  const q = s.nodi[altro]
  const attuale = latiStruttura(s)[i].lunghezza
  if (attuale < 1e-6) return s
  const f = lunghezza / attuale
  const z = (p.z ?? 0) + ((q.z ?? 0) - (p.z ?? 0)) * f
  const nodi = s.nodi.map((x, k) => (k === altro ? { ...x, x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f, ...(z || x.z ? { z } : {}) } : x))
  const r: Struttura = { ...s, nodi, lati: s.lati.map((x, k) => (k === i ? { ...x, curva: x.curva * f } : x)), modello: null }
  return ePiatta(s) ? r : conBase(r, voce, profilo(s, voce).base)
}

/** Sostegno sul nodo i (null se c'è già un sostegno di quel tipo) */
export function sostegnoSulNodo(doc: Documento, s: Struttura, voce: Voce, i: number): Sostegno | null {
  if (s.sostegni.some((x) => x.voce === voce.id && nodoSostegno(s, x) === i)) return null
  const dove = suNodo(s, i)
  return dove ? { id: nuovoId(), voce: voce.id, numero: prossimoNumero(doc, voce.id), ...dove } : null
}

/** Strutture nascoste e i loro apparecchi appesi: non si vedono in modifica e nel 3D (nel materiale e nel PDF contano) */
export function nascosti(doc: Documento): Set<string> {
  const ids = new Set<string>()
  for (const e of doc.elementi) {
    if (e.tipo !== 'struttura' || !e.nascosta) continue
    ids.add(e.id)
    for (const a of appesiA(doc, e)) ids.add(a.id)
  }
  return ids
}

/** Sostegno nuovo nel punto più vicino a p (sui nodi se è lì vicino) */
export function nuovoSostegno(doc: Documento, s: Struttura, voce: Voce, p: Punto, k: number): Sostegno | null {
  if (!s.lati.length) return null
  const best = puntoPiuVicino(s, p)
  const l = latiStruttura(s)[best.lato]
  // vicino a un nodo (entro 14 px) va sul nodo; altrimenti ai 5 cm lungo il lato
  const vicino = 14 / k / Math.max(l.lunghezza, 1e-6)
  let t = best.t < vicino ? 0 : best.t > 1 - vicino ? 1 : Math.round((best.t * l.lunghezza) / 0.05) * (0.05 / l.lunghezza)
  t = Math.min(1, Math.max(0, t))
  return { id: nuovoId(), voce: voce.id, numero: prossimoNumero(doc, voce.id), lato: best.lato, t }
}

/** Un sostegno per ogni nodo (es. torri agli angoli, motori agli angoli) */
export function sostegniAiNodi(doc: Documento, s: Struttura, voce: Voce): Struttura {
  let n = prossimoNumero(doc, voce.id)
  const occupati = new Set(s.sostegni.map((x) => nodoSostegno(s, x)).filter((x): x is number => x !== null))
  const nuovi: Sostegno[] = []
  s.nodi.forEach((_, i) => {
    if (occupati.has(i)) return
    const dove = suNodo(s, i)
    if (dove) nuovi.push({ id: nuovoId(), voce: voce.id, numero: n++, ...dove })
  })
  return { ...s, sostegni: [...s.sostegni, ...nuovi] }
}

// ---------------------------------------------------------------------
// Composizione con i pezzi del magazzino
// ---------------------------------------------------------------------

const PASSO = 0.05

export type Composizione = {
  /** quanti pezzi per ogni lunghezza (indice = posizione nell'elenco) */
  conta: number[]
  /** lunghezza ottenuta (può superare di poco quella chiesta) */
  totale: number
}

/**
 * Pezzi per fare una lunghezza: prima la misura esatta col minor numero di
 * pezzi, altrimenti la più corta che la supera. Lunghezze ai 5 cm.
 */
export function componi(lunghezza: number, pezzi: number[]): Composizione | null {
  const P = pezzi.map((p) => Math.max(1, Math.round(p / PASSO)))
  if (!P.length) return null
  const T = Math.max(0, Math.round(lunghezza / PASSO))
  if (T === 0) return { conta: P.map(() => 0), totale: 0 }
  const limite = T + Math.max(...P)
  const minimo = new Array<number>(limite + 1).fill(Infinity)
  const scelta = new Array<number>(limite + 1).fill(-1)
  minimo[0] = 0
  for (let t = 1; t <= limite; t++) {
    for (let i = 0; i < P.length; i++) {
      if (P[i] <= t && minimo[t - P[i]] + 1 < minimo[t]) {
        minimo[t] = minimo[t - P[i]] + 1
        scelta[t] = i
      }
    }
  }
  let t = T
  while (t <= limite && !Number.isFinite(minimo[t])) t++
  if (t > limite) return null
  const conta = P.map(() => 0)
  const totale = t
  while (t > 0) {
    conta[scelta[t]]++
    t -= P[scelta[t]]
  }
  return { conta, totale: totale * PASSO }
}

const giaCurvi = new Map<string, number[] | null>()

/**
 * Pezzi curvi per fare un arco: si contano i gradi, non i centimetri (quattro
 * curvi da 45° sono mezzo cerchio). Precisi col minor numero di pezzi, altrimenti
 * i primi che lo superano.
 */
export function componiCurvi(lunghezza: number, raggio: number, pezzi: number[]): Composizione | null {
  if (!pezzi.length) return null
  const decimi = (L: number) => Math.max(1, Math.round(((L / raggio) * 1800) / Math.PI))
  const P = pezzi.map(decimi)
  const T = decimi(lunghezza)
  const chiave = `${T}|${P.join()}`
  const con = (conta: number[] | null) => conta && { conta, totale: conta.reduce((n, k, i) => n + k * pezzi[i], 0) }
  const gia = giaCurvi.get(chiave)
  if (gia !== undefined) return con(gia)
  if (giaCurvi.size > 500) giaCurvi.clear()
  const limite = T + Math.max(...P)
  const minimo = new Array<number>(limite + 1).fill(Infinity)
  const scelta = new Array<number>(limite + 1).fill(-1)
  minimo[0] = 0
  for (let t = 1; t <= limite; t++) for (let i = 0; i < P.length; i++) if (P[i] <= t && minimo[t - P[i]] + 1 < minimo[t]) [minimo[t], scelta[t]] = [minimo[t - P[i]] + 1, i]
  // due decimi di grado in meno sono il gioco degli spinotti
  let t = Math.max(1, T - 2)
  while (t <= limite && !Number.isFinite(minimo[t])) t++
  const conta = t <= limite ? P.map(() => 0) : null
  if (conta) for (; t > 0; t -= P[scelta[t]]) conta[scelta[t]]++
  giaCurvi.set(chiave, conta)
  return con(conta)
}

const fmt = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2 })
const m = (n: number) => `${fmt.format(Math.round(n * 100) / 100)} m`

/** Pezzi utilizzabili per un tratto: diritti, o curvi con lo stesso raggio (3 % di tolleranza) */
export function pezziPer(voce: Pick<Voce, 'pezzi'>, raggio: number): Pezzo[] {
  if (raggio <= 0) return voce.pezzi.filter((p) => p.raggio === 0)
  return voce.pezzi.filter((p) => p.raggio > 0 && Math.abs(p.raggio - raggio) <= Math.max(0.05, raggio * 0.03))
}

/** «3 × 3 m + 1 × 1 m» per un tratto */
export function testoComposizione(l: number, pezzi: Pezzo[]): string {
  const c = componi(l, pezzi.map((p) => p.lunghezza))
  if (!c) return ''
  const parti = c.conta.flatMap((n, i) => (n ? [`${n} × ${fmt.format(pezzi[i].lunghezza)} m`] : []))
  const extra = c.totale - l > PASSO / 2 ? ` (${fmt.format(c.totale)} m)` : ''
  return parti.join(' + ') + extra
}

/**
 * Pezzi salvati nel lato (dal modello) contati per lunghezza: null se non
 * tornano più con il lato (cambiato a mano) o se il tipo non li ha.
 */
function pezziScelti(scelti: number[] | undefined, L: number, disponibili: Pezzo[]): number[] | null {
  if (!scelti?.length) return null
  const somma = scelti.reduce((t, x) => t + x, 0)
  if (Math.abs(somma - L) > 0.01) return null
  const conta = disponibili.map(() => 0)
  for (const x of scelti) {
    const i = disponibili.findIndex((p) => Math.abs(p.lunghezza - x) < 0.005)
    if (i < 0) return null
    conta[i]++
  }
  return conta
}

/**
 * Cosa c'è su un nodo. tipo «manca» = nessun pezzo del catalogo va bene lì;
 * «vecchio» = disegno di prima, si conta ancora il pezzo di allora anche se non
 * va bene. cubo = si monta (o si contava) come un cubo.
 */
export type GiuntoNodo = {
  nodo: number
  tipo: 'pezzo' | 'vecchio' | 'manca'
  cubo: boolean
  nome: string
  articolo: ArticoloRif | null
  /** pezzo del catalogo, come è girato e quale attacco prende ogni lato */
  incastro: Incastro | null
  /** i lati che arrivano qui (capo 0 = cominciano qui, 1 = finiscono qui), e quanto il giunto «mangia» di ognuno */
  lati: { lato: number; capo: 0 | 1; ingombro: number }[]
  /** gli altri pezzi della serie che andrebbero bene */
  altri: Incastro[]
  /** cosa manca, e cosa c'è di più vicino */
  testo: string
  vicini: string
}

type OpzioniGiunti = {
  /** pezzi liberi in magazzino: si preferiscono */
  liberi?: ReadonlyMap<string, number> | null
  /** direzione di un lato in piano al posto di quella disegnata (mentre lo si raddrizza) */
  direzioni?: (lato: number) => Punto | null
}

/** Direzione di un lato nello spazio uscendo da un capo, e dove guarda il «su» della sua sezione */
export function viaLato(s: Pick<Struttura, 'nodi' | 'lati'>, i: number, capo: 0 | 1, o: OpzioniGiunti = {}): Via {
  const l = latiStruttura(s)[i]
  const dritta = l.curva === 0 && l.piatto ? o.direzioni?.(i) : null
  if (!dritta) {
    const d = l.d(capo)
    return { d: capo ? [-d[0], -d[1], d[2] ? -d[2] : 0] : d, su: l.su(capo) }
  }
  const g = Math.atan2(dritta.y, dritta.x)
  const avanti: V3 = [Math.cos(g), -Math.sin(g), 0]
  const giro = s.lati[i].giro
  return { d: capo ? [-avanti[0], -avanti[1], 0] : avanti, su: giro ? attorno(SU, avanti, giro) : SU }
}

/** Angoli tra un lato e l'altro attorno al nodo, in ordine: dicono se i lati sono ancora messi come prima */
export function gradiAttorno(vie: Via[]): number[] {
  const v = vie.filter((x) => Math.abs(x.d[2]) < 0.2).map((x) => (Math.atan2(x.d[1], x.d[0]) * 180) / Math.PI).sort((a, b) => a - b)
  return v.map((g, i) => Math.round((i ? g - v[i - 1] : g + 360 - v[v.length - 1]) * 10) / 10).sort((a, b) => a - b)
}

const giaFatti = new WeakMap<Struttura, { voce: Voce | null; voci: Voce[]; r: (GiuntoNodo | null)[] }>()

/**
 * Cosa c'è su ogni nodo: il pezzo del catalogo i cui attacchi combaciano con i
 * lati che ci arrivano (americane/giunti.ts). Dove l'americana gira si preferisce
 * il giunto scelto nel tipo; con una torre in americana tutti cubi, se ci sono:
 * il cubo sta in cima alla torre e l'anello si chiude. In linea, tra due lati già
 * montati a pezzi, un punto è un cubo (serve a chiudere l'anello). Un pezzo scelto
 * a mano resta finché va bene.
 */
export function giunti(s: Struttura, voce: Voce | null, voci: Voce[], o: OpzioniGiunti = {}): (GiuntoNodo | null)[] {
  const semplice = !o.liberi && !o.direzioni
  const fatto = semplice ? giaFatti.get(s) : undefined
  if (fatto && fatto.voce === voce && fatto.voci === voci) return fatto.r
  const arrivano: { lato: number; capo: 0 | 1 }[][] = s.nodi.map(() => [])
  const montati = s.nodi.map(() => true)
  s.lati.forEach((l, lato) => {
    if (l.curva !== 0 || !l.pezzi) montati[l.a] = montati[l.b] = false
    arrivano[l.a].push({ lato, capo: 0 })
    arrivano[l.b].push({ lato, capo: 1 })
  })
  const torri = new Set<number>()
  for (const x of s.sostegni) {
    const n = nodoSostegno(s, x)
    if (n !== null && voci.find((v) => v.id === x.voce)?.simbolo === 'torre') torri.add(n)
  }
  const serie = voce && serieDi(voce)
  // un tipo fatto con le misure a mano ha solo il cubo e l'angolo a 90°: lì vale la regola di sempre
  const aMano = !serie || eDaMisure(serie)
  const preferito: 'cubo' | 'angolo' = !voce || (torri.size > 0 && voce.cubo && aMano) ? 'cubo' : voce.giunto === 'angolo' ? (voce.angolo || !voce.cubo ? 'angolo' : 'cubo') : voce.cubo || !voce.angolo ? 'cubo' : 'angolo'
  const mezzo = (voce?.larghezza ?? 0.29) / 2

  const r = arrivano.map((lati, nodo): GiuntoNodo | null => {
    const torre = torri.has(nodo)
    if (!lati.length || (lati.length === 1 && !torre)) return null
    const vie: Via[] = lati.map((x) => viaLato(s, x.lato, x.capo, o))
    const scelto = s.nodi[nodo].giunto
    const base = { nodo, altri: [] as Incastro[], testo: '', vicini: '' }
    const uguali = (k: number) => lati.map((x) => ({ ...x, ingombro: k }))
    if (scelto && 'vecchio' in scelto && voce) {
      const ora = gradiAttorno(vie)
      if (ora.length === scelto.gradi.length && ora.every((g, i) => Math.abs(g - scelto.gradi[i]) < 0.5)) {
        const cubo = scelto.vecchio === 'cubo'
        const articolo = cubo ? voce.cubo : voce.angolo
        const m = mancante(serie!, torre ? [...vie, { d: GIU, su: null }] : vie)
        return { ...base, tipo: 'vecchio', cubo, nome: articolo?.nome ?? (cubo ? 'Cubo' : 'Angolo 2 vie 90°'), articolo, incastro: null, lati: uguali(cubo ? mezzo : voce.braccio), testo: m.testo, vicini: m.vicini }
      }
    }
    // nei disegni fatti con le misure a mano vale la larghezza di sempre (5°)
    const inLinea = lati.length === 2 && gradiTra(vie[0].d, vie[1].d) > (aMano ? 175 : 179)
    if (inLinea && serie && !stessaSezione(serie.sezione, vie[0], vie[1])) {
      const vicini = serie.sezione.forma === 'triangolare' ? 'L’apice deve guardare dalla stessa parte' : 'I pezzi si attaccano solo se sono girati uguale'
      return { ...base, tipo: 'manca', cubo: false, nome: 'Manca', articolo: null, incastro: null, lati: uguali(0), testo: 'Due lati in linea hanno la sezione girata in modo diverso', vicini }
    }
    if (inLinea && !torre && !montati[nodo]) return null
    if (torre) vie.push({ d: GIU, su: null })
    if (!serie) return { ...base, tipo: 'pezzo', cubo: true, nome: 'Cubo', articolo: null, incastro: null, lati: uguali(mezzo) }
    const qui = lati.length >= 3 || torre || inLinea ? 'cubo' : preferito
    let tutti = incastri(serie, vie, inLinea && aMano ? 5 : undefined)
    if (aMano) tutti = tutti.filter((i) => (i.pezzo.tipo === 'cubo') === (qui === 'cubo'))
    const i = scegli(serie, tutti, { mano: scelto && 'pezzo' in scelto ? scelto.pezzo : undefined, preferito: inLinea ? 'cubo' : preferito, liberi: o.liberi })
    if (i) return { ...base, tipo: 'pezzo', cubo: i.pezzo.tipo === 'cubo', nome: i.pezzo.nome, articolo: articoloIncastro(serie, i), incastro: i, lati: lati.map((x, k) => ({ ...x, ingombro: braccio(i, k) })), altri: tutti.filter((x) => x !== i) }
    // in linea e senza niente da reggere i due pezzi si attaccano tra loro
    if (inLinea && !torre) return null
    const m = mancante(serie, vie)
    return {
      ...base,
      tipo: 'manca',
      cubo: false,
      nome: 'Manca',
      articolo: null,
      incastro: null,
      // quanto serve perché i lati non si tocchino tra loro
      lati: lati.map((x, k) => ({ ...x, ingombro: Math.min(0.6, Math.max(0, ...vie.flatMap((v, q) => (q === k ? [] : [mezzo / Math.tan(Math.max(0.1, (gradiTra(v.d, vie[k].d) * Math.PI) / 360))])))) })),
      testo: m.testo,
      vicini: m.vicini,
    }
  })
  if (semplice) giaFatti.set(s, { voce, voci, r })
  return r
}

/** Quanto i giunti «mangiano» di ogni lato, dal nodo a e dal nodo b */
export function ingombri(s: Struttura, voci: Voce[], o: OpzioniGiunti = {}): { a: number[]; b: number[] } {
  const r = { a: s.lati.map(() => 0), b: s.lati.map(() => 0) }
  for (const g of giunti(s, voci.find((v) => v.id === s.voce) ?? null, voci, o)) for (const l of g?.lati ?? []) r[l.capo ? 'b' : 'a'][l.lato] = l.ingombro
  return r
}

/** Sceglie a mano il pezzo di un nodo (null = torna a deciderlo l'app) */
export const scegliGiunto = (s: Struttura, nodo: number, pezzo: string | null): Struttura => ({
  ...s,
  nodi: s.nodi.map((p, i) => {
    if (i !== nodo) return p
    const { giunto: _, ...resto } = p
    return pezzo ? { ...resto, giunto: { pezzo } } : resto
  }),
})

export type VersoSezione = 'su' | 'giu' | 'dentro' | 'fuori'

/** Da che parte guarda la sezione (l'apice di una triangolare) in tutta la struttura. Dentro = verso il centro */
export function giraSezione(s: Struttura, verso: VersoSezione): Struttura {
  const c = centroStruttura(s)
  const piatta = ePiatta(s)
  const assi = latiStruttura({ nodi: s.nodi, lati: s.lati.map((l) => ({ ...l, giro: 0 })) })
  const zz = s.nodi.map((p) => p.z ?? 0)
  const centro = daPianta(c, (Math.min(...zz) + Math.max(...zz)) / 2)
  const lati = s.lati.map((l, i) => {
    const { giro: _, ...resto } = l
    if (!piatta) {
      // nello spazio si prova a girarla di quarto in quarto, e si tiene quella che guarda meglio
      const verso3 = verso === 'su' ? SU : verso === 'giu' ? GIU : meno(centro, assi[i].p(0.5))
      const segno = verso === 'fuori' ? -1 : 1
      const voti = [0, 90, 180, 270].map((g) => ({ g, v: segno * scalare(attorno(assi[i].su(0.5), assi[i].d(0.5), g), verso3) }))
      const g = voti.reduce((m, x) => (x.v > m.v + 1e-6 ? x : m)).g
      return g ? { ...resto, giro: g } : resto
    }
    if (verso === 'su') return resto
    if (verso === 'giu') return { ...resto, giro: 180 }
    const a = s.nodi[l.a]
    const b = s.nodi[l.b]
    // il centro sta a destra andando da a verso b? (y in giù)
    const destra = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) >= 0
    return { ...resto, giro: destra === (verso === 'dentro') ? 90 : 270 }
  })
  return { ...s, lati }
}

/** Come guarda adesso (null = lati messi in modi diversi) */
export function versoSezione(s: Struttura): VersoSezione | null {
  const uguale = (x: Struttura) => x.lati.every((l, i) => (l.giro ?? 0) === (s.lati[i].giro ?? 0))
  return (['su', 'giu', 'dentro', 'fuori'] as const).find((v) => uguale(giraSezione(s, v))) ?? null
}

const elencoPunti = (n: number[]) => (n.length === 1 ? `punto ${n[0]}` : `punti ${n.slice(0, -1).join(', ')} e ${n[n.length - 1]}`)

/**
 * Fin dove arriva una torre, da terra. Sotto un cubo arriva a filo del fondo
 * dell'americana; un angolo con la gamba in giù scende più in basso, e la torre è
 * più corta di quel tanto.
 */
export function cimaTorre(s: Struttura, voci: Voce[], x: Pick<Sostegno, 'lato' | 't'>): number {
  const voce = voci.find((v) => v.id === s.voce) ?? null
  const p = profilo(s, voce)
  const n = nodoSostegno(s, x)
  const g = n === null ? null : giunti(s, voce, voci)[n]
  // su un nodo conta il lato che scende di più, qualunque sia quello a cui la torre è segnata
  const sotto = n === null || p.piatta ? p.sotto(x.lato, x.t) : p.nodo(n)
  // la gamba è la via in più, dopo quelle dei lati
  if (g?.incastro && g.incastro.vie.length > g.lati.length) {
    const cima = Math.round((p.asse(x.lato, x.t) - braccio(g.incastro, g.lati.length)) * 1000) / 1000
    if (Math.abs(cima - sotto) > 0.005) return Math.max(0, cima)
  }
  return sotto
}

/** Il lato è in piano in quel punto? Solo lì una torre a metà lato ha il suo cubo */
const inPiano = (s: Struttura, x: Pick<Sostegno, 'lato' | 't'>) => Math.abs(latiStruttura(s)[x.lato].d(x.t)[2]) < 0.0175

/** «Manca un angolo a 2 vie da 100° (punti 2 e 5). I più vicini: 90° e 120°» */
function avvisiGiunti(g: (GiuntoNodo | null)[]): string[] {
  const gruppi = new Map<string, { g: GiuntoNodo; punti: number[] }>()
  for (const x of g) {
    if (!x || x.tipo === 'pezzo') continue
    const k = `${x.tipo}|${x.nome}|${x.testo}`
    const r = gruppi.get(k) ?? { g: x, punti: [] }
    r.punti.push(x.nodo + 1)
    gruppi.set(k, r)
  }
  return [...gruppi.values()].map(({ g: x, punti }) =>
    x.tipo === 'manca'
      ? `${x.testo} (${elencoPunti(punti)}). ${x.vicini}`
      : `${x.testo} (${elencoPunti(punti)}). ${x.vicini}. ${x.articolo ? `Nel materiale c’è ancora «${x.articolo.nome}», contato prima: qui non va bene` : 'Le misure sono ancora quelle di prima'}`,
  )
}

/** Strutture con giunti che mancano o contati male: la lista del materiale da sola non lo direbbe */
export const problemiGiunti = (doc: Documento): { id: string; nome: string; testi: string[] }[] =>
  doc.elementi.flatMap((e) => {
    if (e.tipo !== 'struttura') return []
    const testi = avvisiGiunti(giunti(e, trovaVoce(doc, e.voce), doc.voci))
    return testi.length ? [{ id: e.id, nome: e.nome, testi }] : []
  })

export type RigaStruttura = { articolo: ArticoloRif; quantita: number; sigla: string }

/** Pezzi contati per lunghezza → in fila, dal più lungo */
const inFila = (conta: number[], pezzi: Pezzo[]): Pezzo[] =>
  conta.flatMap((n, i) => new Array<Pezzo>(n).fill(pezzi[i])).sort((a, b) => b.lunghezza - a.lunghezza)

/**
 * Tratto d'americana tra due giunti (o tra un giunto e una torre): «da» sono i
 * metri dal nodo a del lato, «lungo» quanto deve coprire, «pezzi» quelli che ci
 * vanno, in fila (vuoto = il tipo non ha pezzi adatti).
 */
export type Tratto = { da: number; lungo: number; pezzi: Pezzo[]; esatto: boolean }
export type TrattiLato = { tratti: Tratto[]; /** torri a metà lato: lì va un cubo */ cubi: number; raggio: number; corto: boolean }

/**
 * Come si monta ogni lato, pezzo per pezzo: da qui si contano i pezzi del
 * magazzino e si disegna la vista 3D, così si vede quello che si porta.
 */
export function trattiStruttura(s: Struttura, voci: Voce[]): TrattiLato[] {
  const voce = voci.find((v) => v.id === s.voce) ?? null
  const mezzo = voce ? largoCubo(voce) / 2 : 0.145
  const ing = ingombri(s, voci)
  return latiStruttura(s).map((l) => {
    const lato = s.lati[l.i]
    const tagli = s.sostegni
      .filter((x) => x.lato === l.i && x.t > 1e-3 && x.t < 1 - 1e-3 && voci.find((v) => v.id === x.voce)?.simbolo === 'torre' && inPiano(s, x))
      .map((x) => x.t)
      .sort((a, b) => a - b)
    const punti = [0, ...tagli, 1]
    const raggio = l.raggio
    const disponibili = voce ? pezziPer(voce, raggio) : []
    const tratti: Tratto[] = []
    let corto = false
    for (let k = 0; k < punti.length - 1; k++) {
      const prima = k === 0 ? ing.a[l.i] : mezzo
      const dopo = k === punti.length - 2 ? ing.b[l.i] : mezzo
      const L = (punti[k + 1] - punti[k]) * l.lunghezza - prima - dopo
      if (L < -0.01) corto = true
      if (L < PASSO / 2) continue
      const t = { da: punti[k] * l.lunghezza + prima, lungo: L }
      // i pezzi scelti dal modello, se tornano ancora con il lato; altrimenti si compone
      const scelti = punti.length === 2 && disponibili.length ? pezziScelti(lato.pezzi, L, disponibili) : null
      if (scelti) {
        const fila = lato.pezzi!.map((x) => disponibili.find((p) => Math.abs(p.lunghezza - x) < 0.005)!)
        tratti.push({ ...t, pezzi: fila, esatto: true })
        continue
      }
      const len = disponibili.map((p) => p.lunghezza)
      // gli archi in piano dei tipi con le misure a mano si contano come sempre: la lista dei disegni di prima non cambia da sola
      const c = raggio > 0 && (voce?.serie || !l.piatto) ? componiCurvi(L, raggio, len) : componi(L, len)
      tratti.push({ ...t, pezzi: c ? inFila(c.conta, disponibili) : [], esatto: !!c && Math.abs(c.totale - L) <= PASSO / 2 })
    }
    return { tratti, cubi: tagli.length, raggio, corto }
  })
}

// ---------------------------------------------------------------------
// Torri in americana: si montano a pezzi come le americane
// ---------------------------------------------------------------------

/** Una torre montata: i pezzi dal basso e quanto è alta davvero (senza pezzi: l'altezza chiesta) */
export type Torre = {
  pezzi: Pezzo[]
  alta: number
  /** pezzi scelti a mano (false = composta da sola) */
  scelta: boolean
  /** il tipo non ha pezzi suoi: sono quelli dell'americana che regge */
  prestati: boolean
}

/**
 * I pezzi di una torre: quelli scelti, finché ci sono nel tipo (e, con
 * «esatta», se fanno proprio l'altezza chiesta); altrimenti il minor numero di
 * pezzi che fa «altezza», i più lunghi in basso.
 */
export function componiTorre(torre: Voce, r: { altezza: number; esatta: boolean; scelti?: number[] }, americana: Voce | null = null): Torre {
  const suoi = pezziPer(torre, 0)
  const prestati = !suoi.length && !!americana && pezziPer(americana, 0).length > 0
  const disponibili = prestati ? pezziPer(americana!, 0) : suoi
  const somma = (p: Pezzo[]) => Math.round(p.reduce((t, x) => t + x.lunghezza, 0) * 1000) / 1000
  if (r.scelti?.length) {
    const pezzi = r.scelti.flatMap((x) => disponibili.find((p) => Math.abs(p.lunghezza - x) < 0.005) ?? [])
    if (pezzi.length === r.scelti.length && (!r.esatta || Math.abs(somma(pezzi) - r.altezza) < 0.01)) return { pezzi, alta: somma(pezzi), scelta: true, prestati }
  }
  const len = disponibili.map((p) => p.lunghezza)
  const c = componi(r.altezza, len)
  const pezzi = c ? inFila(c.conta, disponibili) : []
  return { pezzi, alta: pezzi.length ? somma(pezzi) : r.altezza, scelta: false, prestati }
}

/**
 * Una torre della struttura: arriva all'altezza del punto che regge («cimaTorre»).
 * Lì ci poggia il cubo, che la unisce ai lati (5 m = 3 + 2 + cubo). Niente torre
 * che spunta sopra l'americana.
 */
export function torreStruttura(s: Pick<Struttura, 'torri'>, torre: Voce, americana: Voce | null, altezza: number): Torre {
  return componiTorre(torre, { altezza, esatta: true, scelti: s.torri?.[torre.id] }, americana)
}

/** Una torre in piedi da sola */
export function torreSola(app: Pick<Apparecchio, 'alto' | 'pezzi'>, torre: Voce): Torre {
  return componiTorre(torre, { altezza: app.alto, esatta: false, scelti: app.pezzi })
}

/** La torre da sola con i pezzi e la sezione del suo tipo (alto = somma dei pezzi) */
export function adattaTorre(app: Apparecchio, torre: Voce): Apparecchio {
  const t = torreSola(app, torre)
  return { ...app, larghezza: torre.larghezza, profondita: torre.larghezza, alto: t.alta, pezzi: t.pezzi.map((p) => p.lunghezza) }
}

/** Torre in piedi da sola in p, sul palco o a terra: con gli stessi pezzi dell'ultima messa dello stesso tipo */
export function nuovaTorre(doc: Documento, torre: Voce, p: Punto): Apparecchio {
  const t = nuovoApparecchio(torre, p, prossimoNumero(doc, torre.id), quotaIniziale(doc, torre, p))
  const ultima = doc.elementi.findLast((e): e is Apparecchio => e.tipo === 'apparecchio' && e.voce === torre.id)
  return ultima?.pezzi?.length ? adattaTorre({ ...t, alto: ultima.alto, pezzi: ultima.pezzi }, torre) : t
}

/**
 * La struttura con altri pezzi per le torri di quel tipo (null = si
 * ricompongono da sole): sale o scende con loro, perché ci poggia sopra.
 * «cima» = fin dove arrivano adesso.
 */
export function conTorri(s: Struttura, torre: string, pezzi: number[] | null, cima: number = s.quota): Struttura {
  const { [torre]: _via, ...altre } = s.torri ?? {}
  const torri = pezzi?.length ? { ...altre, [torre]: pezzi } : altre
  const { torri: _prima, ...senza } = s
  const resto = pezzi?.length ? { ...senza, quota: Math.max(0, Math.round((pezzi.reduce((n, x) => n + x, 0) + s.quota - cima) * 1000) / 1000) } : senza
  return Object.keys(torri).length ? { ...resto, torri } : resto
}

/** Articoli di UNA torre: pezzi, base e articoli in più (il cubo in cima si conta con la struttura) */
export function righeTorre(t: Torre, torre: Voce): { articolo: ArticoloRif; quantita: number }[] {
  const righe = new Map<string, { articolo: ArticoloRif; quantita: number }>()
  const aggiungi = (a: ArticoloRif | null, n: number) => {
    if (a) righe.set(a.id, { articolo: a, quantita: (righe.get(a.id)?.quantita ?? 0) + n })
  }
  for (const p of t.pezzi) aggiungi(p.articolo, 1)
  aggiungi(torre.base, 1)
  for (const a of torre.accessori) aggiungi(a.articolo, a.quantita)
  return [...righe.values()]
}

/** «3 m + 3 m + base» */
export function testoTorre(t: Pick<Torre, 'pezzi'>, torre: Pick<Voce, 'base'>): string {
  return [...t.pezzi.map((p) => m(p.lunghezza)), torre.base ? 'base' : ''].filter(Boolean).join(' + ')
}

/** Cosa manca a una torre per essere contata tutta */
export function avvisiTorre(t: Torre, torre: Voce, americana: Voce | null): string[] {
  const avvisi: string[] = []
  if (!t.pezzi.length) avvisi.push(`${torre.sigla}: scegli i pezzi verticali nel tipo per contarli`)
  if (t.prestati && americana && Math.abs(americana.larghezza - torre.larghezza) > 0.005) {
    avvisi.push(`${torre.sigla}: conta i pezzi di ${americana.sigla}, che ha un’altra sezione (${Math.round(americana.larghezza * 100)} cm invece di ${Math.round(torre.larghezza * 100)})`)
  }
  if (!torre.base) avvisi.push(`${torre.sigla}: base (croce o peso) da scegliere, nel materiale non c’è`)
  return avvisi
}

export type DettaglioStruttura = {
  /** metri d'americana (somma dei lati) */
  lunghezza: number
  larghezza: number
  profondita: number
  /** articoli del magazzino con il tipo che li porta */
  righe: RigaStruttura[]
  cubi: number
  angoli: number
  /** nodi dove nessun pezzo del catalogo va bene */
  mancanti: number
  /** sostegni per tipo (le torri di altezza diversa a parte) */
  sostegni: { voce: Voce; numeri: number[]; /** torri in americana: come è fatta ognuna, e fin dove deve arrivare */ torre: Torre | null; cima: number }[]
  /** altezza del fondo dell'americana: nel punto più basso e nel più alto (uguali se è tutta in piano) */
  altezze: { da: number; a: number }
  /** composizione di ogni lato («3 × 3 m + 1 × 1 m») */
  perLato: string[]
  /** un tratto non torna preciso con i pezzi che ci sono */
  approssimata: boolean
  /** cose da controllare (campate, sbalzi, altezze): indicazioni, non calcoli */
  avvisi: string[]
  testo: string
}

const NOMI_SOSTEGNI: Record<string, [string, string]> = {
  torre: ['torre', 'torri'],
  elevatrice: ['torre elevatrice', 'torri elevatrici'],
  motore: ['motore', 'motori'],
}

/** Pezzi, giunti, sostegni e avvisi di una struttura */
export function dettaglioStruttura(s: Struttura, voci: Voce[]): DettaglioStruttura {
  const voce = voci.find((v) => v.id === s.voce) ?? null
  const righe = new Map<string, RigaStruttura>()
  const aggiungi = (art: ArticoloRif | null | undefined, n: number, sigla: string) => {
    if (!art || n <= 0) return
    const chiave = `${art.id}|${sigla}`
    const r = righe.get(chiave)
    righe.set(chiave, { articolo: art, quantita: (r?.quantita ?? 0) + n, sigla })
  }
  const avvisi: string[] = []
  let approssimata = false
  const sigla = voce?.sigla ?? '?'

  // giunti sui nodi e quanto «mangiano» del lato
  const g = giunti(s, voce, voci)
  const serie = voce && serieDi(voce)
  const cubi = g.filter((x) => x?.cubo).length
  const angoli = g.filter((x) => x && !x.cubo && x.tipo !== 'manca').length
  const mancanti = g.filter((x) => x?.tipo === 'manca').length
  if (voce) for (const x of g) aggiungi(x?.articolo, 1, sigla)
  avvisi.push(...avvisiGiunti(g))
  const tipoDi = (id: string) => voci.find((v) => v.id === id) ?? null

  // lati: spezzati dalle torri in americana a metà lato (lì va un cubo)
  const perLato: string[] = []
  let cubiInLinea = 0
  const latiM = latiStruttura(s)
  trattiStruttura(s, voci).forEach((l, i) => {
    cubiInLinea += l.cubi
    if (l.corto) avvisi.push(`Lato di ${m(latiM[i].lunghezza)}: troppo corto per i giunti`)
    const testi: string[] = []
    for (const t of voce ? l.tratti : []) {
      if (!t.esatto) approssimata = true
      if (!t.pezzi.length) {
        if (l.raggio > 0) avvisi.push(`Nessun pezzo curvo di raggio ${m(l.raggio)} nel tipo ${sigla}`)
        continue
      }
      const conta = new Map<number, number>()
      for (const p of t.pezzi) {
        aggiungi(p.articolo, 1, sigla)
        conta.set(p.lunghezza, (conta.get(p.lunghezza) ?? 0) + 1)
      }
      const totale = t.pezzi.reduce((n, p) => n + p.lunghezza, 0)
      testi.push([...conta].map(([x, n]) => `${n} × ${fmt.format(x)} m`).join(' + ') + (t.esatto ? '' : ` (${fmt.format(totale)} m)`))
    }
    perLato.push(testi.join(' | '))
  })
  if (serie && cubiInLinea) {
    const c = cuboDi(serie)
    aggiungi(c && articoloDi(serie, c), cubiInLinea, sigla)
  }
  if (serie && !eDaMisure(serie) && cubiInLinea && !cuboDi(serie)) avvisi.push(`${sigla}: in questa serie non c’è un cubo per le torri a metà lato`)
  if (voce && serie && eDaMisure(serie) && !voce.cubo && s.sostegni.some((x) => tipoDi(x.voce)?.simbolo === 'torre')) avvisi.push(`${sigla}: cubo da scegliere, unisce le torri all’americana e nel materiale non c’è`)
  if (voce && !voce.pezzi.length) avvisi.push(`Scegli i pezzi del magazzino nel tipo ${sigla} per contarli`)

  // sostegni
  const alto = profilo(s, voce)
  const perTipo = new Map<string, { voce: Voce; numeri: number[]; torre: Torre | null; cima: number; basso: number }>()
  let storte = 0
  for (const x of s.sostegni) {
    const t = tipoDi(x.voce)
    if (!t) continue
    const torre = t.simbolo === 'torre'
    const cima = torre ? cimaTorre(s, voci, x) : alto.sotto(x.lato, x.t)
    const chiave = torre ? `${t.id}|${cima.toFixed(2)}` : t.id
    const r = perTipo.get(chiave) ?? { voce: t, numeri: [], torre: torre ? torreStruttura(s, t, voce, cima) : null, cima, basso: cima }
    r.numeri.push(x.numero)
    r.cima = Math.max(r.cima, cima)
    r.basso = Math.min(r.basso, cima)
    perTipo.set(chiave, r)
    if (torre && nodoSostegno(s, x) === null && !inPiano(s, x)) storte++
  }
  if (storte) avvisi.push(`${storte === 1 ? 'Una torre sta' : `${storte} torri stanno`} sotto un tratto in pendenza: nel catalogo non c’è il pezzo che le unisce`)
  for (const { voce: t, numeri, torre, cima, basso } of perTipo.values()) {
    const n = numeri.length
    if (torre) {
      // ogni torre è fatta dei suoi pezzi più la base; il cubo che la unisce ai lati è già contato
      for (const x of righeTorre(torre, t)) aggiungi(x.articolo, x.quantita * n, t.sigla)
      avvisi.push(...avvisiTorre(torre, t, voce))
      if (torre.pezzi.length && Math.abs(torre.alta - cima) > 0.01) avvisi.push(`${t.sigla}: con i pezzi che ci sono la torre viene alta ${m(torre.alta)}, non ${m(cima)}`)
    } else {
      aggiungi(t.articolo, n, t.sigla)
      for (const a of t.accessori) aggiungi(a.articolo, a.quantita * n, t.sigla)
    }
    if (t.simbolo === 'elevatrice') {
      if (t.altezzaMax > 0 && cima > t.altezzaMax + 1e-6) avvisi.push(`${t.sigla}: la quota ${m(cima)} supera l’altezza massima della torre (${m(t.altezzaMax)})`)
      if (t.altezzaMin > 0 && basso < t.altezzaMin - 1e-6) avvisi.push(`${t.sigla}: la quota ${m(basso)} è sotto l’altezza minima della torre (${m(t.altezzaMin)})`)
    }
  }
  avvisi.push(...avvisiCampate(s, voce, voci))
  if (!alto.piatta) {
    // con i pezzi veri non sempre tutti i montanti arrivano a terra
    s.nodi.forEach((_, n) => {
      const suoi = s.lati.filter((l) => l.a === n || l.b === n)
      const h = alto.nodo(n)
      if (suoi.length !== 1 || suoi[0].curva || h < 0.015 || h > 0.45 || alto.nodo(suoi[0].a === n ? suoi[0].b : suoi[0].a) < h + 0.3) return
      if (!s.sostegni.some((x) => nodoSostegno(s, x) === n)) avvisi.push(`Il piede al punto ${n + 1} non tocca terra: resta su di ${m(h)}`)
    })
    if (alto.fondo < -0.01) avvisi.push(`Un arco scende ${m(-alto.fondo)} sotto terra: alza la struttura`)
    avvisi.push('Ci sono archi, pendenze o montanti: qui le campate sono contate solo in pianta. Va verificata da un tecnico abilitato, con le tabelle del produttore')
  }

  const lunghezza = latiM.reduce((t, l) => t + l.lunghezza, 0)
  const { larghezza, profondita } = misureStruttura(s)
  const sostegni = [...perTipo.values()]
  const parti = [m(lunghezza)]
  if (cubi + cubiInLinea) parti.push(`${cubi + cubiInLinea} ${cubi + cubiInLinea === 1 ? 'cubo' : 'cubi'}`)
  if (angoli) parti.push(`${angoli} ${angoli === 1 ? 'angolo' : 'angoli'}`)
  if (mancanti) parti.push(`${mancanti} ${mancanti === 1 ? 'giunto manca' : 'giunti mancano'}`)
  for (const { voce: t, numeri, torre } of sostegni) {
    const [uno, tanti] = NOMI_SOSTEGNI[t.simbolo] ?? ['sostegno', 'sostegni']
    parti.push(`${numeri.length} ${numeri.length === 1 ? uno : tanti} ${t.sigla}${torre?.pezzi.length ? ` da ${m(torre.alta)}` : ''}`)
  }
  return {
    lunghezza,
    larghezza,
    profondita,
    righe: [...righe.values()],
    cubi: cubi + cubiInLinea,
    angoli,
    mancanti,
    sostegni,
    perLato,
    approssimata,
    avvisi: [...new Set(avvisi)],
    altezze: alto.piatta ? { da: s.quota, a: s.quota } : { da: Math.max(0, Math.min(...s.nodi.map((_, i) => alto.nodo(i)), alto.fondo)), a: Math.max(...s.nodi.map((_, i) => alto.nodo(i)), ...latiM.map((l) => alto.sotto(l.i, 0.5))) },
    testo: parti.join(' · '),
  }
}

/** «↑ 5 m», o «↑ da 3 a 5 m» se i punti hanno altezze diverse */
export const testoAltezze = (a: { da: number; a: number }) => (a.a - a.da < 0.005 ? `↑ ${m(a.a)}` : `↑ da ${fmt.format(Math.round(a.da * 100) / 100)} a ${m(a.a)}`)

/**
 * Tratti liberi tra i sostegni: la struttura si taglia sui sostegni; ogni
 * pezzo rimasto è una campata (tra due o più sostegni) o uno sbalzo (attaccato
 * a un sostegno solo). Un traverso che finisce a metà di un lato dritto poggia
 * su quel lato: la sua campata è solo la sua. Indicazioni prudenti, non un
 * calcolo strutturale.
 */
export function avvisiCampate(s: Struttura, voce: Voce | null, voci: Voce[]): string[] {
  const piatta = ePiatta(s)
  if (piatta && s.quota <= 0.05) return []
  const sostegniVeri = s.sostegni.filter((x) => SOSTEGNI.has(voci.find((v) => v.id === x.voce)?.simbolo ?? 'generico'))
  // un portale o un arco che parte da terra si appoggia sui suoi piedi
  const alto = profilo(s, voce)
  const piedi = piatta ? [] : s.nodi.flatMap((_, i) => (alto.nodo(i) <= 0.05 ? [i] : []))
  if (!sostegniVeri.length && !piedi.length) return ['Senza sostegni: aggiungi motori o torri']
  if (!sostegniVeri.length && piedi.length === 1) return ['Tocca terra in un punto solo e non ha altri sostegni: aggiungi motori o torri']
  const campata = voce?.campata ?? 6
  const latiM = latiStruttura(s)
  // vertici: i nodi e i sostegni a metà lato; quelli con un sostegno «reggono»
  const reggono = new Set<string>(piedi.map((i) => `n${i}`))
  /** metri tra due punti di un lato: se non è in piano, quelli che si vedono dall'alto */
  const luce = (l: LatoMondo, da: number, a: number) => {
    if (l.piatto) return (a - da) * l.lunghezza
    const p = Array.from({ length: 13 }, (_, k) => l.punto(da + ((a - da) * k) / 12))
    return p.slice(1).reduce((t, q, k) => t + distanza(p[k], q), 0)
  }
  const meta = new Map<number, number[]>()
  for (const x of sostegniVeri) {
    const n = nodoSostegno(s, x)
    if (n !== null) reggono.add(`n${n}`)
    else {
      reggono.add(`s${x.lato}:${x.t.toFixed(4)}`)
      meta.set(x.lato, [...(meta.get(x.lato) ?? []), x.t])
    }
  }
  type Pezzetto = { lato: number; da: string; a: string; l: number }
  const pezzetti: Pezzetto[] = []
  for (const l of latiM) {
    const tagli = [...new Set(meta.get(l.i) ?? [])].sort((a, b) => a - b)
    const punti = [0, ...tagli, 1]
    const vertice = (k: number) => (k === 0 ? `n${s.lati[l.i].a}` : k === punti.length - 1 ? `n${s.lati[l.i].b}` : `s${l.i}:${punti[k].toFixed(4)}`)
    for (let k = 0; k < punti.length - 1; k++) pezzetti.push({ lato: l.i, da: vertice(k), a: vertice(k + 1), l: luce(l, punti[k], punti[k + 1]) })
  }
  // unione dei pezzetti attraverso i vertici che non reggono
  const padre = pezzetti.map((_, i) => i)
  const radice = (i: number): number => (padre[i] === i ? i : (padre[i] = radice(padre[i])))
  const perVertice = new Map<string, number[]>()
  pezzetti.forEach((p, i) => {
    for (const v of [p.da, p.a]) perVertice.set(v, [...(perVertice.get(v) ?? []), i])
  })
  const appoggi: { i: number; v: string }[] = []
  for (const [v, lista] of perVertice) {
    if (reggono.has(v)) continue
    const dritti = new Set<number>()
    if (v.startsWith('n') && lista.length >= 3) {
      const n = Number(v.slice(1))
      const dir = lista.map((i) => viaLato(s, pezzetti[i].lato, s.lati[pezzetti[i].lato].a === n ? 0 : 1).d)
      dir.forEach((d, p) => dir.forEach((e, q) => {
        if (q <= p || gradiTra(d, e) <= 175) return
        padre[radice(lista[q])] = radice(lista[p])
        dritti.add(lista[p]).add(lista[q])
      }))
    }
    if (dritti.size) for (const i of lista) { if (!dritti.has(i)) appoggi.push({ i, v }) }
    else for (const i of lista.slice(1)) padre[radice(i)] = radice(lista[0])
  }
  const gruppi = new Map<number, { l: number; sostegni: Set<string> }>()
  pezzetti.forEach((p, i) => {
    const r = radice(i)
    const gr = gruppi.get(r) ?? { l: 0, sostegni: new Set<string>() }
    gr.l += p.l
    for (const v of [p.da, p.a]) if (reggono.has(v)) gr.sostegni.add(v)
    gruppi.set(r, gr)
  })
  for (const { i, v } of appoggi) gruppi.get(radice(i))!.sostegni.add(v)
  const avvisi: string[] = []
  let peggiore = 0
  let sbalzo = 0
  for (const gr of gruppi.values()) {
    if (gr.sostegni.size >= 2 && gr.l > campata + 0.01) peggiore = Math.max(peggiore, gr.l)
    else if (gr.sostegni.size === 1 && gr.l > SBALZO_MAX + 0.01) sbalzo = Math.max(sbalzo, gr.l)
    else if (gr.sostegni.size === 0) avvisi.push(`Un tratto di ${m(gr.l)} non ha sostegni`)
  }
  if (peggiore) avvisi.push(`Tratto libero di ${m(peggiore)} tra i sostegni: oltre la campata indicativa di ${m(campata)}`)
  if (sbalzo) avvisi.push(`Sbalzo di ${m(sbalzo)} oltre l’ultimo sostegno (indicativo: al massimo ${m(SBALZO_MAX)})`)
  return avvisi
}

// ---------------------------------------------------------------------
// Strutture dai modelli: si scrivono le misure, i pezzi li sceglie l'app
// ---------------------------------------------------------------------

export type FormaStruttura = 'dritta' | 'ring' | 'ring-traverso' | 'portale' | 'ground4' | 'ground6'

type InfoForma = {
  nome: string
  aiuto: string
  /** due misure (lunghezza × profondità) o una sola */
  rettangolo: boolean
  /** sostegni che si possono scegliere (il primo è quello proposto) */
  sostegni: Simbolo[]
  /** si può mettere senza sostegni (si aggiungono dopo) */
  senza: boolean
  /** torri solo sugli angoli (ground support, portale) */
  soloNodi: boolean
  /** nome della struttura messa: «Ring 1», «Portale 2»… */
  radice: string
  /** misure già pronte da toccare (metri d'americana per lato) */
  rapide: [number, number][]
}

export const FORME: Record<FormaStruttura, InfoForma> = {
  ring: { nome: 'Ring', aiuto: 'Rettangolo chiuso appeso ai motori', rettangolo: true, sostegni: ['motore', 'elevatrice'], senza: true, soloNodi: false, radice: 'Ring', rapide: [[6, 4], [8, 6], [10, 6], [10, 8], [12, 8], [15, 8]] },
  'ring-traverso': { nome: 'Ring con traverso', aiuto: 'Ring con uno o più traversi: dove il traverso tocca il lato va un cubo a T', rettangolo: true, sostegni: ['motore', 'elevatrice'], senza: true, soloNodi: false, radice: 'Ring', rapide: [[10, 6], [10, 8], [12, 8], [15, 8], [15, 10]] },
  dritta: { nome: 'Dritta', aiuto: 'Un tratto appeso ai motori o su due torri elevatrici', rettangolo: false, sostegni: ['motore', 'elevatrice'], senza: true, soloNodi: false, radice: 'Americana', rapide: [[4, 0], [6, 0], [8, 0], [10, 0], [12, 0]] },
  portale: { nome: 'Portale', aiuto: 'Due torri ground support e un traverso', rettangolo: false, sostegni: ['torre'], senza: false, soloNodi: true, radice: 'Portale', rapide: [[4, 0], [6, 0], [8, 0], [10, 0]] },
  ground4: { nome: 'Ground 4 torri', aiuto: 'Ring su 4 torri, una per angolo', rettangolo: true, sostegni: ['torre'], senza: false, soloNodi: true, radice: 'Ground support', rapide: [[6, 4], [8, 6], [10, 6], [10, 8]] },
  ground6: { nome: 'Ground 6 torri', aiuto: 'Ring su 6 torri: anche a metà dei lati lunghi', rettangolo: true, sostegni: ['torre'], senza: false, soloNodi: true, radice: 'Ground support', rapide: [[10, 8], [12, 8], [15, 8], [15, 10]] },
}

export const ORDINE_FORME: FormaStruttura[] = ['ring', 'ring-traverso', 'dritta', 'portale', 'ground4', 'ground6']

export const eForma = (x: string): x is FormaStruttura => Object.hasOwn(FORME, x)

/**
 * Pezzi per fare ESATTAMENTE una lunghezza (passi di 5 cm) con al massimo
 * max[i] pezzi di ogni lunghezza (null = senza limite): meno pezzi, a parità
 * i più lunghi (8 m = 3 + 3 + 2). Null se con quei pezzi non si può.
 * Zaino 0/1 con i pezzi a fasci di 1, 2, 4… per le quantità limitate.
 */
export function componiLimitato(lunghezza: number, pezzi: number[], max: (number | null)[]): number[] | null {
  const P = pezzi.map((p) => Math.max(1, Math.round(p / PASSO)))
  const T = Math.round(lunghezza / PASSO)
  if (T < 0) return null
  if (T === 0) return P.map(() => 0)
  const ordine = P.map((_, i) => i).sort((a, b) => P[b] - P[a])
  const fasci: { i: number; k: number }[] = []
  P.forEach((p, i) => {
    let resta = Math.min(Math.max(0, max[i] ?? Infinity), Math.floor(T / p))
    for (let k = 1; resta > 0; k *= 2) {
      const q = Math.min(k, resta)
      fasci.push({ i, k: q })
      resta -= q
    }
  })
  const somma = (c: number[]) => c.reduce((t, x) => t + x, 0)
  const meglio = (a: number[], b: number[] | null) => {
    if (!b) return true
    const na = somma(a)
    const nb = somma(b)
    if (na !== nb) return na < nb
    for (const i of ordine) if (a[i] !== b[i]) return a[i] > b[i]
    return false
  }
  const migliore: (number[] | null)[] = new Array(T + 1).fill(null)
  migliore[0] = P.map(() => 0)
  for (const f of fasci) {
    const w = f.k * P[f.i]
    for (let t = T; t >= w; t--) {
      const prima = migliore[t - w]
      if (!prima) continue
      const nuovo = [...prima]
      nuovo[f.i] += f.k
      if (meglio(nuovo, migliore[t])) migliore[t] = nuovo
    }
  }
  return migliore[T]
}

/** Pezzi liberi per articolo (null = non si sa: senza limiti) */
export type Scorte = Map<string, number> | null

/**
 * Compone più lati insieme con i pezzi liberi: i lati uguali (i due lunghi
 * di un ring) prendono gli stessi pezzi; quando i lunghi finiscono si passa
 * ai corti. Null se una misura non si fa esatta nemmeno senza limiti.
 */
function componiLati(lunghezze: number[], dritti: Pezzo[], resto: Map<string, number> | null): { pezzi: number[][]; bastano: boolean } | null {
  const len = dritti.map((p) => p.lunghezza)
  const liberi = () => dritti.map((p) => (resto && resto.has(p.articolo.id) ? Math.max(0, resto.get(p.articolo.id)!) : null))
  const togli = (c: number[], volte: number) => {
    if (!resto) return
    c.forEach((n, i) => {
      const id = dritti[i].articolo.id
      if (n && resto.has(id)) resto.set(id, resto.get(id)! - n * volte)
    })
  }
  const lista = (c: number[]) => c.flatMap((n, i) => Array.from({ length: n }, () => len[i])).sort((a, b) => b - a)
  const risultato: number[][] = lunghezze.map(() => [])
  let bastano = true
  const chiavi = [...new Set(lunghezze.map((l) => Math.round(l / PASSO)))].sort((a, b) => b - a)
  for (const k of chiavi) {
    const lati = lunghezze.flatMap((l, i) => (Math.round(l / PASSO) === k ? [i] : []))
    const L = k * PASSO
    // tutti i lati uguali con gli stessi pezzi, se ce ne sono abbastanza
    const insieme = componiLimitato(L, len, liberi().map((x) => (x === null ? null : Math.floor(x / lati.length))))
    if (insieme) {
      togli(insieme, lati.length)
      for (const i of lati) risultato[i] = lista(insieme)
      continue
    }
    for (const i of lati) {
      let c = componiLimitato(L, len, liberi())
      if (!c) {
        c = componiLimitato(L, len, len.map(() => null))
        if (!c) return null
        bastano = false
      }
      togli(c, 1)
      risultato[i] = lista(c)
    }
  }
  return { pezzi: risultato, bastano }
}

/**
 * Divide «totale» metri d'americana in n tratti che si fanno esatti con i
 * pezzi, il più uguali possibile e con pochi pezzi (entro 1,5 m dalla parte
 * uguale): dove vanno la torre di mezzo di un ground 6 o i traversi.
 */
function dividi(totale: number, n: number, len: number[]): number[] | null {
  if (n <= 1) return [totale]
  const liberi = len.map(() => null)
  const base = totale / n
  let best: { parti: number[]; costo: number } | null = null
  for (let d = 0; d <= 1.5 + 1e-9; d += 0.5) {
    for (const q0 of d ? [base - d, base + d] : [base]) {
      const q = Math.round(q0 / PASSO) * PASSO
      const ultimo = Math.round((totale - q * (n - 1)) / PASSO) * PASSO
      if (q < 0.5 || ultimo < 0.5) continue
      const parti = [...new Array<number>(n - 1).fill(q), ultimo]
      let costo = 2 * d
      let ok = true
      for (const x of parti) {
        const c = componiLimitato(x, len, liberi)
        if (!c) ok = false
        else costo += c.reduce((t, k) => t + k, 0)
      }
      if (ok && (!best || costo < best.costo - 1e-9)) best = { parti, costo }
    }
  }
  return best?.parti ?? null
}

/**
 * Forma di una struttura: lati (coppie di nodi) e dove stanno i nodi dato
 * quanto prende il giunto su ognuno (ing). I metri d'americana di ogni lato
 * vengono poi dalla geometria: distanza dei nodi meno i giunti.
 */
type Schema = { coppie: [number, number][]; nodi: (ing: (da: number, verso: number) => number) => Punto[] }

function schema(r: Pick<RichiestaStruttura, 'forma' | 'traversi' | 'inCorto'>, L: number, P: number, len: number[]): Schema | null {
  const f = r.forma
  if (f === 'dritta' || f === 'portale') {
    return { coppie: [[0, 1]], nodi: (ing) => [{ x: -(L + ing(0, 1) + ing(1, 0)) / 2, y: 0 }, { x: (L + ing(0, 1) + ing(1, 0)) / 2, y: 0 }] }
  }
  if (f === 'ring' || f === 'ground4') {
    return {
      coppie: [[0, 1], [1, 2], [2, 3], [3, 0]],
      nodi: (ing) => {
        const W = L + ing(0, 1) + ing(1, 0)
        const D = P + ing(1, 2) + ing(2, 1)
        return [{ x: -W / 2, y: -D / 2 }, { x: W / 2, y: -D / 2 }, { x: W / 2, y: D / 2 }, { x: -W / 2, y: D / 2 }]
      },
    }
  }
  if (f === 'ground6') {
    // la torre di mezzo il più vicino possibile al centro, con pochi pezzi
    const parti = dividi(L, 2, len)
    if (!parti) return null
    const [h1, h2] = parti
    return {
      coppie: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]],
      nodi: (ing) => {
        const a0 = h1 + ing(0, 1) + ing(1, 0)
        const W = a0 + h2 + ing(1, 2) + ing(2, 1)
        const D = P + ing(2, 3) + ing(3, 2)
        return [
          { x: -W / 2, y: -D / 2 },
          { x: -W / 2 + a0, y: -D / 2 },
          { x: W / 2, y: -D / 2 },
          { x: W / 2, y: D / 2 },
          { x: -W / 2 + a0, y: D / 2 },
          { x: -W / 2, y: D / 2 },
        ]
      },
    }
  }
  // ring con traverso: i traversi uniscono i due lati che dividono (cubo a T a ogni incrocio).
  // Si costruisce con i traversi in orizzontale (paralleli a «lungo»), che divide «diviso»;
  // in corto si gira di 90°, così il lato lungo resta in orizzontale
  const n = Math.min(5, Math.max(1, Math.round(r.traversi ?? 1)))
  const corto = !!r.inCorto
  const lungo = corto ? P : L
  const parti = dividi(corto ? L : P, n + 1, len)
  if (!parti) return null
  const R = (k: number) => 3 + k // nodi sul lato destro, k = 1…n
  const S = (k: number) => 3 + n + k // nodi sul lato sinistro
  const destra = [1, ...Array.from({ length: n }, (_, k) => R(k + 1)), 2]
  const sinistra = [0, ...Array.from({ length: n }, (_, k) => S(k + 1)), 3]
  const coppie: [number, number][] = [[0, 1]]
  for (let j = 0; j < destra.length - 1; j++) coppie.push([destra[j], destra[j + 1]])
  coppie.push([2, 3])
  for (let j = sinistra.length - 1; j > 0; j--) coppie.push([sinistra[j], sinistra[j - 1]])
  for (let k = 1; k <= n; k++) coppie.push([S(k), R(k)])
  return {
    coppie,
    nodi: (ing) => {
      const W = lungo + ing(0, 1) + ing(1, 0)
      const y = [0]
      for (let j = 0; j < destra.length - 1; j++) y.push(y[j] + parti[j] + ing(destra[j], destra[j + 1]) + ing(destra[j + 1], destra[j]))
      const D = y[y.length - 1]
      const nodi: Punto[] = new Array(3 + 2 * n + 1)
      nodi[0] = { x: -W / 2, y: -D / 2 }
      nodi[1] = { x: W / 2, y: -D / 2 }
      nodi[2] = { x: W / 2, y: D / 2 }
      nodi[3] = { x: -W / 2, y: D / 2 }
      for (let k = 1; k <= n; k++) {
        nodi[R(k)] = { x: W / 2, y: -D / 2 + y[k] }
        nodi[S(k)] = { x: -W / 2, y: -D / 2 + y[k] }
      }
      return corto ? nodi.map((p) => ({ x: -p.y, y: p.x })) : nodi
    },
  }
}

/**
 * Dove mettere i sostegni: sugli angoli e, se non sono solo torri d'angolo,
 * anche lungo i lati, a distanze uguali entro la campata del tipo (ai 5 cm).
 */
export function posizioniConsigliate(s: Pick<Struttura, 'nodi' | 'lati'>, campata: number, soloNodi: boolean): { lato: number; t: number }[] {
  const pos: { lato: number; t: number }[] = []
  const lati = latiStruttura(s)
  s.nodi.forEach((_, i) => {
    const d = suNodo(s, i)
    // il piede di un montante non si appende: sta lui a terra
    if (d && !s.lati.every((l, k) => (l.a === i ? lati[k].d(0)[2] > 0.7 : l.b === i ? lati[k].d(1)[2] < -0.7 : true))) pos.push(d)
  })
  if (soloNodi) return pos
  for (const l of lati) {
    if (eVerticale(l.verso)) continue
    const n = Math.ceil(l.lunghezza / Math.max(1, campata) - 1e-6)
    for (let k = 1; k < n; k++) pos.push({ lato: l.i, t: (Math.round(((k / n) * l.lunghezza) / PASSO) * PASSO) / l.lunghezza })
  }
  return pos
}

export type RichiestaStruttura = {
  forma: FormaStruttura
  /** metri d'americana dritta per lato, giunti esclusi (15 × 8) */
  larghezza: number
  profondita: number
  quota: number
  americana: Voce
  /** ring con traverso: quanti traversi (1…5) e se uniscono i lati lunghi (in corto) invece dei corti */
  traversi?: number
  inCorto?: boolean
  /** tipo dei sostegni da proporre (null = senza) */
  sostegno: Voce | null
  /** sostegni già messi da tenere (ricomponendo una struttura): al posto di quelli proposti */
  sostegni?: Sostegno[]
  /** pezzi scelti per le torri già messe */
  torri?: Record<string, number[]>
  /** i tipi della legenda (anche quello del sostegno, se è nuovo) */
  voci: Voce[]
  scorte: Scorte
}

export type RigaProposta = { articolo: ArticoloRif; quantita: number; liberi: number | null }

export type PropostaStruttura = {
  larghezza: number
  profondita: number
  /** proprio le misure chieste */
  esatta: boolean
  /** «Come chiesto», «+50 cm di lunghezza», «Ci sta con il materiale libero» */
  nota: string
  /** centrata in (0, 0), dritta, sostegni con numero 0: si mette con posaStruttura */
  struttura: Struttura
  /** lati uguali raggruppati: «2 × 15 m = 3 + 3 + 3 + 3 + 3» */
  lati: { lunghezza: number; pezzi: number[]; quanti: number }[]
  /** pezzi d'americana dei lati per lunghezza (dal più lungo); le torri sono nelle righe */
  pezzi: { lunghezza: number; n: number }[]
  /** tutto il materiale della struttura, con i liberi */
  righe: RigaProposta[]
  /** il materiale libero non basta */
  mancano: RigaProposta[]
  /** mancano proprio pezzi d'americana o giunti (non solo torri o motori, che si possono sub-noleggiare) */
  mancaAmericana: boolean
  /** ingombro esterno, giunti compresi */
  fuori: { larghezza: number; profondita: number }
  sostegni: number
}

/**
 * I lati di fronte con gli stessi pezzi si montano a specchio, così le
 * giunzioni (e i cubi che ci vanno) si guardano. «quali» = solo quei lati.
 */
export function aSpecchio(nodi: Nodo[], lati: Lato[], quali?: ReadonlySet<number>): Lato[] {
  const out = [...lati]
  const v = lati.map((l) => meno(daPianta(nodi[l.b], nodi[l.b].z), daPianta(nodi[l.a], nodi[l.a].z)))
  const modulo = (p: V3) => lungo(p) || 1
  out.forEach((l, j) => {
    if (!l.pezzi || l.curva !== 0 || (quali && !quali.has(j))) return
    const ordinati = [...l.pezzi].sort((a, b) => b - a).join()
    const i = out.findIndex((x, k) => k < j && x.curva === 0 && x.pezzi && [...x.pezzi].sort((a, b) => b - a).join() === ordinati && lungo(vettoriale(v[k], v[j])) < 0.02 * modulo(v[k]) * modulo(v[j]))
    if (i < 0) return
    const p = out[i].pezzi!
    out[j] = { ...l, pezzi: scalare(v[i], v[j]) > 0 ? p : [...p].reverse() }
  })
  return out
}

/** Costruisce la struttura di una forma con quelle misure (null se le misure non si fanno con i pezzi) */
function costruisci(r: RichiestaStruttura, L: number, P: number): PropostaStruttura | null {
  const voce = r.americana
  const dritti = pezziPer(voce, 0)
  if (!dritti.length) return null
  const voci = r.sostegno && !r.voci.some((v) => v.id === r.sostegno!.id) ? [...r.voci, r.sostegno] : r.voci
  const info = FORME[r.forma]
  const len = dritti.map((p) => p.lunghezza)
  const sch = schema(r, L, P, len)
  if (!sch) return null

  // prima le torri (prendono i pezzi verticali dallo stesso magazzino), poi i lati
  const resto = r.scorte ? new Map(r.scorte) : null
  const coppie = sch.coppie
  const nNodi = Math.max(...coppie.flat()) + 1
  const torre = r.sostegno?.simbolo === 'torre' ? r.sostegno : null
  // giunti: dipendono dalla forma e dalle torri, non dalle misure
  const misure: Record<string, number> = { larghezza: L, profondita: P }
  if (r.forma === 'ring-traverso') Object.assign(misure, { traversi: Math.min(5, Math.max(1, Math.round(r.traversi ?? 1))), inCorto: r.inCorto ? 1 : 0 })
  const base: Struttura = {
    id: nuovoId(),
    livello: 'allestimento',
    etichetta: '',
    note: '',
    tipo: 'struttura',
    voce: voce.id,
    nome: '',
    quota: r.quota,
    nodi: sch.nodi(() => 0),
    lati: coppie.map(([a, b]) => ({ a, b, curva: 0 })),
    sostegni: [],
    ...(r.torri ? { torri: r.torri } : {}),
    modello: { forma: r.forma, misure, centro: { x: 0, y: 0 }, rotazione: 0 },
    bloccata: false,
    nascosta: false,
  }
  if (torre) base.sostegni = base.nodi.map((_, i) => ({ id: nuovoId(), voce: torre.id, numero: 0, ...suNodo(base, i)! }))
  // prima i giunti liberi in magazzino: se non sono quelli che si prenderebbero da soli, si segnano
  const daSoli = giunti(base, voce, voci)
  giunti(base, voce, voci, { liberi: r.scorte }).forEach((g, i) => {
    if (g?.incastro && g.incastro.pezzo.id !== daSoli[i]?.incastro?.pezzo.id) base.nodi[i] = { ...base.nodi[i], giunto: { pezzo: g.incastro.pezzo.id } }
  })
  if (torre) {
    // con la gamba in giù la torre è più corta: se i suoi pezzi non vengono giusti, l'americana sta un po' più su
    const cima = cimaTorre({ ...base }, voci, base.sostegni[0])
    const t = torreStruttura(r, torre, voce, cima)
    if (cima < r.quota - 0.005 && t.pezzi.length) base.quota = Math.round((r.quota + t.alta - cima) * 1000) / 1000
    const torri = r.sostegni ? r.sostegni.filter((x) => x.voce === torre.id).length : nNodi
    for (const p of resto ? t.pezzi : []) {
      const id = p.articolo.id
      if (resto!.has(id)) resto!.set(id, resto!.get(id)! - torri)
    }
  }
  const ing = ingombri({ ...base }, voci)
  const ingombro = (da: number, verso: number) => {
    const i = coppie.findIndex(([a, b]) => (a === da && b === verso) || (a === verso && b === da))
    return i < 0 ? 0 : coppie[i][0] === da ? ing.a[i] : ing.b[i]
  }
  const nodi: Nodo[] = sch.nodi(ingombro).map((p, i) => ({ ...base.nodi[i], ...p }))
  // metri d'americana di ogni lato: distanza dei nodi meno i giunti. Un traverso tra
  // giunti diversi (angoli a 2 vie e cubi a T) può non tornare esatto: lì si arrotonda
  // per eccesso come nei lati disegnati a mano
  const lunghe = coppie.map(([a, b]) => Math.round((distanza(nodi[a], nodi[b]) - ingombro(a, b) - ingombro(b, a)) / PASSO) * 5 / 100)
  const esatti = lunghe.map((x) => !!componiLimitato(x, len, len.map(() => null)))
  const sub = componiLati(lunghe.filter((_, i) => esatti[i]), dritti, resto)
  if (!sub) return null
  const pezziLati: (number[] | null)[] = []
  let k = 0
  for (let i = 0; i < lunghe.length; i++) pezziLati.push(esatti[i] ? sub.pezzi[k++] : null)
  const s: Struttura = { ...base, nodi, lati: aSpecchio(nodi, base.lati.map((l, i) => (pezziLati[i] ? { ...l, pezzi: pezziLati[i]! } : l))) }
  if (r.sostegni) s.sostegni = r.sostegni
  else if (r.sostegno) s.sostegni = posizioniConsigliate(s, voce.campata, info.soloNodi || r.sostegno.simbolo === 'torre').map((p) => ({ id: nuovoId(), voce: r.sostegno!.id, numero: 0, ...p }))
  else s.sostegni = []

  // materiale: quello vero della struttura (lati, giunti, torri con basi, motori con accessori)
  const per = new Map<string, RigaProposta>()
  for (const x of dettaglioStruttura(s, voci).righe) {
    const v = per.get(x.articolo.id)
    per.set(x.articolo.id, { articolo: x.articolo, quantita: (v?.quantita ?? 0) + x.quantita, liberi: r.scorte?.has(x.articolo.id) ? r.scorte.get(x.articolo.id)! : null })
  }
  const righe = [...per.values()]
  // pezzi dei lati: quelli scelti, o (traverso che non torna) quelli che conta il dettaglio
  const perLato = pezziLati.map((p, i) => {
    if (p) return p
    const c = componi(lunghe[i], len)
    return c ? c.conta.flatMap((n, j) => new Array<number>(n).fill(len[j])).sort((x, y) => y - x) : []
  })
  const conta = new Map<number, number>()
  for (const l of perLato) for (const x of l) conta.set(x, (conta.get(x) ?? 0) + 1)
  const gruppi: { lunghezza: number; pezzi: number[]; quanti: number }[] = []
  perLato.forEach((p, i) => {
    const g = gruppi.find((x) => x.pezzi.join() === p.join() && Math.abs(x.lunghezza - lunghe[i]) < 1e-6)
    if (g) g.quanti++
    else gruppi.push({ lunghezza: lunghe[i], pezzi: p, quanti: 1 })
  })
  const sez = voce.larghezza
  const m = misureStruttura(s)
  const g = giunti(s, voce, voci)
  const estremi = info.rettangolo ? sez : (g[0] ? sez / 2 : 0) + (g[1] ? sez / 2 : 0)
  const mancano = righe.filter((x) => x.liberi !== null && x.quantita > x.liberi)
  const propri = new Set([...dritti.map((p) => p.articolo.id), voce.cubo?.id, voce.angolo?.id, ...g.map((x) => x?.articolo?.id)])
  return {
    larghezza: L,
    profondita: P,
    esatta: false,
    nota: '',
    struttura: s,
    lati: gruppi,
    pezzi: [...conta.entries()].sort((a, b) => b[0] - a[0]).map(([lunghezza, n]) => ({ lunghezza, n })),
    righe,
    mancano,
    mancaAmericana: mancano.some((x) => propri.has(x.articolo.id)),
    fuori: { larghezza: m.larghezza + estremi, profondita: info.rettangolo ? m.profondita + sez : sez },
    sostegni: s.sostegni.length,
  }
}

const cm = (n: number) => (Math.abs(n) >= 1 ? m(Math.abs(n)) : `${Math.round(Math.abs(n) * 100)} cm`)

/**
 * Proposte per una struttura: le misure chieste se si fanno esatte con i
 * pezzi, altrimenti le più vicine sotto e sopra (al massimo 3); se il
 * materiale libero non basta, anche la più grande che ci sta.
 */
export function proposteStruttura(r: RichiestaStruttura): PropostaStruttura[] {
  const dritti = pezziPer(r.americana, 0)
  if (!dritti.length || !(r.larghezza > 0)) return []
  const rett = FORME[r.forma].rettangolo
  if (rett && !(r.profondita > 0)) return []
  const len = dritti.map((p) => p.lunghezza)
  const fattibile = (x: number) => x > 0 && !!componiLimitato(x, len, len.map(() => null))
  const vicine = (x: number): number[] => {
    const tondo = Math.round(x / PASSO) * PASSO
    if (fattibile(tondo)) return [tondo]
    const out: number[] = []
    for (let k = 1; k <= 60; k++) if (fattibile(tondo - k * PASSO)) { out.push(Math.round((tondo - k * PASSO) * 100) / 100); break }
    for (let k = 1; k <= 60; k++) if (fattibile(tondo + k * PASSO)) { out.push(Math.round((tondo + k * PASSO) * 100) / 100); break }
    return out
  }
  const Ls = vicine(r.larghezza)
  const Ps = rett ? vicine(r.profondita) : [0]
  const combinazioni = Ls.flatMap((L) => Ps.map((P) => ({ L, P, d: Math.abs(L - r.larghezza) + Math.abs(P - r.profondita * (rett ? 1 : 0)) }))).sort((a, b) => a.d - b.d)
  const nome = rett ? ['di lunghezza', 'di profondità'] : ['', '']
  const nota = (L: number, P: number) => {
    const parti: string[] = []
    const dL = L - r.larghezza
    const dP = rett ? P - r.profondita : 0
    if (Math.abs(dL) > 0.004) parti.push(`${dL > 0 ? '+' : '−'}${cm(dL)}${nome[0] ? ` ${nome[0]}` : ''}`)
    if (Math.abs(dP) > 0.004) parti.push(`${dP > 0 ? '+' : '−'}${cm(dP)} ${nome[1]}`)
    return parti.length ? parti.join(', ') : 'Come chiesto'
  }
  const proposte: PropostaStruttura[] = []
  for (const c of combinazioni) {
    const p = costruisci(r, c.L, c.P)
    if (!p) continue
    proposte.push({ ...p, esatta: c.d < 0.004, nota: nota(c.L, c.P) })
    if (proposte.length >= 3) break
  }
  // l'americana non basta: la misura più grande (a passi di 50 cm) che ci sta con quella libera
  if (r.scorte && proposte.length && proposte.every((p) => p.mancaAmericana)) {
    const L0 = proposte[0].larghezza
    const P0 = proposte[0].profondita
    cerca: for (let d = 0.5; d <= 6 + 1e-9; d += 0.5) {
      const prove: [number, number][] = rett ? [[L0 - d, P0], [L0, P0 - d], [L0 - d, P0 - d]] : [[L0 - d, 0]]
      for (const [L, P] of prove) {
        if (L < 1 || (rett && P < 1)) continue
        const p = costruisci(r, L, P)
        if (p && !p.mancaAmericana) {
          proposte.push({ ...p, nota: `Ci sta con il materiale libero (${nota(L, P).toLowerCase()})` })
          break cerca
        }
      }
    }
  }
  return proposte
}

/** «15 × 8 m» o «8 m» delle misure di un modello */
export function testoMisureModello(forma: FormaStruttura, L: number, P: number): string {
  return FORME[forma].rettangolo ? `${fmt.format(L)} × ${fmt.format(P)} m` : `${fmt.format(L)} m`
}

/** Mette sulla pianta la struttura di una proposta, centrata in «centro»: nome e numeri dei sostegni nuovi */
export function posaStruttura(doc: Documento, s: Struttura, centro: Punto): Struttura {
  const numeri = new Map<string, number>()
  const numero = (voce: string) => {
    const n = numeri.get(voce) ?? prossimoNumero(doc, voce)
    numeri.set(voce, n + 1)
    return n
  }
  const da = s.modello?.centro ?? centroStruttura(s)
  const spostata = spostaStruttura(s, centro.x - da.x, centro.y - da.y)
  const radice = s.modello && eForma(s.modello.forma) ? FORME[s.modello.forma].radice : 'Americana'
  return {
    ...spostata,
    id: nuovoId(),
    nome: s.nome || nomeNuovaStruttura(doc, radice),
    sostegni: s.sostegni.map((x) => ({ ...x, id: nuovoId(), numero: numero(x.voce) })),
  }
}

/** Tipo di sostegno più usato da una struttura (per ricomporla e consigliare dove metterli) */
export function sostegnoPrincipale(doc: Documento, s: Struttura): Voce | null {
  const conta = new Map<string, number>()
  for (const x of s.sostegni) conta.set(x.voce, (conta.get(x.voce) ?? 0) + 1)
  const id = [...conta.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
  return id ? trovaVoce(doc, id) : null
}

/**
 * Richiesta per ricomporre una struttura nata da un modello con misure nuove:
 * stessa forma, quota e sostegni (stanno sugli stessi lati, alla stessa frazione).
 */
export function richiestaDa(doc: Documento, s: Struttura, misure: { larghezza: number; profondita: number }, scorte: Scorte): RichiestaStruttura | null {
  const americana = trovaVoce(doc, s.voce)
  if (!s.modello || !eForma(s.modello.forma) || !americana) return null
  const m = s.modello.misure
  return { forma: s.modello.forma, ...misure, traversi: m.traversi, inCorto: m.inCorto === 1, quota: s.quota, americana, sostegno: sostegnoPrincipale(doc, s), sostegni: s.sostegni, torri: s.torri, voci: doc.voci, scorte }
}

/** La struttura con la forma della proposta, dove sta e girata com'è (nome, quota, sostegni e stato restano) */
export function rifaiStruttura(s: Struttura, p: PropostaStruttura): Struttura {
  const m = s.modello ?? { centro: centroStruttura(s), rotazione: 0 }
  const n = spostaStruttura(ruotaStruttura(p.struttura, m.rotazione, { x: 0, y: 0 }), m.centro.x, m.centro.y)
  return { ...s, nodi: n.nodi, lati: n.lati, modello: n.modello }
}

/** Sostegni di quel tipo rimessi dove li consiglia la campata (i numeri già usati restano) */
export function sostegniConsigliati(doc: Documento, s: Struttura, sostegno: Voce): Struttura {
  const americana = trovaVoce(doc, s.voce)
  const forma = s.modello && eForma(s.modello.forma) ? s.modello.forma : null
  const pos = posizioniConsigliate(s, americana?.campata ?? 6, !!forma && FORME[forma].soloNodi && sostegno.simbolo === 'torre')
  const vecchi = s.sostegni.filter((x) => x.voce === sostegno.id).map((x) => x.numero).sort((a, b) => a - b)
  let prossimo = prossimoNumero(doc, sostegno.id)
  const nuovi = pos.map((p, i) => ({ id: nuovoId(), voce: sostegno.id, numero: vecchi[i] ?? prossimo++, ...p }))
  return { ...s, sostegni: [...s.sostegni.filter((x) => x.voce !== sostegno.id), ...nuovi] }
}

/**
 * Pezzi liberi per la pianta: quelli liberi nel magazzino (o nelle date del
 * lavoro) meno quelli già usati sulla pianta (tranne la struttura «escludi»).
 */
export function scorteResidue(doc: Documento, liberi: Map<string, number> | null, escludi?: string): Scorte {
  if (!liberi) return null
  const resto = new Map(liberi)
  const altri = escludi ? { ...doc, elementi: doc.elementi.filter((e) => e.id !== escludi) } : doc
  for (const r of materiale(altri)) if (resto.has(r.articolo.id)) resto.set(r.articolo.id, resto.get(r.articolo.id)! - r.quantita)
  return resto
}

// ---------------------------------------------------------------------
// Lista del materiale
// ---------------------------------------------------------------------

export type RigaMateriale = {
  articolo: ArticoloRif
  quantita: number
  /** sigle dei tipi che lo usano */
  voci: string[]
}

export type ContoVoce = {
  voce: Voce
  /** apparecchi, strutture o sostegni messi */
  elementi: number
  /** pezzi (apparecchi, torri, motori) o metri (americane) */
  quantita: number
  /** manca l'articolo del magazzino: non finisce nella lista */
  senzaArticolo: boolean
}

export function contaVoci(doc: Documento): ContoVoce[] {
  return doc.voci.map((voce) => {
    let elementi = 0
    let quantita = 0
    /** torri senza pezzi da contare */
    let vuote = false
    for (const e of doc.elementi) {
      if (e.tipo === 'apparecchio' && e.voce === voce.id) {
        elementi++
        quantita += quantitaApparecchio(e, voce)
        if (voce.simbolo === 'torre' && !torreSola(e, voce).pezzi.length) vuote = true
      } else if (e.tipo === 'struttura') {
        if (e.voce === voce.id) {
          elementi++
          quantita += latiStruttura(e).reduce((t, l) => t + l.lunghezza, 0)
        }
        const n = e.sostegni.filter((x) => x.voce === voce.id).length
        elementi += n
        quantita += n
        if (n && voce.simbolo === 'torre' && !torreStruttura(e, voce, trovaVoce(doc, e.voce), Math.max(1, e.quota)).pezzi.length) vuote = true
      }
    }
    const senzaArticolo = voce.simbolo === 'americana' ? voce.pezzi.length === 0 : voce.simbolo === 'torre' ? vuote : !voce.articolo
    return { voce, elementi, quantita, senzaArticolo }
  })
}

/** Materiale che serve per l'allestimento, per articolo del magazzino */
export function materiale(doc: Documento): RigaMateriale[] {
  const righe = new Map<string, RigaMateriale>()
  const aggiungi = (articolo: ArticoloRif, n: number, sigla: string) => {
    if (n <= 0) return
    const r = righe.get(articolo.id) ?? { articolo, quantita: 0, voci: [] }
    r.quantita += n
    if (!r.voci.includes(sigla)) r.voci.push(sigla)
    righe.set(articolo.id, r)
  }
  for (const e of doc.elementi) {
    if (e.tipo === 'apparecchio') {
      const voce = trovaVoce(doc, e.voce)
      if (voce?.simbolo === 'torre') for (const r of righeTorre(torreSola(e, voce), voce)) aggiungi(r.articolo, r.quantita, voce.sigla)
      else if (voce?.articolo) aggiungi(voce.articolo, quantitaApparecchio(e, voce), voce.sigla)
    } else if (e.tipo === 'struttura') {
      for (const r of dettaglioStruttura(e, doc.voci).righe) aggiungi(r.articolo, r.quantita, r.sigla)
    }
  }
  // nell'ordine della legenda (strutture, luci, audio, video, altro), poi per nome
  const ordine = new Map(vociOrdinate(doc.voci).map((v, i) => [v.sigla, i]))
  const pos = (r: RigaMateriale) => Math.min(...r.voci.map((s) => ordine.get(s) ?? 999))
  return [...righe.values()].sort((a, b) => pos(a) - pos(b) || a.articolo.nome.localeCompare(b.articolo.nome, 'it', { numeric: true }))
}

export function haAllestimento(doc: Documento): boolean {
  return doc.elementi.some((e) => e.livello === 'allestimento')
}

/** Ingombro sulla pianta di un apparecchio (per la selezione) */
export const angoliApparecchio = (a: Apparecchio) => angoliOggetto(a)
