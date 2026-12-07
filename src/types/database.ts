/**
 * Tipi delle tabelle del database.
 * Per ora scritti a mano solo per ciò che serve allo step 1; dallo step 2
 * questo file verrà generato in automatico dallo schema
 * (supabase/migrations/*.sql).
 */

export type RuoloUtente = 'admin' | 'tecnico'

export interface Profilo {
  id: string
  nome: string
  ruolo: RuoloUtente
  attivo: boolean
  created_at: string
}
