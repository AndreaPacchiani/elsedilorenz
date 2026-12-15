import { useQuery } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import type { StatoLavoroDb } from '../../types/database'
import { subnoleggiatiPerArticolo } from '../subnoleggi/dati'
import { chiavi } from './chiavi'
import type { LavoroCompleto, RigaConArticolo } from './dati'

/**
 * Disponibilità per date (funzioni disponibilita() e impegni_nel_periodo()
 * di 0004_disponibilita.sql). "Impegnato" non è salvato: si calcola.
 *
 *   liberi             = pezzi liberi nel momento peggiore del periodo,
 *                        contando i lavori confermati e fuori
 *   liberi_con_opzioni = come sopra, contando anche le opzioni
 *
 * Sub-noleggi (step 7): quelli collegati a un lavoro sono riservati a lui.
 * Il database li toglie già dal suo impegno; qui, per il controllo del
 * lavoro stesso, dalla quantità richiesta si tolgono i suoi sub-noleggiati.
 */

export type Disponibilita = {
  articolo_id: string
  posseduti: number
  liberi: number
  liberi_con_opzioni: number
  subnoleggiati: number
}

export type Impegno = {
  articolo_id: string
  quantita: number
  lavoro_id: string
  numero: number
  nome: string
  stato: StatoLavoroDb
  data_uscita: string
  data_rientro_prevista: string
}

export type Periodo = { da: string; a: string; escludi?: string | null }

/** rosso = non bastano nemmeno senza le opzioni; arancione = bastano solo se salta un'opzione */
export type Livello = 'ok' | 'arancione' | 'rosso'

export function livello(quantita: number, d: Disponibilita | undefined): Livello {
  if (!d || quantita <= 0) return 'ok'
  if (quantita > d.liberi) return 'rosso'
  if (quantita > d.liberi_con_opzioni) return 'arancione'
  return 'ok'
}

export function useDisponibilita(periodo: Periodo | null) {
  return useQuery({
    queryKey: [...chiavi.lavori, 'disponibilita', periodo?.da, periodo?.a, periodo?.escludi ?? null],
    enabled: !!periodo,
    staleTime: 15_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('disponibilita', {
        p_da: periodo!.da,
        p_a: periodo!.a,
        p_escludi_lavoro: periodo!.escludi ?? null,
      })
      if (error) throw error
      return data as Disponibilita[]
    },
    select: (righe) => new Map(righe.map((r) => [r.articolo_id, r])),
  })
}

export function useImpegni(periodo: Periodo | null) {
  return useQuery({
    queryKey: [...chiavi.lavori, 'impegni', periodo?.da, periodo?.a, periodo?.escludi ?? null],
    enabled: !!periodo,
    staleTime: 15_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('impegni_nel_periodo', {
        p_da: periodo!.da,
        p_a: periodo!.a,
        p_escludi_lavoro: periodo!.escludi ?? null,
      })
      if (error) throw error
      return data as Impegno[]
    },
  })
}

export type Conflitto = {
  riga: RigaConArticolo
  /** quanti ne servono dal nostro magazzino (richiesti − sub-noleggiati) */
  servono: number
  /** quanti arrivano da sub-noleggi collegati al lavoro */
  subnoleggiati: number
  livello: Exclude<Livello, 'ok'>
  disponibilita: Disponibilita
  /** quanti ne mancano (contando o no le opzioni, secondo il livello) */
  mancano: number
  /** gli altri lavori che usano lo stesso materiale nelle date */
  altri: Impegno[]
}

/** Il materiale si controlla finché il lavoro non è uscito, chiuso o annullato */
function daControllare(l: LavoroCompleto): boolean {
  return (l.stato === 'opzione' || l.stato === 'confermato') && !l.parziale && l.righe.length > 0
}

/** Righe del lavoro che non bastano nelle sue date */
export function useConflittiLavoro(l: LavoroCompleto | null | undefined) {
  const periodo = l && daControllare(l) ? { da: l.data_uscita, a: l.data_rientro_prevista, escludi: l.id } : null
  const disponibilita = useDisponibilita(periodo)
  const impegni = useImpegni(periodo)

  const conflitti: Conflitto[] = []
  if (periodo && disponibilita.data) {
    const sub = subnoleggiatiPerArticolo(l!.subnoleggi)
    for (const riga of l!.righe) {
      const d = disponibilita.data.get(riga.articolo_id)
      const subnoleggiati = sub.get(riga.articolo_id) ?? 0
      const servono = Math.max(0, riga.quantita - subnoleggiati)
      const liv = livello(servono, d)
      if (liv === 'ok' || !d) continue
      conflitti.push({
        riga,
        servono,
        subnoleggiati,
        livello: liv,
        disponibilita: d,
        // i liberi possono essere sotto zero (altri lavori prendono più di quanto c'è): non ne mancano più di quanti ne servono
        mancano: servono - Math.max(0, liv === 'rosso' ? d.liberi : d.liberi_con_opzioni),
        altri: (impegni.data ?? []).filter(
          (i) => i.articolo_id === riga.articolo_id && (liv === 'rosso' ? i.stato !== 'opzione' : i.stato === 'opzione'),
        ),
      })
    }
  }
  return {
    conflitti,
    rossi: conflitti.filter((c) => c.livello === 'rosso'),
    disponibilita: disponibilita.data,
    attivo: !!periodo,
    pronto: !periodo || disponibilita.isSuccess,
  }
}

/** "#123 Matrimonio Rossi, #130 Sagra (opzione)" */
export function elencoLavori(impegni: Impegno[]): string {
  const visti = new Map<string, Impegno>()
  for (const i of impegni) visti.set(i.lavoro_id, i)
  return [...visti.values()].map((i) => `#${i.numero} ${i.nome}${i.stato === 'opzione' ? ' (opzione)' : i.stato === 'fuori' ? ' (fuori)' : ''}`).join(', ')
}

/** Testo per le conferme: "2× Testa mobile spot (ne restano 4)…" */
export function descriviConflitti(conflitti: Conflitto[]): string {
  return conflitti
    .map((c) => `• ${c.riga.articolo.nome}: ne servono ${c.servono}${c.subnoleggiati ? ` (più ${c.subnoleggiati} sub-noleggiati)` : ''}, liberi ${Math.max(0, c.disponibilita.liberi)}${c.altri.length ? ` (serve anche a ${elencoLavori(c.altri)})` : ''}`)
    .join('\n')
}
