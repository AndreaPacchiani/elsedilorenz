import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FunctionsHttpError } from '@supabase/supabase-js'
import { tutte } from '../../lib/paginazione'
import { supabase } from '../../lib/supabase'
import type { Assegnazione, Lavoro, MembroSquadra, Profilo, RuoloUtente } from '../../types/database'
import { useAuth } from '../auth/useAuth'

/**
 * Dipendenti, squadre dei lavori e compensi (0009).
 * Le assegnazioni stanno sotto la chiave "lavori": quando cambia un lavoro
 * (date, stato) si ricaricano anche loro.
 */

export const chiaviDipendenti = {
  profili: ['profili-elenco'] as const,
  assegnazioni: ['lavori', 'assegnazioni'] as const,
  squadra: (lavoroId: string) => ['lavori', 'squadra', lavoroId] as const,
}

const CAMPI_PROFILO = 'id, nome, ruolo, attivo, username, telefono, created_at'

/** Lavoro come serve a calendario, compensi e controlli di sovrapposizione */
export type LavoroBreve = Pick<Lavoro, 'id' | 'numero' | 'nome' | 'luogo' | 'stato' | 'data_uscita' | 'data_rientro_prevista' | 'data_evento' | 'data_evento_fine'>
export type AssegnazioneConLavoro = Assegnazione & { lavoro: LavoroBreve }

const CAMPI_ASSEGNAZIONE = `
  id, lavoro_id, profilo_id, mansione, compenso_eur, pagato_at, note, created_at,
  lavoro:lavori!assegnazioni_lavoro_id_fkey (id, numero, nome, luogo, stato, data_uscita, data_rientro_prevista, data_evento, data_evento_fine)
`

/** Mansioni proposte (si può scrivere anche altro) */
export const MANSIONI = ['Fonico', 'Luci', 'Video', 'Tecnico', 'Facchino', 'Autista', 'Rigger', 'Capo squadra']

export const RUOLI: Record<RuoloUtente, { etichetta: string; spiegazione: string }> = {
  admin: { etichetta: 'Responsabile', spiegazione: 'Vede e gestisce tutto: lavori, clienti, preventivi, prezzi, dipendenti' },
  tecnico: { etichetta: 'Dipendente', spiegazione: 'Vede solo i lavori a cui è assegnato: date, materiale, carico e rientro' },
}

/** Tutte le persone (solo per i responsabili: i dipendenti vedono solo i nomi) */
export function useProfili() {
  return useQuery({
    queryKey: chiaviDipendenti.profili,
    queryFn: async () => {
      const { data, error } = await supabase.from('profili').select(CAMPI_PROFILO).order('nome').order('id')
      if (error) throw error
      return data as Profilo[]
    },
  })
}

/**
 * Assegnazioni con il loro lavoro: per i responsabili tutte, per un
 * dipendente solo le sue (regola del database)
 */
export function useAssegnazioni() {
  return useQuery({
    queryKey: chiaviDipendenti.assegnazioni,
    queryFn: () =>
      tutte<AssegnazioneConLavoro>((da, a) =>
        supabase.from('assegnazioni').select(CAMPI_ASSEGNAZIONE).order('created_at').order('id').range(da, a),
      ),
  })
}

/** Le assegnazioni dell'utente collegato (per la sua dashboard e i suoi compensi) */
export function useMieAssegnazioni() {
  const { sessione } = useAuth()
  const q = useAssegnazioni()
  const io = sessione?.user.id
  return { ...q, data: q.data?.filter((a) => a.profilo_id === io) }
}

/** Squadra di un lavoro (nomi e mansioni, senza compensi): per i dipendenti */
export function useSquadra(lavoroId: string, attivo = true) {
  return useQuery({
    queryKey: chiaviDipendenti.squadra(lavoroId),
    enabled: attivo,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('squadra_lavoro', { p_lavoro_id: lavoroId })
      if (error) throw error
      return data as MembroSquadra[]
    },
  })
}

/** Link per chiamare: "333 12 34 567" → "tel:3331234567" */
export function telefonoLink(t: string | null | undefined): string | null {
  const n = t?.replace(/[^\d+]/g, '')
  return n ? `tel:${n}` : null
}

/** Lavori che contano per sovrapposizioni e calendario (non annullati) */
export function lavoroAttivo(l: Pick<Lavoro, 'stato'>): boolean {
  return l.stato !== 'annullato'
}

/** Due periodi uscita→rientro si toccano? */
export function siSovrappongono(
  a: Pick<Lavoro, 'data_uscita' | 'data_rientro_prevista'>,
  b: Pick<Lavoro, 'data_uscita' | 'data_rientro_prevista'>,
): boolean {
  return new Date(a.data_uscita) < new Date(b.data_rientro_prevista) && new Date(b.data_uscita) < new Date(a.data_rientro_prevista)
}

/** Altri lavori (non annullati, non chiusi) di una persona nello stesso periodo */
export function impegniSovrapposti(
  assegnazioni: AssegnazioneConLavoro[],
  profiloId: string,
  lavoro: Pick<Lavoro, 'id' | 'data_uscita' | 'data_rientro_prevista'>,
): LavoroBreve[] {
  return assegnazioni
    .filter(
      (a) =>
        a.profilo_id === profiloId &&
        a.lavoro_id !== lavoro.id &&
        a.lavoro.stato !== 'annullato' &&
        a.lavoro.stato !== 'chiuso' &&
        siSovrappongono(a.lavoro, lavoro),
    )
    .map((a) => a.lavoro)
}

/** Compenso da pagare: lavoro non annullato, cifra indicata e non ancora pagata */
export function daPagare(a: AssegnazioneConLavoro): boolean {
  return a.pagato_at === null && Number(a.compenso_eur ?? 0) > 0 && a.lavoro.stato !== 'annullato'
}

/** Lavoro già fatto (il compenso è maturato): materiale uscito e tornato, o lavoro passato */
export function lavoroSvolto(l: LavoroBreve, ora = new Date()): boolean {
  return l.stato === 'rientrato' || l.stato === 'chiuso' || (l.stato !== 'annullato' && new Date(l.data_rientro_prevista) < ora)
}

export function totale(a: AssegnazioneConLavoro[]): number {
  return a.reduce((n, x) => n + Number(x.compenso_eur ?? 0), 0)
}

// ---------------------------------------------------------------------
// Modifiche (solo responsabili: lo controlla anche il database)
// ---------------------------------------------------------------------

function useAggiorna() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: chiaviDipendenti.assegnazioni }),
      queryClient.invalidateQueries({ queryKey: ['lavori', 'squadra'] }),
      queryClient.invalidateQueries({ queryKey: chiaviDipendenti.profili }),
      queryClient.invalidateQueries({ queryKey: ['profilo'] }),
    ])
}

export type DatiAssegnazione = {
  mansione: string | null
  compenso_eur: number | null
  note: string | null
}

export function useSalvaAssegnazione() {
  const aggiorna = useAggiorna()
  return useMutation({
    mutationFn: async (v: { id?: string; lavoro_id: string; profilo_id: string; dati: DatiAssegnazione }) => {
      const { error } = v.id
        ? await supabase.from('assegnazioni').update(v.dati).eq('id', v.id)
        : await supabase.from('assegnazioni').insert({ lavoro_id: v.lavoro_id, profilo_id: v.profilo_id, ...v.dati })
      if (error) {
        if (error.code === '23505') throw new Error('Questa persona è già nella squadra')
        throw error
      }
    },
    onSuccess: aggiorna,
  })
}

export function useRimuoviAssegnazione() {
  const aggiorna = useAggiorna()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('assegnazioni').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: aggiorna,
  })
}

/** Segna pagati (o di nuovo da pagare) uno o più compensi */
export function useSegnaPagato() {
  const aggiorna = useAggiorna()
  return useMutation({
    mutationFn: async ({ ids, pagato }: { ids: string[]; pagato: boolean }) => {
      const { error } = await supabase
        .from('assegnazioni')
        .update({ pagato_at: pagato ? new Date().toISOString() : null })
        .in('id', ids)
      if (error) throw error
    },
    onSuccess: aggiorna,
  })
}

export function useModificaProfilo(id: string) {
  const aggiorna = useAggiorna()
  return useMutation({
    mutationFn: async (dati: Partial<Pick<Profilo, 'nome' | 'telefono' | 'ruolo' | 'attivo'>>) => {
      const { error } = await supabase.from('profili').update(dati).eq('id', id)
      if (error) {
        if (/almeno un responsabile/i.test(error.message)) throw new Error('Deve restare almeno un responsabile attivo')
        throw error
      }
    },
    onSuccess: aggiorna,
  })
}

// ---------------------------------------------------------------------
// Accessi: passano dalla funzione "dipendenti" su Supabase, che tiene la
// chiave segreta (l'app non può creare utenti da sola)
// ---------------------------------------------------------------------

async function chiamaFunzione(corpo: Record<string, unknown>): Promise<{ id: string }> {
  const { data, error } = await supabase.functions.invoke('dipendenti', { body: corpo })
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const risposta = error.context as Response
      const json = (await risposta.json().catch(() => null)) as { errore?: string; message?: string; msg?: string } | null
      if (json?.errore) throw new Error(json.errore)
      if (risposta.status === 404) throw new Error('La funzione "dipendenti" non c\'è su Supabase: va pubblicata (README, punto 2.6)')
      if (risposta.status === 401) {
        throw new Error('Supabase ha rifiutato la richiesta: nella funzione "dipendenti" disattiva «Verify JWT» (README, punto 2.6), poi riprova')
      }
      const dettaglio = json?.message ?? json?.msg
      throw new Error(`La funzione "dipendenti" ha risposto con un errore (${risposta.status})${dettaglio ? `: ${dettaglio}` : ''}`)
    }
    throw new Error('Non riesco a raggiungere la funzione "dipendenti": controlla la connessione e che sia pubblicata su Supabase (README, punto 2.6)')
  }
  return data as { id: string }
}

/** La funzione del database non c'è ancora (migrazione non eseguita)? */
export function funzioneDbMancante(e: { code?: string; message?: string } | null): boolean {
  return !!e && (e.code === 'PGRST202' || e.code === '42883' || /could not find the function/i.test(e.message ?? ''))
}

export type NuovoDipendente = {
  username: string
  password: string
  nome: string
  telefono: string | null
  ruolo: RuoloUtente
}

export function useCreaDipendente() {
  const aggiorna = useAggiorna()
  return useMutation({
    mutationFn: (d: NuovoDipendente) => chiamaFunzione({ azione: 'crea', ...d }),
    onSuccess: aggiorna,
  })
}

/**
 * Il responsabile imposta la password di una persona: funzione del
 * database (0010). Se la migrazione non è ancora stata eseguita, si usa
 * la funzione "dipendenti" su Supabase.
 */
export function useNuovaPassword() {
  return useMutation({
    mutationFn: async (v: { id: string; password: string }) => {
      const { error } = await supabase.rpc('imposta_password', { p_profilo_id: v.id, p_password: v.password })
      if (!error) return
      if (funzioneDbMancante(error)) {
        await chiamaFunzione({ azione: 'password', ...v })
        return
      }
      throw error
    },
  })
}

/** Nome utente proposto dal nome: "Mario Rossi" → "mario.rossi" */
export function proponiUsername(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 30)
}

export const USERNAME_VALIDO = /^[a-z0-9][a-z0-9._-]{2,29}$/

/**
 * Password facile da dettare a voce: tre parole + tre cifre
 * (es. "palco-luce-faro-472"). Il dipendente può cambiarla dalle Impostazioni.
 */
export function generaPassword(): string {
  const parole = [
    'palco', 'luce', 'cassa', 'mixer', 'cavo', 'faro', 'truss', 'spot', 'basso', 'eco', 'ritmo', 'fader',
    'rack', 'zoom', 'flash', 'onda', 'nota', 'tono', 'beam', 'wash', 'gobo', 'laser', 'video', 'scena',
    'sipario', 'regia', 'cuffia', 'radio', 'banda', 'disco', 'live', 'tour', 'pista', 'stelle', 'luna', 'sole',
    'vento', 'mare', 'fiume', 'monte', 'bosco', 'prato', 'nuvola', 'fulmine', 'tempo', 'battito', 'coro', 'arpa',
  ]
  const casuale = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0] % n
  const p = () => parole[casuale(parole.length)]
  return `${p()}-${p()}-${p()}-${100 + casuale(900)}`
}
