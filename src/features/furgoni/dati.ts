import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { tutte } from '../../lib/paginazione'
import { supabase } from '../../lib/supabase'
import type { Furgone, LavoroFurgone, Profilo } from '../../types/database'
import { siSovrappongono, type LavoroBreve } from '../dipendenti/dati'

/** Furgoni con le scadenze, e furgoni assegnati ai lavori (0009) */

export const chiaviFurgoni = {
  elenco: ['furgoni'] as const,
  // sotto "lavori": cambiano con le date dei lavori
  usi: ['lavori', 'furgoni'] as const,
}

const CAMPI_FURGONE = 'id, nome, targa, note, scadenza_assicurazione, scadenza_revisione, scadenza_bollo, archiviato_at, created_at'

export type UsoFurgone = LavoroFurgone & {
  lavoro: LavoroBreve
  furgone: Pick<Furgone, 'id' | 'nome' | 'targa'>
  autista: Pick<Profilo, 'id' | 'nome' | 'telefono'> | null
}

const CAMPI_USO = `
  id, lavoro_id, furgone_id, autista_id, note,
  lavoro:lavori!lavoro_furgoni_lavoro_id_fkey (id, numero, nome, luogo, stato, data_uscita, data_rientro_prevista, data_evento, data_evento_fine),
  furgone:furgoni!lavoro_furgoni_furgone_id_fkey (id, nome, targa),
  autista:profili!lavoro_furgoni_autista_id_fkey (id, nome, telefono)
`

/** Furgoni (anche archiviati: servono per i lavori passati) */
export function useFurgoni() {
  return useQuery({
    queryKey: chiaviFurgoni.elenco,
    queryFn: async () => {
      const { data, error } = await supabase.from('furgoni').select(CAMPI_FURGONE).order('nome').order('id')
      if (error) throw error
      return data as Furgone[]
    },
  })
}

/** Furgoni sui lavori: per un dipendente solo quelli dei suoi lavori */
export function useUsiFurgoni() {
  return useQuery({
    queryKey: chiaviFurgoni.usi,
    queryFn: () =>
      tutte<UsoFurgone>((da, a) => supabase.from('lavoro_furgoni').select(CAMPI_USO).order('created_at').order('id').range(da, a)),
  })
}

/** Altri lavori che usano il furgone nello stesso periodo */
export function furgoneOccupato(
  usi: UsoFurgone[],
  furgoneId: string,
  lavoro: { id: string; data_uscita: string; data_rientro_prevista: string },
): LavoroBreve[] {
  return usi
    .filter(
      (u) =>
        u.furgone_id === furgoneId &&
        u.lavoro_id !== lavoro.id &&
        u.lavoro.stato !== 'annullato' &&
        u.lavoro.stato !== 'chiuso' &&
        siSovrappongono(u.lavoro, lavoro),
    )
    .map((u) => u.lavoro)
}

// ---------------------------------------------------------------------
// Scadenze
// ---------------------------------------------------------------------

export const TIPI_SCADENZA = {
  scadenza_assicurazione: 'Assicurazione',
  scadenza_revisione: 'Revisione',
  scadenza_bollo: 'Bollo',
} as const
export type TipoScadenza = keyof typeof TIPI_SCADENZA

/** Entro quanti giorni una scadenza diventa "vicina" */
export const GIORNI_AVVISO_SCADENZA = 30

export type Scadenza = {
  furgone: Furgone
  tipo: TipoScadenza
  data: string
  /** giorni da oggi (negativi = già scaduta) */
  giorni: number
  livello: 'scaduta' | 'vicina' | 'ok'
}

function giorniDaOggi(data: string, oggi = new Date()): number {
  const [a, m, g] = data.split('-').map(Number)
  const inizio = new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate())
  return Math.round((new Date(a, m - 1, g).getTime() - inizio.getTime()) / 86_400_000)
}

export function scadenzeFurgone(f: Furgone, oggi = new Date()): Scadenza[] {
  return (Object.keys(TIPI_SCADENZA) as TipoScadenza[]).flatMap((tipo) => {
    const data = f[tipo]
    if (!data) return []
    const giorni = giorniDaOggi(data, oggi)
    const livello = giorni < 0 ? 'scaduta' : giorni <= GIORNI_AVVISO_SCADENZA ? 'vicina' : 'ok'
    return [{ furgone: f, tipo, data, giorni, livello } satisfies Scadenza]
  })
}

/** Scadenze da tenere d'occhio (scadute o entro 30 giorni), la più urgente prima */
export function scadenzeDaGuardare(furgoni: Furgone[], oggi = new Date()): Scadenza[] {
  return furgoni
    .filter((f) => !f.archiviato_at)
    .flatMap((f) => scadenzeFurgone(f, oggi))
    .filter((s) => s.livello !== 'ok')
    .sort((a, b) => a.giorni - b.giorni)
}

export function testoScadenza(s: Pick<Scadenza, 'giorni' | 'tipo'>): string {
  const scaduta = s.tipo === 'scadenza_bollo' ? 'scaduto' : 'scaduta'
  if (s.giorni < -1) return `${scaduta} da ${-s.giorni} giorni`
  if (s.giorni === -1) return `${scaduta} ieri`
  if (s.giorni === 0) return 'scade oggi'
  if (s.giorni === 1) return 'scade domani'
  return `scade tra ${s.giorni} giorni`
}

// ---------------------------------------------------------------------
// Modifiche (solo responsabili)
// ---------------------------------------------------------------------

function useAggiorna() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: chiaviFurgoni.elenco }),
      queryClient.invalidateQueries({ queryKey: chiaviFurgoni.usi }),
    ])
}

export type DatiFurgone = Pick<Furgone, 'nome' | 'targa' | 'note' | 'scadenza_assicurazione' | 'scadenza_revisione' | 'scadenza_bollo'>

export function useSalvaFurgone() {
  const aggiorna = useAggiorna()
  return useMutation({
    mutationFn: async ({ id, dati }: { id?: string; dati: DatiFurgone }) => {
      const r = id
        ? await supabase.from('furgoni').update(dati).eq('id', id).select('id').single()
        : await supabase.from('furgoni').insert(dati).select('id').single()
      if (r.error) {
        if (r.error.code === '23505') throw new Error('C\'è già un furgone con questa targa')
        throw r.error
      }
      return r.data.id as string
    },
    onSuccess: aggiorna,
  })
}

export function useArchiviaFurgone(id: string) {
  const aggiorna = useAggiorna()
  return useMutation({
    mutationFn: async (archivia: boolean) => {
      const { error } = await supabase
        .from('furgoni')
        .update({ archiviato_at: archivia ? new Date().toISOString() : null })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: aggiorna,
  })
}

export function useSalvaUsoFurgone() {
  const aggiorna = useAggiorna()
  return useMutation({
    mutationFn: async (v: { id?: string; lavoro_id: string; furgone_id: string; autista_id: string | null; note: string | null }) => {
      const { error } = v.id
        ? await supabase.from('lavoro_furgoni').update({ autista_id: v.autista_id, note: v.note }).eq('id', v.id)
        : await supabase.from('lavoro_furgoni').insert({ lavoro_id: v.lavoro_id, furgone_id: v.furgone_id, autista_id: v.autista_id, note: v.note })
      if (error) {
        if (error.code === '23505') throw new Error('Questo furgone è già sul lavoro')
        throw error
      }
    },
    onSuccess: aggiorna,
  })
}

export function useRimuoviUsoFurgone() {
  const aggiorna = useAggiorna()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('lavoro_furgoni').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: aggiorna,
  })
}
