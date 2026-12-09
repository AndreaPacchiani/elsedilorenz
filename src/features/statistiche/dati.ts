import { useQuery } from '@tanstack/react-query'
import { giorniNoleggio } from '../../lib/date'
import { tutte } from '../../lib/paginazione'
import { supabase } from '../../lib/supabase'
import type { Preventivo, PreventivoRiga, StatoLavoroDb } from '../../types/database'
import { chiavi } from '../lavori/chiavi'
import { calcolaTotali, normalizzaPreventivo, type Totali } from '../preventivi/calcolo'

/**
 * Dati per statistiche e trend: tutti i lavori con il loro materiale,
 * tutti i preventivi con i totali e i sub-noleggi con il loro costo.
 * I conti si fanno sul telefono.
 *
 * Margine (step 7, scelta dell'utente): fatturato − costo dei sub-noleggi.
 * Un sub-noleggio collegato a un lavoro va nel mese di uscita del lavoro;
 * uno senza lavoro nel mese del ritiro. Gli annullati non contano.
 */

export type LavoroStat = {
  id: string
  numero: number
  nome: string
  stato: StatoLavoroDb
  data_uscita: string
  data_rientro_prevista: string
  cliente_id: string | null
  giorni: number
  righe: { articolo_id: string; quantita: number }[]
}

export type PreventivoStat = Pick<
  Preventivo,
  'id' | 'lavoro_id' | 'cliente_id' | 'data' | 'stato' | 'giorni' | 'coefficiente' | 'sconto_percentuale' | 'prezzo_finale' | 'iva_percentuale'
> & {
  righe: Pick<PreventivoRiga, 'articolo_id' | 'quantita' | 'prezzo_giorno'>[]
  totali: Totali
}

export type SubStat = {
  id: string
  lavoro_id: string | null
  fornitore_id: string
  data_ritiro: string
  costo_eur: number | null
}

export type DatiStatistiche = {
  lavori: LavoroStat[]
  preventivi: PreventivoStat[]
  /** sub-noleggi non annullati */
  subnoleggi: SubStat[]
  /** costo dei sub-noleggi di ogni lavoro */
  costoSubPerLavoro: Map<string, number>
  /** preventivo accettato più recente di ogni lavoro */
  accettatoPerLavoro: Map<string, PreventivoStat>
}


export function useDatiStatistiche() {
  return useQuery({
    queryKey: chiavi.statistiche,
    staleTime: 2 * 60_000,
    queryFn: async (): Promise<DatiStatistiche> => {
      const [lavori, preventivi, subnoleggi] = await Promise.all([
        tutte<Omit<LavoroStat, 'giorni'>>((da, a) =>
          supabase
            .from('lavori')
            .select(`id, numero, nome, stato, data_uscita, data_rientro_prevista, cliente_id,
                     righe:lavoro_righe!lavoro_righe_lavoro_id_fkey (articolo_id, quantita)`)
            .order('data_uscita')
            .order('id')
            .range(da, a),
        ),
        tutte<Omit<PreventivoStat, 'totali'>>((da, a) =>
          supabase
            .from('preventivi')
            .select(`id, lavoro_id, cliente_id, data, stato, giorni, coefficiente, sconto_percentuale, prezzo_finale, iva_percentuale,
                     righe:preventivo_righe!preventivo_righe_preventivo_id_fkey (articolo_id, quantita, prezzo_giorno, ordine)`)
            .order('data')
            .order('numero')
            .order('id')
            .range(da, a),
        ),
        tutte<SubStat>((da, a) =>
          supabase
            .from('subnoleggi')
            .select('id, lavoro_id, fornitore_id, data_ritiro, costo_eur')
            .neq('stato', 'annullato')
            .order('data_ritiro')
            .order('id')
            .range(da, a),
        ),
      ])
      const sub = subnoleggi.map((x) => ({ ...x, costo_eur: x.costo_eur === null ? null : Number(x.costo_eur) }))
      const costoSubPerLavoro = new Map<string, number>()
      for (const x of sub) if (x.lavoro_id) costoSubPerLavoro.set(x.lavoro_id, (costoSubPerLavoro.get(x.lavoro_id) ?? 0) + (x.costo_eur ?? 0))

      const prev = preventivi.map((p) => {
        const n = normalizzaPreventivo(p as unknown as Preventivo) as unknown as PreventivoStat
        return { ...n, totali: calcolaTotali(n) }
      })
      const accettatoPerLavoro = new Map<string, PreventivoStat>()
      for (const p of prev) if (p.stato === 'accettato') accettatoPerLavoro.set(p.lavoro_id, p) // in ordine: vince l'ultimo

      return {
        lavori: lavori.map((l) => ({ ...l, giorni: giorniNoleggio(l.data_uscita, l.data_rientro_prevista) })),
        preventivi: prev,
        subnoleggi: sub,
        costoSubPerLavoro,
        accettatoPerLavoro,
      }
    },
  })
}

/** Lavori "veri": confermati o già fatti (non opzioni, non annullati) */
export function lavoroSvolto(stato: StatoLavoroDb): boolean {
  return stato === 'confermato' || stato === 'fuori' || stato === 'rientrato' || stato === 'chiuso'
}

/** Riepilogo di un cliente: lavori, fatturato accettato, sconto medio ottenuto */
export function riepilogoCliente(dati: DatiStatistiche, clienteId: string) {
  const lavori = dati.lavori.filter((l) => l.cliente_id === clienteId)
  const svolti = lavori.filter((l) => lavoroSvolto(l.stato))
  const prev = dati.preventivi.filter((p) => p.cliente_id === clienteId)
  const accettati = prev.filter((p) => p.stato === 'accettato')
  const rifiutati = prev.filter((p) => p.stato === 'rifiutato')
  const fatturato = svolti.reduce((s, l) => s + (dati.accettatoPerLavoro.get(l.id)?.totali.imponibile ?? 0), 0)
  const costoSub = svolti.reduce((s, l) => s + (dati.costoSubPerLavoro.get(l.id) ?? 0), 0)
  return {
    lavori: lavori.length,
    svolti: svolti.length,
    fatturato,
    costoSub,
    margine: fatturato - costoSub,
    accettati: accettati.length,
    rifiutati: rifiutati.length,
    scontoMedio: scontoMedio(accettati),
  }
}

/** Sconto medio effettivo (pesato sul listino) dei preventivi indicati; null se non ce ne sono */
export function scontoMedio(preventivi: PreventivoStat[]): number | null {
  const listino = preventivi.reduce((s, p) => s + p.totali.listino, 0)
  if (listino <= 0) return null
  const imponibile = preventivi.reduce((s, p) => s + p.totali.imponibile, 0)
  return ((listino - imponibile) / listino) * 100
}
