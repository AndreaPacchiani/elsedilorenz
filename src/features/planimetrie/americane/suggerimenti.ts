import type { ArticoloRif } from '../modello'
import { pezzoDaNome, sezioneDaNome } from '../allestimento'
import type { PezzoCatalogo, Serie } from './catalogo'

/**
 * Che articolo del magazzino potrebbe essere ogni pezzo, guardando codice e
 * nome. Sono solo suggerimenti: li conferma chi usa l'app.
 */

/** Un articolo del magazzino come si riconosce: il codice del produttore di solito sta nel modello */
export type DaRiconoscere = ArticoloRif & { modello?: string | null }

const stretto = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '')

function somiglia(serie: Serie, p: PezzoCatalogo, a: DaRiconoscere): number {
  const testo = stretto(`${a.modello ?? ''} ${a.codice} ${a.nome}`)
  // il codice del produttore scritto per intero, e non come inizio di uno più lungo
  const codice = stretto(p.codice)
  if (codice.length >= 5) {
    const i = testo.indexOf(codice)
    if (i >= 0 && !/\d/.test(testo[i + codice.length] ?? '')) return 3
  }
  // se no: stessa forma, stessa sezione, stessa misura
  const triangolare = /triang/i.test(a.nome)
  if (triangolare !== (serie.sezione.forma === 'triangolare')) return 0
  const sigla = testo.includes(stretto(serie.serie))
  const sezione = sezioneDaNome(a.nome)
  if (!sigla && (sezione === null || serie.sezione.forma === 'rettangolare' || Math.abs(sezione - serie.sezione.larghezza) > 0.006)) return 0
  const cubo = /\bcubo\b|box\s*corner/i.test(a.nome)
  const giunto = /angolo|corner|cubo|\bbase|piastra|spigot|cerniera/i.test(a.nome)
  if (p.tipo === 'cubo') return cubo ? 2 : 0
  if (giunto) return 0
  const m = pezzoDaNome(a.nome)
  if (!m) return 0
  if (p.tipo === 'dritto') return m.raggio === 0 && Math.abs(m.lunghezza - p.lunghezza!) < 0.006 ? 2 : 0
  return 0
}

/** Pezzo del catalogo → articolo che gli somiglia di più (ogni articolo una volta sola) */
export function suggerisci(serie: Serie, articoli: DaRiconoscere[]): Record<string, ArticoloRif> {
  const prove = serie.pezzi
    .flatMap((p) => articoli.flatMap((a) => {
      const voto = somiglia(serie, p, a)
      return voto ? [{ p, a, voto }] : []
    }))
    .sort((x, y) => y.voto - x.voto)
  const r: Record<string, ArticoloRif> = {}
  const presi = new Set<string>()
  for (const { p, a } of prove) {
    if (r[p.id] || presi.has(a.id)) continue
    r[p.id] = { id: a.id, nome: a.nome, codice: a.codice }
    presi.add(a.id)
  }
  return r
}
