import type { ArticoloRif, Voce } from '../modello'
import { gradiTra } from './spazio'
import { conSerie, nomeSerie, SERIE, serieVoce, type PezzoCatalogo, type Serie, type SerieVoce } from './catalogo'

/** Passaggi tra un tipo della legenda e il catalogo: scegliere la serie, collegare i pezzi al magazzino */

const PROPRIO = 'mio-'

/** Un pezzo del magazzino che nel catalogo non c'è (una curva fatta su misura…): resta nel tipo, con le sue misure */
export function pezzoProprio(a: ArticoloRif, m: { lunghezza: number; raggio: number }): PezzoCatalogo {
  const base = { id: PROPRIO + a.id, codice: a.codice, nome: a.nome, peso: null }
  return m.raggio > 0 ? { ...base, tipo: 'curvo', raggio: m.raggio, angolo: ((m.lunghezza / m.raggio) * 180) / Math.PI } : { ...base, tipo: 'dritto', lunghezza: m.lunghezza }
}

/** La serie intera da cui viene il tipo, con i pezzi suoi (se il catalogo non la conosce: quello che c'è nel tipo) */
export function serieIntera(v: SerieVoce): Serie {
  const s = SERIE.find((x) => x.id === v.id)
  if (!s) return { id: v.id, produttore: '', serie: v.nome, sezione: v.sezione, fonte: '', stato: 'da completare', pezzi: v.pezzi }
  return { ...s, pezzi: [...s.pezzi, ...v.pezzi.filter((p) => !s.pezzi.some((q) => q.id === p.id))] }
}

const nuova = (voce: Voce, s: Serie, articoli: Record<string, ArticoloRif>, scelti: readonly string[] = voce.serie?.id === s.id ? (voce.serie.scelti ?? []) : []) => {
  const r = serieVoce(s, articoli, scelti)
  return conSerie(voce, { ...r, nome: s.produttore ? nomeSerie(s) : s.serie })
}

/** Che pezzi della serie sono quelli già scelti nel tipo: stessa sezione quadrata, stessa lunghezza, il cubo, l'angolo a 90° */
function giaScelti(voce: Voce, s: Serie): Record<string, ArticoloRif> {
  if (voce.serie || s.sezione.forma !== 'quadrata' || Math.abs(voce.larghezza - s.sezione.larghezza) > 0.006) return {}
  const r: Record<string, ArticoloRif> = {}
  for (const p of voce.pezzi) {
    const q = p.raggio ? null : s.pezzi.find((x) => x.tipo === 'dritto' && Math.abs(x.lunghezza! - p.lunghezza) < 0.006)
    if (q) r[q.id] = p.articolo
  }
  const cubo = s.pezzi.find((x) => x.tipo === 'cubo' && x.attacchi)
  const angolo = s.pezzi.find((x) => x.tipo === 'angolo' && x.attacchi?.length === 2 && Math.abs(gradiTra(x.attacchi[0].d, x.attacchi[1].d) - 90) < 1)
  if (cubo && voce.cubo) r[cubo.id] = voce.cubo
  if (angolo && voce.angolo) r[angolo.id] = voce.angolo
  return r
}

/**
 * Passa il tipo a una serie del catalogo. I pezzi del magazzino che aveva già
 * restano collegati; quelli che nel catalogo non ci sono (una curva fatta su
 * misura) restano con le loro misure. Con una sezione diversa si riparte da capo.
 */
export function usaSerie(voce: Voce, s: Serie, salvati: Record<string, ArticoloRif>): Voce {
  const scelti = giaScelti(voce, s)
  const suoi = new Set(Object.values(scelti).map((a) => a.id))
  const articoli = { ...Object.fromEntries(Object.entries(salvati).filter(([, a]) => !suoi.has(a.id))), ...scelti }
  const presi = new Set(Object.values(articoli).map((a) => a.id))
  const miei = !suoi.size ? [] : voce.pezzi.filter((p) => !presi.has(p.articolo.id))
  const propri = miei.map((p) => pezzoProprio(p.articolo, p))
  return nuova(voce, { ...s, pezzi: [...s.pezzi, ...propri] }, { ...articoli, ...Object.fromEntries(miei.map((p, i) => [propri[i].id, p.articolo])) })
}

/** Collega un pezzo a un articolo del magazzino (null = lo scollega; un pezzo suo si toglie) */
export function collega(voce: Voce, pezzo: string, articolo: ArticoloRif | null): Voce {
  if (!voce.serie) return voce
  const s = serieIntera(voce.serie)
  const articoli = Object.fromEntries(Object.entries(voce.serie.articoli).filter(([k, a]) => k !== pezzo && a.id !== articolo?.id))
  if (articolo) articoli[pezzo] = articolo
  const pezzi = !articolo && pezzo.startsWith(PROPRIO) ? s.pezzi.filter((p) => p.id !== pezzo) : s.pezzi
  return nuova(voce, { ...s, pezzi }, articoli)
}

/** Un dritto o un curvo che non si ha: si usa lo stesso (da noleggiare), o non più */
export function usaSenza(voce: Voce, pezzo: string, si: boolean): Voce {
  if (!voce.serie) return voce
  const altri = (voce.serie.scelti ?? []).filter((x) => x !== pezzo)
  return nuova(voce, serieIntera(voce.serie), voce.serie.articoli, si ? [...altri, pezzo] : altri)
}

/** Aggiunge alla serie un pezzo del magazzino che nel catalogo non c'è */
export function conProprio(voce: Voce, a: ArticoloRif, m: { lunghezza: number; raggio: number }): Voce {
  if (!voce.serie) return voce
  const s = serieIntera(voce.serie)
  const p = pezzoProprio(a, m)
  return nuova(voce, { ...s, pezzi: [...s.pezzi.filter((q) => q.id !== p.id), p] }, { ...voce.serie.articoli, [p.id]: a })
}

/** Torna alle misure scritte a mano: restano i pezzi collegati al magazzino */
export function senzaSerie(voce: Voce): Voce {
  const { serie, ...resto } = voce
  if (!serie) return voce
  const miei = new Set(Object.values(serie.articoli).map((a) => a.id))
  const suo = (a: ArticoloRif | null) => (a && miei.has(a.id) ? a : null)
  return { ...resto, pezzi: voce.pezzi.filter((p) => miei.has(p.articolo.id)), cubo: suo(voce.cubo), angolo: suo(voce.angolo) }
}
