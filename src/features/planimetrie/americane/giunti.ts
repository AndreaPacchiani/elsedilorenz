import type { ArticoloRif } from '../modello'
import { articoloDi, attacchiAngolo, correntiIn, type Attacco, type PezzoCatalogo, type Sezione, type SerieVoce } from './catalogo'
import { applica, GIU, gradiTra, meno, per, portaSu, scalare, SU, traverso, versore, type Giro, type V3 } from './spazio'

/**
 * Che pezzo ci va su un nodo: si guardano le direzioni vere dei lati nello
 * spazio e come è girata la loro sezione, e si cerca nel catalogo il pezzo i cui
 * attacchi combaciano, provando tutti i modi di girarlo (mai a specchio: un
 * pezzo destro non diventa sinistro). Se nessuno va bene si dice che manca:
 * un articolo sbagliato non entra mai nel materiale.
 */

/** Un lato (o una torre) che arriva sul nodo. su = null: si gira come serve al pezzo */
export type Via = { d: V3; su: V3 | null }

export type Incastro = {
  pezzo: PezzoCatalogo
  attacchi: Attacco[]
  giro: Giro
  /** per ogni via, quale attacco del pezzo la prende */
  vie: number[]
}

/** Quanto può essere storto un lato rispetto all'attacco, in gradi */
export const TOLLERANZA = 1
/** Distanza massima tra i correnti del lato e quelli dell'attacco, in metri */
const SCARTO = 0.004

const combaciano = (a: V3[], b: V3[]) => a.length === b.length && a.every((p) => b.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < SCARTO))

/** Due pezzi in linea si attaccano solo se i loro correnti si guardano */
export function stessaSezione(sez: Sezione, v: Via, w: Via): boolean {
  if (!v.su || !w.su) return true
  const d = per(v.d, -1)
  const su = versore(meno(w.su, per(d, scalare(w.su, d))))
  return combaciano(correntiIn(sez, v.d, v.su), correntiIn(sez, d, su))
}

/** Gli attacchi di un pezzo per quelle vie: una cerniera si apre quanto serve */
function attacchiPer(p: PezzoCatalogo, vie: Via[]): Attacco[] {
  if (!p.apertura) return p.attacchi ?? []
  if (vie.length !== 2) return []
  const g = gradiTra(vie[0].d, vie[1].d)
  return g >= p.apertura.da && g <= p.apertura.a ? attacchiAngolo(g, p.apertura.braccio) : []
}

/** Il pezzo girato in modo che ogni via trovi il suo attacco (null = non va) */
function incastra(pezzo: PezzoCatalogo, vie: Via[], serie: SerieVoce, gradi: number): Incastro | null {
  const attacchi = attacchiPer(pezzo, vie)
  // solo un cubo componibile può restare con delle facce libere
  if (attacchi.length < vie.length || (pezzo.tipo !== 'cubo' && attacchi.length !== vie.length)) return null
  const sez = serie.sezione
  const coseno = Math.cos((gradi * Math.PI) / 180)
  const prima = Math.max(0, vie.findIndex((v) => v.su))
  const v0 = vie[prima]
  const mondo = vie.map((v) => v.su && correntiIn(sez, v.d, v.su))
  const guida0 = mondo[prima]?.find((c) => Math.hypot(...c) > 0.005)
  let migliore: { i: Incastro; errore: number } | null = null
  for (const a of attacchi) {
    const locali = correntiIn(sez, a.d, a.su)
    // come girarlo attorno al primo lato: un corrente su ognuno dei correnti o, per un tubo solo, seguendo un altro lato
    const coppie: [V3, V3][] = []
    if (guida0) for (const c of locali) if (Math.hypot(...c) > 0.005) coppie.push([c, guida0])
    const altra = vie.find((v) => Math.abs(scalare(v.d, v0.d)) < 0.999)
    if (!coppie.length && altra) for (const b of attacchi) if (Math.abs(scalare(b.d, a.d)) < 0.999) coppie.push([b.d, altra.d])
    if (!coppie.length) coppie.push([traverso(a.d), v0.su ?? traverso(v0.d)])
    for (const [qui, la] of coppie) {
      const giro = portaSu(a.d, qui, v0.d, la)
      const girati = attacchi.map((b) => ({ d: applica(giro, b.d), su: applica(giro, b.su) }))
      const usati = new Set<number>()
      let errore = 0
      const scelte = vie.map((v, i) => {
        const k = girati.findIndex((b, j) => !usati.has(j) && scalare(b.d, v.d) >= coseno - 1e-9 && (!mondo[i] || gradi > TOLLERANZA || combaciano(mondo[i], correntiIn(sez, b.d, b.su))))
        if (k >= 0) {
          usati.add(k)
          errore += 1 - scalare(girati[k].d, v.d)
        }
        return k
      })
      if (scelte.includes(-1)) continue
      if (!migliore || errore < migliore.errore - 1e-12) migliore = { i: { pezzo, attacchi, giro, vie: scelte }, errore }
    }
  }
  return migliore?.i ?? null
}

const memoria = new WeakMap<SerieVoce, Map<string, Incastro[]>>()

/** Tutti i pezzi della serie che vanno bene su quelle vie */
export function incastri(serie: SerieVoce, vie: Via[], gradi = TOLLERANZA): Incastro[] {
  let m = memoria.get(serie)
  if (!m) memoria.set(serie, (m = new Map()))
  const cifra = (v: V3 | null) => (v ? v.map((x) => x.toFixed(4)).join() : '-')
  const chiave = `${gradi}|${vie.map((v) => `${cifra(v.d)};${cifra(v.su)}`).join('|')}`
  let r = m.get(chiave)
  if (!r) {
    if (m.size > 2000) m.clear()
    r = serie.pezzi.flatMap((p) => ((p.tipo === 'angolo' || p.tipo === 'cubo' || p.tipo === 'cerniera') && incastra(p, vie, serie, gradi)) || [])
    m.set(chiave, r)
  }
  return r
}

export type Scelta = {
  /** pezzo scelto a mano, se va ancora bene */
  mano?: string
  /** cosa si preferisce dove vanno bene tutti e due */
  preferito: 'cubo' | 'angolo'
  /** pezzi liberi in magazzino, per articolo (null = non si sa) */
  liberi?: ReadonlyMap<string, number> | null
}

/** In ordine: scelto a mano, libero in magazzino, in magazzino, il tipo preferito, meno facce vuote, il più leggero */
export function scegli(serie: SerieVoce, tutti: Incastro[], o: Scelta): Incastro | null {
  const voto = (i: Incastro): number[] => {
    const a = serie.articoli[i.pezzo.id]
    const liberi = a ? (o.liberi?.get(a.id) ?? (o.liberi ? 0 : 1)) : 0
    return [i.pezzo.id === o.mano ? 0 : 1, liberi > 0 ? 0 : 1, a ? 0 : 1, (i.pezzo.tipo === 'cubo') === (o.preferito === 'cubo') ? 0 : 1, i.pezzo.tipo === 'cerniera' ? 1 : 0, i.attacchi.length - i.vie.length, i.pezzo.peso ?? 1e3]
  }
  return tutti.reduce<{ i: Incastro; v: number[] } | null>((best, i) => {
    const v = voto(i)
    const k = best ? v.findIndex((x, n) => x !== best.v[n]) : 0
    return !best || (k >= 0 && v[k] < best.v[k]) ? { i, v } : best
  }, null)?.i ?? null
}

/** Metri dal nodo all'attacco, lungo il lato */
export const braccio = (i: Incastro, via: number) => {
  const a = i.attacchi[i.vie[via]]
  return scalare(a.p, a.d)
}

// ---------------------------------------------------------------------
// Quando manca
// ---------------------------------------------------------------------

const tondo = (g: number) => Math.round(g * 10) / 10
const gradi = (g: number) => `${String(tondo(g)).replace('.', ',')}°`

/** Come sono messi i lati: quante vie, gli angoli in piano tra uno e l'altro, chi sale e chi scende */
function com_e(dir: V3[]) {
  const piano = dir.filter((d) => Math.abs(d[2]) < 0.2)
  const verso = piano.map((d) => (Math.atan2(d[1], d[0]) * 180) / Math.PI).sort((a, b) => a - b)
  const passi = verso.length < 2 ? [] : verso.map((g, i) => (i ? g - verso[i - 1] : g + 360 - verso[verso.length - 1]))
  return { n: dir.length, passi: passi.map(tondo).sort((a, b) => a - b), su: dir.some((d) => scalare(d, SU) > 0.2), giu: dir.some((d) => scalare(d, GIU) > 0.2) }
}

function descrivi(dir: V3[]): string {
  if (dir.length === 2) return `a 2 vie da ${gradi(gradiTra(dir[0], dir[1]))}`
  const c = com_e(dir)
  const uguali = c.passi.length > 1 && c.passi.every((g) => Math.abs(g - c.passi[0]) < 1)
  const piano = uguali ? (c.passi.length === 4 ? ' a croce' : c.passi.length === 2 ? ' dritto' : ` da ${gradi(c.passi[0])}`) : c.passi.length === 3 && Math.abs(c.passi[2] - 180) < 1 && Math.abs(c.passi[0] - 90) < 1 ? ' a T' : c.passi.length === 2 ? ` da ${gradi(c.passi[0])}` : c.passi.length ? ` (${c.passi.map(gradi).join(', ')})` : ''
  return `a ${c.n} vie${piano}${c.su && c.giu ? ', con salita e discesa' : c.giu ? ', con discesa' : c.su ? ', con salita' : ''}`
}

/** «Manca un angolo a 2 vie da 100°» e cosa c'è di più vicino */
export function mancante(serie: SerieVoce, vie: Via[]): { testo: string; vicini: string } {
  const dir = vie.map((v) => v.d)
  const testo = `Manca un angolo ${descrivi(dir)}`
  // lo stesso pezzo ma con la sezione girata in un altro modo
  if (incastri(serie, vie.map((v) => ({ ...v, su: null }))).length && vie.some((v) => v.su)) return { testo, vicini: `C’è, ma non con ${serie.sezione.forma === 'triangolare' ? 'l’apice' : 'la sezione'} da questa parte` }
  const angoli = serie.pezzi.filter((p) => p.tipo === 'angolo' && p.attacchi)
  if (vie.length === 2) {
    const g = gradiTra(dir[0], dir[1])
    const ha = [...new Set(angoli.flatMap((p) => (p.attacchi!.length === 2 ? [Math.round(gradiTra(p.attacchi![0].d, p.attacchi![1].d))] : [])))]
    if (serie.pezzi.some((p) => p.tipo === 'cubo') && !ha.includes(90)) ha.push(90)
    const sotto = ha.filter((x) => x < g).sort((a, b) => b - a)[0]
    const sopra = ha.filter((x) => x > g).sort((a, b) => a - b)[0]
    const v = [sotto, sopra].filter((x): x is number => x !== undefined).map((x) => `${x}°`)
    return { testo, vicini: v.length ? `${v.length > 1 ? 'I più vicini' : 'Il più vicino'}: ${v.join(' e ')}` : 'Nel catalogo di questa serie non ci sono angoli' }
  }
  const stesse = [...new Set(angoli.flatMap((p) => (p.attacchi!.length === vie.length ? [descrivi(p.attacchi!.map((a) => a.d)).replace(/^a \d+ vie ?,? ?/, '')] : [])))].filter(Boolean)
  return { testo, vicini: stesse.length ? `A ${vie.length} vie ci sono solo: ${stesse.join('; ')}` : `In questa serie non ci sono angoli a ${vie.length} vie` }
}

export const articoloIncastro = (serie: SerieVoce, i: Incastro): ArticoloRif | null => articoloDi(serie, i.pezzo)
