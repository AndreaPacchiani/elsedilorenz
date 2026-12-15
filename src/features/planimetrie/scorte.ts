import { useMemo } from 'react'
import { conteggio, useElencoInventario } from '../inventario/dati'
import type { LavoroCompleto } from '../lavori/dati'
import { useDisponibilita } from '../lavori/disponibilita'
import { subAttivo, subnoleggiatiPerArticolo } from '../subnoleggi/dati'
import { eForma, scorteResidue, type FormaStruttura, type Scorte } from './allestimento'
import type { Documento } from './modello'

/** Scelte del foglio «Nuova struttura» (restano se si va a creare un tipo e si torna) */
export type StatoNuova = {
  forma: FormaStruttura
  /** metri d'americana per lato (15 × 8) */
  larghezza: number
  profondita: number
  quota: number
  /** ring con traverso: quanti e se sono paralleli al lato corto (uniscono i lati lunghi) */
  traversi: number
  inCorto: boolean
  americana: string | null
  /** '' = senza sostegni, id di un tipo, oppure «nuovo:motore» / «nuovo:torre» / «nuovo:elevatrice» */
  sostegno: string | null
  scelta: number
}

export const STATO_NUOVA: StatoNuova = { forma: 'ring', larghezza: 15, profondita: 8, quota: 5, traversi: 1, inCorto: false, americana: null, sostegno: null, scelta: 0 }

const CHIAVE_NUOVA = 'planimetria-nuova-struttura'

/** Le ultime scelte di «Nuova struttura» (per la sessione: tornando da un sub-noleggio si ritrovano) */
export function leggiStatoNuova(): StatoNuova {
  try {
    const o = JSON.parse(sessionStorage.getItem(CHIAVE_NUOVA) ?? 'null') as Partial<StatoNuova> | null
    if (!o || typeof o !== 'object') return STATO_NUOVA
    const num = (x: unknown, min: number, max: number, d: number) => (typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max ? x : d)
    const testo = (x: unknown) => (typeof x === 'string' ? x : null)
    return {
      forma: typeof o.forma === 'string' && eForma(o.forma) ? o.forma : STATO_NUOVA.forma,
      larghezza: num(o.larghezza, 0.5, 200, STATO_NUOVA.larghezza),
      profondita: num(o.profondita, 0.5, 200, STATO_NUOVA.profondita),
      quota: num(o.quota, 0, 50, STATO_NUOVA.quota),
      traversi: Math.round(num(o.traversi, 1, 5, STATO_NUOVA.traversi)),
      inCorto: o.inCorto === true,
      americana: testo(o.americana),
      sostegno: testo(o.sostegno),
      scelta: 0,
    }
  } catch {
    return STATO_NUOVA
  }
}

export function salvaStatoNuova(s: StatoNuova) {
  try {
    sessionStorage.setItem(CHIAVE_NUOVA, JSON.stringify(s))
  } catch {
    /* senza memoria: si riparte dai valori normali */
  }
}

/**
 * Pezzi liberi per la pianta: quelli liberi nelle date del lavoro (escluso il
 * lavoro stesso), altrimenti quelli disponibili oggi in magazzino; più quelli
 * già sub-noleggiati per questo lavoro; meno quelli già usati sulla pianta
 * (tranne la struttura «escludi»). null = non si sa.
 */
export function useScorte(doc: Documento, lavoro: LavoroCompleto | null, escludi?: string): { scorte: Scorte; fonte: string } {
  const periodo = useMemo(() => (lavoro ? { da: lavoro.data_uscita, a: lavoro.data_rientro_prevista, escludi: lavoro.id } : null), [lavoro])
  const disponibilita = useDisponibilita(periodo)
  const inventario = useElencoInventario()
  const subnoleggi = lavoro?.subnoleggi
  const liberi = useMemo(() => {
    let m: Map<string, number> | null = null
    if (disponibilita.data) m = new Map([...disponibilita.data].map(([id, d]) => [id, Math.max(0, d.liberi)]))
    else if (inventario.data && (!periodo || disponibilita.isError)) m = new Map(inventario.data.map((a) => [a.id, Math.max(0, conteggio(a).disponibili)]))
    if (!m) return null
    // i sub-noleggi del lavoro sono suoi: si aggiungono ai liberi (il database li tiene fuori dai liberi)
    for (const [id, n] of subnoleggiatiPerArticolo(subnoleggi)) m.set(id, (m.get(id) ?? 0) + n)
    return m
  }, [disponibilita.data, disponibilita.isError, inventario.data, periodo, subnoleggi])
  const scorte = useMemo(() => scorteResidue(doc, liberi, escludi), [doc, liberi, escludi])
  const conSub = (lavoro?.subnoleggi ?? []).some((x) => subAttivo(x.stato) && x.righe.some((r) => r.articolo_id))
  const fonte = disponibilita.data ? 'liberi nelle date del lavoro' : liberi ? 'disponibili oggi in magazzino' : 'magazzino non ancora caricato: pezzi senza limiti'
  return { scorte, fonte: liberi && conSub ? `${fonte}, più i sub-noleggi del lavoro` : fonte }
}
