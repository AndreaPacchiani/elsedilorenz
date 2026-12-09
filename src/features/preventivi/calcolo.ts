import { centesimi } from '../../lib/numeri'
import type { Impostazioni, Preventivo, PreventivoRiga } from '../../types/database'

/**
 * Conti del preventivo. Stesse regole ovunque: editor, PDF, statistiche.
 *
 *   importo riga = quantità × prezzo al giorno × coefficiente
 *   listino      = somma degli importi
 *   scontato     = listino − sconto %
 *   imponibile   = il TUO prezzo finale, se l'hai scritto, altrimenti lo scontato
 *   totale       = imponibile + IVA
 */

/** Coefficienti predefiniti (se le impostazioni non sono ancora lette) */
export const COEFFICIENTI_BASE = { coefficienti: [1, 1.5, 2, 2.5, 2.75, 3, 3.25], coeff_giorno_extra: 0.25 }

type RegoleCoeff = Pick<Impostazioni, 'coefficienti' | 'coeff_giorno_extra'>

/** Coefficiente per N giorni: dalla tabella fino a 7, poi + extra per ogni giorno in più */
export function coefficientePer(giorni: number, regole: RegoleCoeff = COEFFICIENTI_BASE): number {
  const c = regole.coefficienti.map(Number)
  const g = Math.max(1, Math.round(giorni))
  if (g <= c.length) return c[g - 1]
  return centesimi(c[c.length - 1] + Number(regole.coeff_giorno_extra) * (g - c.length))
}

export function importoRiga(r: Pick<PreventivoRiga, 'quantita' | 'prezzo_giorno'>, coefficiente: number): number {
  return centesimi(r.quantita * Number(r.prezzo_giorno) * coefficiente)
}

export type Totali = {
  listino: number
  scontato: number
  imponibile: number
  /** listino − imponibile (sconto % oppure differenza con il tuo prezzo) */
  sconto: number
  /** sconto effettivo in % sul listino */
  scontoEffettivo: number
  iva: number
  totale: number
  prezzoManuale: boolean
}

type DatiConto = Pick<Preventivo, 'coefficiente' | 'sconto_percentuale' | 'prezzo_finale' | 'iva_percentuale'> & {
  righe: Pick<PreventivoRiga, 'quantita' | 'prezzo_giorno'>[]
}

export function calcolaTotali(p: DatiConto): Totali {
  const coeff = Number(p.coefficiente)
  const listino = centesimi(p.righe.reduce((s, r) => s + importoRiga(r, coeff), 0))
  const scontato = centesimi(listino * (1 - Number(p.sconto_percentuale) / 100))
  const prezzoManuale = p.prezzo_finale !== null && p.prezzo_finale !== undefined
  const imponibile = prezzoManuale ? centesimi(Number(p.prezzo_finale)) : scontato
  const iva = centesimi(imponibile * (Number(p.iva_percentuale) / 100))
  const sconto = centesimi(listino - imponibile)
  return {
    listino,
    scontato,
    imponibile,
    sconto,
    scontoEffettivo: listino > 0 ? (sconto / listino) * 100 : 0,
    iva,
    totale: centesimi(imponibile + iva),
    prezzoManuale,
  }
}

/** "12/2026" */
export function numeroPreventivo(p: Pick<Preventivo, 'numero' | 'anno'>): string {
  return `${p.numero}/${p.anno}`
}

/** I numeri del database (numeric) possono arrivare come testo: sempre numeri, righe in ordine */
export function normalizzaPreventivo<T extends Preventivo>(p: T): T {
  return {
    ...p,
    coefficiente: Number(p.coefficiente),
    sconto_percentuale: Number(p.sconto_percentuale),
    prezzo_finale: p.prezzo_finale === null ? null : Number(p.prezzo_finale),
    iva_percentuale: Number(p.iva_percentuale),
    righe: [...(p.righe ?? [])]
      .map((r) => ({ ...r, prezzo_giorno: Number(r.prezzo_giorno) }))
      .sort((a, b) => a.ordine - b.ordine),
  }
}
