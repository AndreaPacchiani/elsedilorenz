import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase, tabellaDbMancante } from '../../lib/supabase'
import { apriDocumento } from './americane/converti'
import { versioneSalvata, type Documento, type Origine } from './modello'

/**
 * Planimetrie dei lavori (0012_planimetrie.sql).
 * Il disegno è un JSON in metri; l'immagine di riferimento (foto, mappa,
 * planimetria) sta nel bucket privato "foto" sotto planimetrie/<lavoro>/.
 *
 * Salvataggio "con revisione": si scrive solo se nel database c'è ancora
 * la revisione letta. Se nel frattempo qualcuno ha salvato da un altro
 * telefono, non si sovrascrive in silenzio: l'editor chiede cosa fare.
 */

const BUCKET = 'foto'
const CAMPI = 'id, lavoro_id, nome, origine, sfondo_path, documento, revisione, created_at, updated_at'

export type Planimetria = {
  id: string
  lavoro_id: string
  nome: string
  origine: Origine
  sfondo_path: string | null
  documento: Documento
  revisione: number
  created_at: string
  updated_at: string
  /** versione del disegno com'è nel database (più nuova dell'app = sola lettura) */
  versioneDocumento: number
}

export const chiaviPlanimetrie = {
  tutto: ['planimetrie'] as const,
  lavoro: (lavoroId: string) => ['planimetrie', 'lavoro', lavoroId] as const,
  dettaglio: (id: string) => ['planimetrie', 'dettaglio', id] as const,
}

function normalizza(r: Record<string, unknown>): Planimetria {
  return { ...(r as unknown as Planimetria), documento: apriDocumento(r.documento), versioneDocumento: versioneSalvata(r.documento) }
}

/** Errore del salvataggio: nel database c'è una revisione più nuova (o la planimetria è stata eliminata) */
export class ConflittoRevisione extends Error {
  constructor() {
    super('La planimetria è stata modificata da un altro dispositivo')
    this.name = 'ConflittoRevisione'
  }
}

/** Planimetrie di un lavoro. null = la tabella non c'è ancora (migrazione 0012 da eseguire) */
export function usePlanimetrieLavoro(lavoroId: string) {
  return useQuery({
    queryKey: chiaviPlanimetrie.lavoro(lavoroId),
    queryFn: async (): Promise<Planimetria[] | null> => {
      const { data, error } = await supabase.from('planimetrie').select(CAMPI).eq('lavoro_id', lavoroId).order('created_at')
      if (error) {
        if (tabellaDbMancante(error)) return null
        throw error
      }
      return (data ?? []).map(normalizza)
    },
  })
}

export function usePlanimetria(id: string) {
  const queryClient = useQueryClient()
  return useQuery({
    queryKey: chiaviPlanimetrie.dettaglio(id),
    // dall'elenco del lavoro: si apre subito, anche offline
    placeholderData: () => {
      for (const [, elenco] of queryClient.getQueriesData<Planimetria[] | null>({ queryKey: ['planimetrie', 'lavoro'] })) {
        const p = elenco?.find((x) => x.id === id)
        if (p) return p
      }
      return undefined
    },
    queryFn: async (): Promise<Planimetria | null> => {
      const { data, error } = await supabase.from('planimetrie').select(CAMPI).eq('id', id).maybeSingle()
      if (error) throw error
      return data ? normalizza(data) : null
    },
  })
}

/** Rilegge dal database (per risolvere un conflitto) */
export async function leggiPlanimetria(id: string): Promise<Planimetria | null> {
  const { data, error } = await supabase.from('planimetrie').select(CAMPI).eq('id', id).maybeSingle()
  if (error) throw error
  return data ? normalizza(data) : null
}

type Nuova = {
  lavoroId: string
  nome: string
  origine: Origine
  documento: Documento
  /** immagine di riferimento già preparata (JPEG) */
  sfondo?: Blob | null
}

export function useCreaPlanimetria() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ lavoroId, nome, origine, documento, sfondo }: Nuova): Promise<Planimetria> => {
      let percorso: string | null = null
      if (sfondo) {
        percorso = `planimetrie/${lavoroId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`
        const { error } = await supabase.storage
          .from(BUCKET)
          .upload(percorso, sfondo, { contentType: 'image/jpeg', cacheControl: '31536000' })
        if (error) throw error
      }
      const { data, error } = await supabase
        .from('planimetrie')
        .insert({ lavoro_id: lavoroId, nome, origine, documento, sfondo_path: percorso })
        .select(CAMPI)
        .single()
      if (error) {
        if (percorso) await supabase.storage.from(BUCKET).remove([percorso])
        throw error
      }
      return normalizza(data)
    },
    onSuccess: (p) => {
      queryClient.setQueryData(chiaviPlanimetrie.dettaglio(p.id), p)
      return queryClient.invalidateQueries({ queryKey: chiaviPlanimetrie.lavoro(p.lavoro_id) })
    },
  })
}

/**
 * Salva il disegno (e il nome) se nel database c'è ancora la revisione `revisione`.
 * Restituisce la nuova revisione; ConflittoRevisione se non corrisponde più.
 */
export async function salvaPlanimetria(
  id: string,
  revisione: number,
  campi: { documento: Documento; nome?: string },
): Promise<number> {
  const { data, error } = await supabase
    .from('planimetrie')
    .update(campi)
    .eq('id', id)
    .eq('revisione', revisione)
    .select('revisione')
  if (error) throw error
  if (!data?.length) throw new ConflittoRevisione()
  return (data[0] as { revisione: number }).revisione
}

export function useEliminaPlanimetria() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (p: Pick<Planimetria, 'id' | 'lavoro_id' | 'sfondo_path'>) => {
      const { error } = await supabase.from('planimetrie').delete().eq('id', p.id)
      if (error) throw error
      // se non riesce resta solo un file orfano: non blocca
      if (p.sfondo_path) await supabase.storage.from(BUCKET).remove([p.sfondo_path])
      return p
    },
    onSuccess: (p) => {
      queryClient.removeQueries({ queryKey: chiaviPlanimetrie.dettaglio(p.id) })
      return queryClient.invalidateQueries({ queryKey: chiaviPlanimetrie.lavoro(p.lavoro_id) })
    },
  })
}

/** Copia nello stesso lavoro (stesso disegno; l'immagine di riferimento viene copiata a parte) */
export function useDuplicaPlanimetria() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (p: Pick<Planimetria, 'lavoro_id' | 'nome' | 'origine' | 'documento' | 'sfondo_path'>): Promise<Planimetria> => {
      let percorso: string | null = null
      if (p.sfondo_path) {
        percorso = `planimetrie/${p.lavoro_id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`
        const { error } = await supabase.storage.from(BUCKET).copy(p.sfondo_path, percorso)
        if (error) throw error
      }
      const nome = `${p.nome} (copia)`.slice(0, 80)
      const { data, error } = await supabase
        .from('planimetrie')
        .insert({ lavoro_id: p.lavoro_id, nome, origine: p.origine, documento: p.documento, sfondo_path: percorso })
        .select(CAMPI)
        .single()
      if (error) {
        if (percorso) await supabase.storage.from(BUCKET).remove([percorso])
        throw error
      }
      return normalizza(data)
    },
    onSuccess: (p) => {
      queryClient.setQueryData(chiaviPlanimetrie.dettaglio(p.id), p)
      return queryClient.invalidateQueries({ queryKey: chiaviPlanimetrie.lavoro(p.lavoro_id) })
    },
  })
}

/** Elimina un file di sfondo rimasto senza planimetria (es. sostituito) */
export async function eliminaFileSfondo(percorso: string | null) {
  if (percorso) await supabase.storage.from(BUCKET).remove([percorso])
}

/** Cambia l'immagine di riferimento: carica la nuova, aggiorna la riga, elimina la vecchia */
export async function cambiaSfondo(p: Pick<Planimetria, 'id' | 'lavoro_id' | 'sfondo_path'>, revisione: number, sfondo: Blob | null, documento: Documento): Promise<{ revisione: number; sfondo_path: string | null }> {
  let percorso: string | null = null
  if (sfondo) {
    percorso = `planimetrie/${p.lavoro_id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`
    const { error } = await supabase.storage.from(BUCKET).upload(percorso, sfondo, { contentType: 'image/jpeg', cacheControl: '31536000' })
    if (error) throw error
  }
  const { data, error } = await supabase
    .from('planimetrie')
    .update({ sfondo_path: percorso, documento })
    .eq('id', p.id)
    .eq('revisione', revisione)
    .select('revisione')
  if (error || !data?.length) {
    if (percorso) await supabase.storage.from(BUCKET).remove([percorso])
    if (error) throw error
    throw new ConflittoRevisione()
  }
  await eliminaFileSfondo(p.sfondo_path)
  return { revisione: (data[0] as { revisione: number }).revisione, sfondo_path: percorso }
}
