import { createClient } from '@supabase/supabase-js'

/**
 * Collegamento a Supabase.
 * I valori arrivano dalle variabili d'ambiente (mai scritti nel codice):
 * - in locale dal file .env
 * - su Netlify da "Site configuration → Environment variables"
 */
const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const chiave = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

/** false = mancano le variabili: l'app mostra una pagina con le istruzioni */
export const supabaseConfigurato = Boolean(url && chiave)

export const supabase = createClient(
  url || 'https://configurazione-mancante.invalid',
  chiave || 'configurazione-mancante',
  {
    auth: {
      persistSession: true, // resta collegato anche chiudendo l'app
      autoRefreshToken: true,
      detectSessionInUrl: false,
      storageKey: 'magazzino-auth',
    },
  },
)
