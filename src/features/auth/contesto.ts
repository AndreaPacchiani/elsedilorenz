import type { Session } from '@supabase/supabase-js'
import { createContext } from 'react'
import type { Profilo } from '../../types/database'

export type StatoAuth = {
  /** true finché non sappiamo se l'utente è collegato */
  caricamento: boolean
  sessione: Session | null
  /** Profilo dell'utente (nome, ruolo). null se non ancora letto o non attivo */
  profilo: Profilo | null
  /** true se il database dice che il profilo non è attivo (o non esiste) */
  accountDisattivato: boolean
  /** Errore nel leggere il profilo (es. database non preparato). null se tutto ok */
  erroreProfilo: string | null
  riprovaProfilo: () => void
  esci: () => Promise<void>
}

export const AuthContext = createContext<StatoAuth | null>(null)
