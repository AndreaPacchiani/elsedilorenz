import { useMemo } from 'react'
import { conteggio, useElencoInventario } from '../inventario/dati'
import type { LavoroCompleto } from '../lavori/dati'
import { useDisponibilita } from '../lavori/disponibilita'
import { scorteResidue, type FormaStruttura, type Scorte } from './allestimento'
import type { Documento } from './modello'

/** Scelte del foglio «Nuova struttura» (restano se si va a creare un tipo e si torna) */
export type StatoNuova = {
  forma: FormaStruttura
  /** metri d'americana per lato (15 × 8) */
  larghezza: number
  profondita: number
  quota: number
  americana: string | null
  /** '' = senza sostegni, id di un tipo, oppure «nuovo:motore» / «nuovo:torre» / «nuovo:elevatrice» */
  sostegno: string | null
  scelta: number
}

export const STATO_NUOVA: StatoNuova = { forma: 'ring', larghezza: 15, profondita: 8, quota: 5, americana: null, sostegno: null, scelta: 0 }

/**
 * Pezzi liberi per la pianta: quelli liberi nelle date del lavoro (escluso il
 * lavoro stesso), altrimenti quelli disponibili oggi in magazzino; meno quelli
 * già usati sulla pianta (tranne la struttura «escludi»). null = non si sa.
 */
export function useScorte(doc: Documento, lavoro: LavoroCompleto | null, escludi?: string): { scorte: Scorte; fonte: string } {
  const periodo = useMemo(() => (lavoro ? { da: lavoro.data_uscita, a: lavoro.data_rientro_prevista, escludi: lavoro.id } : null), [lavoro])
  const disponibilita = useDisponibilita(periodo)
  const inventario = useElencoInventario()
  const liberi = useMemo(() => {
    if (disponibilita.data) return new Map([...disponibilita.data].map(([id, d]) => [id, Math.max(0, d.liberi)]))
    if (inventario.data && (!periodo || disponibilita.isError)) return new Map(inventario.data.map((a) => [a.id, Math.max(0, conteggio(a).disponibili)]))
    return null
  }, [disponibilita.data, disponibilita.isError, inventario.data, periodo])
  const scorte = useMemo(() => scorteResidue(doc, liberi, escludi), [doc, liberi, escludi])
  const fonte = disponibilita.data ? 'liberi nelle date del lavoro' : liberi ? 'disponibili oggi in magazzino' : 'magazzino non ancora caricato: pezzi senza limiti'
  return { scorte, fonte }
}
