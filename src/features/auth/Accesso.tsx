import { Eye, EyeOff, LogIn } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { Campo } from '../../components/ui/Campo'
import { Pulsante } from '../../components/ui/Pulsante'
import { useOnline } from '../../lib/online'
import { hostSupabase, supabase } from '../../lib/supabase'
import { useAuth } from './useAuth'

/** Traduce gli errori di Supabase in messaggi comprensibili */
function messaggioErrore(messaggio: string): string {
  const m = messaggio.toLowerCase()
  if (m.includes('invalid login credentials')) return 'Email o password non corretti.'
  if (m.includes('email not confirmed')) return 'Email non confermata: il tuo utente va confermato in Supabase (Authentication → Users).'
  if (m.includes('secret api key')) return 'Su Netlify è stata messa la chiave segreta: va usata la Publishable key.'
  if (m.includes('api key') || m.includes('apikey') || m.includes('invalid jwt'))
    return 'La chiave di Supabase non è valida: ricontrolla VITE_SUPABASE_PUBLISHABLE_KEY su Netlify e rifai il deploy.'
  if (m.includes('fetch') || m.includes('network') || m.includes('load failed'))
    return 'Impossibile raggiungere Supabase: controlla la connessione e l\'indirizzo VITE_SUPABASE_URL su Netlify.'
  if (m.includes('rate limit') || m.includes('too many')) return 'Troppi tentativi. Aspetta qualche minuto e riprova.'
  if (m.includes('database error')) return 'Errore del database: controlla di aver eseguito lo script SQL (README, punto 2.2).'
  return 'Accesso non riuscito.'
}

/** Pagina di accesso: solo email e password, nessuna registrazione */
export function Accesso() {
  const { sessione, caricamento } = useAuth()
  const naviga = useNavigate()
  const posizione = useLocation()
  const online = useOnline()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mostraPassword, setMostraPassword] = useState(false)
  const [errore, setErrore] = useState<{ testo: string; dettaglio: string } | null>(null)
  const [invio, setInvio] = useState(false)

  // Pagina da cui si era arrivati (per tornarci dopo il login)
  const destinazione = (posizione.state as { da?: string } | null)?.da ?? '/'

  if (!caricamento && sessione) return <Navigate to={destinazione} replace />

  async function accedi(e: FormEvent) {
    e.preventDefault()
    setErrore(null)
    setInvio(true)
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })
      if (error) {
        setErrore({ testo: messaggioErrore(error.message), dettaglio: `${error.status ?? ''} ${error.message}`.trim() })
        return
      }
    } catch (e) {
      const testo = e instanceof Error ? e.message : String(e)
      setErrore({ testo: messaggioErrore(testo), dettaglio: testo })
      return
    } finally {
      setInvio(false)
    }
    naviga(destinazione, { replace: true })
  }

  return (
    <div className="pt-safe pb-safe flex min-h-dvh flex-col justify-center px-6">
      <div className="mx-auto w-full max-w-sm">
        <div className="mb-10 flex flex-col items-center text-center">
          <img src="/logo.svg" alt="" className="mb-5 size-20 rounded-3xl shadow-lg shadow-primario/20" />
          <h1 className="text-3xl font-bold tracking-tight">Magazzino</h1>
          <p className="mt-1 text-testo-tenue">Accedi per continuare</p>
        </div>

        <form onSubmit={accedi} className="space-y-4" noValidate>
          <Campo
            etichetta="Email"
            type="email"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Campo
            etichetta="Password"
            type={mostraPassword ? 'text' : 'password'}
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            destra={
              <button
                type="button"
                onClick={() => setMostraPassword((v) => !v)}
                className="flex size-12 items-center justify-center rounded-lg text-testo-tenue active:text-testo"
                aria-label={mostraPassword ? 'Nascondi password' : 'Mostra password'}
              >
                {mostraPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
              </button>
            }
          />

          {errore && (
            <div role="alert" className="rounded-xl border border-guasto/40 bg-guasto/10 px-4 py-3 text-sm text-guasto">
              <p>{errore.testo}</p>
              {/* Testo originale dell'errore: utile da mandare a chi fa assistenza */}
              <p className="mt-1 break-all font-mono text-xs opacity-75">Dettaglio: {errore.dettaglio}</p>
            </div>
          )}
          {!online && (
            <p className="rounded-xl border border-fuori/40 bg-fuori/10 px-4 py-3 text-sm text-fuori">
              Sei offline: per accedere la prima volta serve la connessione.
            </p>
          )}

          <Pulsante
            type="submit"
            grande
            pieno
            caricamento={invio}
            disabled={!email || !password || !online}
            icona={<LogIn className="size-5" />}
          >
            Accedi
          </Pulsante>
        </form>

        <p className="mt-8 text-center text-sm text-testo-tenue">
          Non hai un account? Gli utenti li crea il titolare.
        </p>
        <p className="mt-3 text-center font-mono text-xs text-testo-tenue/70">
          Server: {hostSupabase} · v{__VERSIONE_APP__}
        </p>
      </div>
    </div>
  )
}
