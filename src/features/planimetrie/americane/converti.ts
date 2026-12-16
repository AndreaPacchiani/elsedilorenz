import { giunti, gradiAttorno, nodoSostegno, viaLato } from '../allestimento'
import { direzioneLato, leggiDocumento, versioneSalvata, type Documento, type Nodo, type Struttura, type Voce } from '../modello'

/**
 * Disegni fatti prima del catalogo (versione 6 o meno). Forma, misure e lista
 * del materiale restano quelle di prima: dove l'app di allora contava un pezzo
 * che lì non va bene (un angolo da 90° su due lati a 120°, un cubo su tre lati a
 * 120°) il nodo si segna «vecchio». Il pezzo resta nella lista, con un avviso;
 * lo toglie chi usa il disegno, con «Correggi», o da solo quando si cambiano gli
 * angoli.
 */

const normale = (g: number) => ((((g + 180) % 360) + 360) % 360) - 180

/** La regola di allora, tale e quale: guardava solo quanti lati arrivano */
export function giuntiPrima(s: Struttura, voce: Voce | null, voci: Voce[]): ('cubo' | 'angolo' | null)[] {
  const dirs: number[][] = s.nodi.map(() => [])
  const montati = s.nodi.map(() => true)
  s.lati.forEach((l) => {
    if (l.curva !== 0 || !l.pezzi) montati[l.a] = montati[l.b] = false
    dirs[l.a].push(direzioneLato(s.nodi[l.a], s.nodi[l.b], l.curva, 0))
    dirs[l.b].push(direzioneLato(s.nodi[l.a], s.nodi[l.b], l.curva, 1) + 180)
  })
  const torri = new Set<number>()
  for (const x of s.sostegni) {
    const n = nodoSostegno(s, x)
    if (n !== null && voci.find((v) => v.id === x.voce)?.simbolo === 'torre') torri.add(n)
  }
  const preferito = !voce || (torri.size > 0 && voce.cubo) ? 'cubo' : voce.giunto === 'angolo' ? (voce.angolo || !voce.cubo ? 'angolo' : 'cubo') : voce.cubo || !voce.angolo ? 'cubo' : 'angolo'
  return dirs.map((d, i) => {
    if (d.length >= 3 || torri.has(i)) return d.length ? 'cubo' : null
    if (d.length < 2) return null
    return Math.abs(Math.abs(normale(d[0] - d[1])) - 180) < 5 ? (montati[i] ? 'cubo' : null) : preferito
  })
}

function segnaVecchi(s: Struttura, voci: Voce[]): Struttura {
  const voce = voci.find((v) => v.id === s.voce) ?? null
  if (!voce) return s
  const prima = giuntiPrima(s, voce, voci)
  const ora = giunti(s, voce, voci)
  if (!prima.some((g, i) => g && ora[i]?.tipo === 'manca')) return s
  const nodi = s.nodi.map((p, i): Nodo => {
    const g = prima[i]
    if (!g || ora[i]?.tipo !== 'manca') return p
    return { ...p, giunto: { vecchio: g, gradi: gradiAttorno(ora[i].lati.map((l) => viaLato(s, l.lato, l.capo))) } }
  })
  return { ...s, nodi }
}

/** Legge un disegno salvato; se è di prima del catalogo segna i giunti contati male, senza cambiarli */
export function apriDocumento(v: unknown): Documento {
  const doc = leggiDocumento(v)
  if (versioneSalvata(v) >= 7) return doc
  return { ...doc, elementi: doc.elementi.map((e) => (e.tipo === 'struttura' ? segnaVecchi(e, doc.voci) : e)) }
}

/** Toglie i pezzi «di prima»: ogni nodo prende il suo pezzo giusto, o resta «manca» */
export const senzaVecchi = (s: Struttura): Struttura => ({
  ...s,
  nodi: s.nodi.map((p) => {
    if (!p.giunto || !('vecchio' in p.giunto)) return p
    const { giunto: _, ...resto } = p
    return resto
  }),
})
