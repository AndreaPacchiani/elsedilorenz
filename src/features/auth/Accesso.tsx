import { Eye, EyeOff, LogIn } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { Campo } from '../../components/ui/Campo'
import { Pulsante } from '../../components/ui/Pulsante'
import { useOnline } from '../../lib/online'
import { supabase } from '../../lib/supabase'
import { useAuth } from './useAuth'

/** Traduce gli errori di Supabase in messaggi comprensibili */
function messaggioErrore(messaggio: string): string {
  const m = messaggio.toLowerCase()
  if (m.includes('invalid login credentials')) return 'Email o password non corretti.'
  if (m.includes('email not confirmed')) return 'Email non confermata: chiedi al titolare di confermare il tuo utente.'
  if (m.includes('fetch') || m.includes('network')) return 'Impossibile collegarsi: controlla la connessione.'
  if (m.includes('rate limit') || m.includes('too many')) return 'Troppi tentativi. Aspetta qualche minuto e riprova.'
  return 'Accesso non riuscito. Riprova.'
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
  const [errore, setErrore] = useState<string | null>(null)
  const [invio, setInvio] = useState(false)

  // Pagina da cui si era arrivati (per tornarci dopo il login)
  const destinazione = (posizione.state as { da?: string } | null)?.da ?? '/'

  if (!caricamento && sessione) return <Navigate to={destinazione} replace />

  async function accedi(e: FormEvent) {
    e.preventDefault()
    setErrore(null)
    setInvio(true)
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    setInvio(false)
    if (error) {
      setErrore(messaggioErrore(error.message))
      return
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
            <p role="alert" className="rounded-xl border border-guasto/40 bg-guasto/10 px-4 py-3 text-sm text-guasto">
              {errore}
            </p>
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
      </div>
    </div>
  )
}
