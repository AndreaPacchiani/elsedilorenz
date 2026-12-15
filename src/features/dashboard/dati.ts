import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { aInputData, inizioGiorno } from '../../lib/date'
import { supabase } from '../../lib/supabase'
import type { Lavoro, Preventivo } from '../../types/database'
import { CAMPI_PREVENTIVO, useElencoLavori } from '../lavori/dati'
import { useManutenzioniAperte } from '../manutenzione/dati'
import { calcolaTotali, normalizzaPreventivo } from '../preventivi/calcolo'
import { inRitardo as subInRitardo, useSubnoleggi } from '../subnoleggi/dati'
import { useMancanti, type Mancante } from '../uscite/dati'

/**
 * Dati della dashboard (step 8): tutto quello che va guardato oggi.
 * Lavori, mancanti, riparazioni e sub-noleggi arrivano dalle stesse query
 * delle altre pagine (già in memoria); conflitti e materiale fuori da due
 * funzioni del database (0008_dashboard.sql); i preventivi in attesa da
 * una query apposta.
 */

/** Un'opzione va decisa quando l'evento è entro tanti giorni */
export const GIORNI_OPZIONE = 7
/** Un preventivo inviato da più di tanti giorni aspetta una risposta */
export const GIORNI_PREVENTIVO = 7
/** Giorni del grafico "Prossimi giorni" */
export const GIORNI_GRAFICO = 14

const GIORNO = 86_400_000

export const chiaviDashboard = {
  tutto: ['lavori', 'dashboard'] as const,
  conflitti: ['lavori', 'dashboard', 'conflitti'] as const,
  fuori: ['lavori', 'dashboard', 'fuori'] as const,
  preventivi: ['lavori', 'dashboard', 'preventivi'] as const,
}

export type RigaConflitto = {
  lavoro_id: string
  numero: number
  nome: string
  data_uscita: string
  data_rientro_prevista: string
  articolo_id: string
  articolo: string
  servono: number
  liberi: number
}

/** Articoli che non bastano nei lavori confermati (non ancora usciti) */
function useConflittiConfermati() {
  return useQuery({
    queryKey: chiaviDashboard.conflitti,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('conflitti_confermati')
      if (error) throw error
      return data as RigaConflitto[]
    },
  })
}

/** Pezzi ancora fuori per ogni lavoro fuori */
export function useMaterialeFuori() {
  return useQuery({
    queryKey: chiaviDashboard.fuori,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('materiale_fuori')
      if (error) throw error
      return data as { lavoro_id: string; pezzi: number }[]
    },
  })
}

export type PreventivoInAttesa = Pick<Preventivo, 'id' | 'anno' | 'numero' | 'data'> & {
  lavoro: Pick<Lavoro, 'id' | 'numero' | 'nome' | 'stato'>
  cliente: { id: string; ragione_sociale: string } | null
  imponibile: number
}

/** Preventivi "inviati" con la data di più di GIORNI_PREVENTIVO giorni fa */
function usePreventiviInAttesa() {
  return useQuery({
    queryKey: chiaviDashboard.preventivi,
    queryFn: async () => {
      const limite = aInputData(new Date(Date.now() - GIORNI_PREVENTIVO * GIORNO))
      const { data, error } = await supabase
        .from('preventivi')
        .select(
          `${CAMPI_PREVENTIVO},
           lavoro:lavori!preventivi_lavoro_id_fkey (id, numero, nome, stato),
           cliente:anagrafiche!preventivi_cliente_id_fkey (id, ragione_sociale)`,
        )
        .eq('stato', 'inviato')
        .lt('data', limite)
        .order('data')
        .limit(500)
      if (error) throw error
      type R = Preventivo & Pick<PreventivoInAttesa, 'lavoro' | 'cliente'>
      return (data as unknown as R[])
        .filter((p) => p.lavoro.stato !== 'annullato')
        .map((p): PreventivoInAttesa => {
          const n = normalizzaPreventivo(p)
          return { id: p.id, anno: p.anno, numero: p.numero, data: p.data, lavoro: p.lavoro, cliente: p.cliente, imponibile: calcolaTotali(n).imponibile }
        })
    },
  })
}

// ---------------------------------------------------------------------
// Riepilogo
// ---------------------------------------------------------------------

export type Evento = {
  tipo: 'uscita' | 'rientro'
  lavoro: Lavoro
  quando: string
  /** già fatto (uscito, rientrato) */
  fatto: boolean
  /** uscita che doveva già esserci e il materiale non è partito */
  inRitardo: boolean
}

export type ConflittiLavoro = { lavoro_id: string; numero: number; nome: string; data_uscita: string; righe: RigaConflitto[] }

export type GiornoGrafico = { chiave: string; giorno: Date; confermati: number; opzioni: number }

/** Lavoro fuori che doveva già rientrare */
export function rientroInRitardo(l: Lavoro, ora: number): boolean {
  return l.stato === 'fuori' && new Date(l.data_rientro_prevista).getTime() < ora
}

/** Data dell'evento (o dell'uscita, se non c'è) */
export function dataEvento(l: Lavoro): number {
  return l.data_evento ? new Date(l.data_evento + 'T00:00').getTime() : new Date(l.data_uscita).getTime()
}

export function calcolaAgenda(lavori: Lavoro[], da: number, a: number, ora: number, conRitardi: boolean): Evento[] {
  const eventi: Evento[] = []
  for (const l of lavori) {
    const uscita = new Date(l.data_uscita).getTime()
    const rientro = new Date(l.data_rientro_prevista).getTime()
    if (l.stato === 'annullato') continue
    // uscite: in programma nel giorno, oppure in ritardo (confermato, data passata, non ancora partito)
    const usciteDelGiorno = uscita >= da && uscita < a
    const uscitaInRitardo = conRitardi && l.stato === 'confermato' && uscita < da && rientro > ora
    if (usciteDelGiorno || uscitaInRitardo) {
      eventi.push({
        tipo: 'uscita',
        lavoro: l,
        quando: l.data_uscita,
        fatto: l.stato === 'fuori' || l.stato === 'rientrato' || l.stato === 'chiuso',
        inRitardo: uscitaInRitardo || (l.stato === 'confermato' && uscita < ora),
      })
    }
    // rientri: quelli in ritardo vanno in cima a "oggi", qualunque sia il giorno previsto
    if (l.stato === 'fuori' && rientro < ora) {
      if (conRitardi) eventi.push({ tipo: 'rientro', lavoro: l, quando: l.data_rientro_prevista, fatto: false, inRitardo: true })
    } else if (rientro >= da && rientro < a && (l.stato === 'fuori' || l.stato === 'rientrato' || l.stato === 'chiuso')) {
      eventi.push({ tipo: 'rientro', lavoro: l, quando: l.data_rientro_prevista, fatto: l.stato !== 'fuori', inRitardo: false })
    }
  }
  return eventi.sort((x, y) => Number(y.inRitardo) - Number(x.inRitardo) || x.quando.localeCompare(y.quando))
}

/** Tutto quello che serve alla dashboard e alle sue liste */
export function useSituazione() {
  const [ora] = useState(() => Date.now())
  const lavori = useElencoLavori()
  const mancanti = useMancanti()
  const riparazioni = useManutenzioniAperte()
  const subnoleggi = useSubnoleggi()
  const conflitti = useConflittiConfermati()
  const fuori = useMaterialeFuori()
  const preventivi = usePreventiviInAttesa()

  const elenco = lavori.data ?? []
  const adesso = new Date(ora)
  const oggi = inizioGiorno(adesso).getTime()
  const domani = new Date(adesso.getFullYear(), adesso.getMonth(), adesso.getDate() + 1).getTime()
  const dopodomani = new Date(adesso.getFullYear(), adesso.getMonth(), adesso.getDate() + 2).getTime()

  // Rientri in ritardo: dal più vecchio
  const ritardi = elenco
    .filter((l) => rientroInRitardo(l, ora))
    .sort((a, b) => a.data_rientro_prevista.localeCompare(b.data_rientro_prevista))

  // Materiale fuori adesso: lavori fuori con i loro pezzi
  const pezziPerLavoro = new Map((fuori.data ?? []).map((r) => [r.lavoro_id, r.pezzi]))
  const lavoriFuori = elenco
    .filter((l) => l.stato === 'fuori')
    .map((l) => ({ lavoro: l, pezzi: pezziPerLavoro.get(l.id) ?? 0 }))
    .sort((a, b) => a.lavoro.data_rientro_prevista.localeCompare(b.lavoro.data_rientro_prevista))
  const pezziFuori = lavoriFuori.reduce((n, f) => n + f.pezzi, 0)

  // Mancanti
  const elencoMancanti: Mancante[] = mancanti.data ?? []
  const pezziMancanti = elencoMancanti.reduce((n, m) => n + m.quantita, 0)
  const lavoriMancanti = new Set(elencoMancanti.map((m) => m.lavoro.id)).size

  // Conflitti sui confermati, raggruppati per lavoro
  const perLavoro = new Map<string, ConflittiLavoro>()
  for (const r of conflitti.data ?? []) {
    const g = perLavoro.get(r.lavoro_id) ?? { lavoro_id: r.lavoro_id, numero: r.numero, nome: r.nome, data_uscita: r.data_uscita, righe: [] }
    g.righe.push(r)
    perLavoro.set(r.lavoro_id, g)
  }
  const conflittiLavori = [...perLavoro.values()]

  // Opzioni con l'evento entro GIORNI_OPZIONE giorni (anche quelle già passate e mai decise)
  const opzioni = elenco
    .filter((l) => l.stato === 'opzione' && dataEvento(l) < oggi + (GIORNI_OPZIONE + 1) * GIORNO && new Date(l.data_rientro_prevista).getTime() > ora)
    .sort((a, b) => dataEvento(a) - dataEvento(b))

  // Riparazioni e sub-noleggi
  const aperte = riparazioni.data ?? []
  const inRiparazione = aperte.filter((m) => m.stato === 'in_riparazione').length
  const subInCorso = (subnoleggi.data ?? []).filter((s) => s.stato === 'prenotato' || s.stato === 'ritirato')
  const subRitardo = subInCorso.filter((s) => subInRitardo(s, ora)).length

  // Grafico: lavori in corso giorno per giorno (confermati e fuori / opzioni)
  const giorni: GiornoGrafico[] = Array.from({ length: GIORNI_GRAFICO }, (_, i) => {
    const base = new Date(oggi)
    // per data di calendario: i giorni del cambio d'ora non durano 24 ore
    const giorno = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i)
    const da = giorno.getTime()
    const a = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i + 1).getTime()
    let confermati = 0
    let opz = 0
    for (const l of elenco) {
      if (l.stato !== 'opzione' && l.stato !== 'confermato' && l.stato !== 'fuori') continue
      const inizio = new Date(l.data_uscita).getTime()
      // un lavoro fuori in ritardo occupa il materiale finché non rientra
      const fine = Math.max(new Date(l.data_rientro_prevista).getTime(), l.stato === 'fuori' ? ora : 0)
      if (inizio < a && fine > da) {
        if (l.stato === 'opzione') opz++
        else confermati++
      }
    }
    return { chiave: aInputData(giorno), giorno, confermati, opzioni: opz }
  })

  const secondarie = [mancanti, riparazioni, subnoleggi, conflitti, fuori, preventivi]
  return {
    ora,
    caricamento: lavori.isPending,
    /** qualche dato non è arrivato (rete o errore): i suoi riquadri restano senza numero */
    incompleto: secondarie.some((q) => q.isError && !q.data && (q.error as { code?: string } | null)?.code !== 'PGRST202'),
    riprovaTutto: () => {
      for (const q of [lavori, ...secondarie]) if (q.isError) void q.refetch()
    },
    mancantiPronto: mancanti.isSuccess,
    riparazioniPronto: riparazioni.isSuccess,
    subPronto: subnoleggi.isSuccess,
    errore: lavori.isError && !lavori.data ? lavori.error : null,
    riprova: () => void lavori.refetch(),
    /** le funzioni di 0008 non ci sono: la migrazione non è stata eseguita */
    senzaMigrazione: [conflitti.error, fuori.error].some((e) => (e as { code?: string } | null)?.code === 'PGRST202'),
    oggi: calcolaAgenda(elenco, oggi, domani, ora, true),
    domani: calcolaAgenda(elenco, domani, dopodomani, ora, false),
    ritardi,
    lavoriFuori,
    pezziFuori,
    fuoriPronto: fuori.isSuccess,
    mancanti: elencoMancanti,
    pezziMancanti,
    lavoriMancanti,
    conflitti: conflittiLavori,
    conflittiPronto: conflitti.isSuccess,
    opzioni,
    preventivi: preventivi.data ?? [],
    preventiviPronto: preventivi.isSuccess,
    riparazioni: aperte,
    inRiparazione,
    subInCorso: subInCorso.length,
    subRitardo,
    giorni,
  }
}

export type Situazione = ReturnType<typeof useSituazione>

/** "oggi", "ieri", "2 giorni fa", "tra 3 giorni" */
export function distanzaGiorni(data: string | number, ora: number): string {
  const g = Math.round((inizioGiorno(new Date(data)).getTime() - inizioGiorno(new Date(ora)).getTime()) / GIORNO)
  if (g === 0) return 'oggi'
  if (g === -1) return 'ieri'
  if (g === 1) return 'domani'
  return g < 0 ? `${-g} giorni fa` : `tra ${g} giorni`
}

