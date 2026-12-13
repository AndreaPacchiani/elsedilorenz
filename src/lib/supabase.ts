import { createClient } from '@supabase/supabase-js'

/**
 * Collegamento a Supabase.
 * I valori arrivano dalle variabili d'ambiente (mai scritti nel codice):
 * - in locale dal file .env
 * - su Vercel da "Settings → Environment Variables"
 * - su Netlify da "Site configuration → Environment variables"
 */

/** Ripulisce un valore incollato: spazi e virgolette in più */
function pulisci(valore?: string): string | undefined {
  const v = valore?.trim().replace(/^["']+|["']+$/g, '').trim()
  return v || undefined
}

/** Tiene solo "https://xxxx.supabase.co", anche se è stato incollato un indirizzo più lungo */
function soloOrigine(valore?: string): string | undefined {
  if (!valore) return undefined
  try {
    return new URL(/^https?:\/\//.test(valore) ? valore : `https://${valore}`).origin
  } catch {
    return undefined
  }
}

/** true se è stata inserita per errore la chiave SEGRETA (non deve mai stare nell'app) */
function eChiaveSegreta(chiave?: string): boolean {
  if (!chiave) return false
  if (chiave.startsWith('sb_secret_')) return true
  // vecchio formato: una JWT con ruolo "service_role"
  try {
    const parti = chiave.split('.')
    if (parti.length !== 3) return false
    const dati = JSON.parse(atob(parti[1].replace(/-/g, '+').replace(/_/g, '/')))
    return dati?.role === 'service_role'
  } catch {
    return false
  }
}

const url = soloOrigine(pulisci(import.meta.env.VITE_SUPABASE_URL))
const chiave = pulisci(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)

/** Variabili mancanti o non valide (vuoto = tutto a posto) */
export const variabiliMancanti: string[] = [
  ...(url ? [] : ['VITE_SUPABASE_URL']),
  ...(chiave ? [] : ['VITE_SUPABASE_PUBLISHABLE_KEY']),
]

/** È stata messa la chiave segreta al posto di quella pubblica */
export const chiaveSegretaInserita = eChiaveSegreta(chiave)

/** false = configurazione da sistemare: l'app mostra una pagina con le istruzioni */
export const supabaseConfigurato = variabiliMancanti.length === 0 && !chiaveSegretaInserita

/** Server a cui è collegata l'app (es. "abcd1234.supabase.co"), utile per i controlli */
export const hostSupabase = url ? new URL(url).host : null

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

/**
 * La funzione del database non c'è ancora (migrazione non eseguita):
 * l'app ripiega sul modo precedente invece di bloccarsi.
 */
export function funzioneDbMancante(e: { code?: string; message?: string } | null): boolean {
  return !!e && (e.code === 'PGRST202' || e.code === '42883' || /could not find the function/i.test(e.message ?? ''))
}

/** La tabella non c'è ancora (migrazione non eseguita) */
export function tabellaDbMancante(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false
  const { code, message } = e as { code?: string; message?: string }
  return code === 'PGRST205' || code === '42P01' || /could not find the table/i.test(message ?? '')
}
