import { Eye, EyeOff, LogIn } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { Campo } from '../../components/ui/Campo'
import { Pulsante } from '../../components/ui/Pulsante'
import { gsap, useGSAP } from '../../lib/animazioni'
import { useOnline } from '../../lib/online'
import { hostSupabase, supabase } from '../../lib/supabase'
import { useAuth } from './useAuth'

/** Traduce gli errori di Supabase in messaggi comprensibili */
function messaggioErrore(messaggio: string): string {
  const m = messaggio.toLowerCase()
  if (m.includes('invalid login credentials')) return 'Nome utente (o email) o password non corretti.'
  if (m.includes('email not confirmed')) return 'Email non confermata: il tuo utente va confermato in Supabase (Authentication → Users).'
  if (m.includes('secret api key')) return 'Su Vercel o Netlify è stata messa la chiave segreta: va usata la Publishable key.'
  if (m.includes('api key') || m.includes('apikey') || m.includes('invalid jwt'))
    return 'La chiave di Supabase non è valida: ricontrolla VITE_SUPABASE_PUBLISHABLE_KEY su Vercel o Netlify e rifai il deploy.'
  if (m.includes('fetch') || m.includes('network') || m.includes('load failed'))
    return 'Impossibile raggiungere Supabase: controlla la connessione e l\'indirizzo VITE_SUPABASE_URL su Vercel o Netlify.'
  if (m.includes('rate limit') || m.includes('too many')) return 'Troppi tentativi. Aspetta qualche minuto e riprova.'
  if (m.includes('database error')) return 'Errore del database: controlla di aver eseguito lo script SQL (README, punto 2.2).'
  return 'Accesso non riuscito.'
}

/** I dipendenti entrano con un nome utente: dietro c'è un'email interna */
const DOMINIO_DIPENDENTI = 'dipendenti.local'
function emailAccesso(utente: string): string {
  const u = utente.trim().toLowerCase()
  return u.includes('@') ? u : `${u}@${DOMINIO_DIPENDENTI}`
}

/** Pagina di accesso: nome utente (o email) e password, nessuna registrazione */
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
  const rif = useRef<HTMLDivElement>(null)

  // Ingresso: il logo arriva con una molla, poi il resto sale in sequenza
  useGSAP(
    () => {
      gsap
        .timeline()
        .from('[data-logo]', { scale: 0.5, opacity: 0, rotate: -10, duration: 0.95, ease: 'ios-molla' })
        .from('[data-entra]', { opacity: 0, y: 18, duration: 0.6, stagger: 0.07 }, '-=0.6')
    },
    { scope: rif },
  )

  // Credenziali sbagliate: il modulo "scuote la testa", come lo sblocco di iPhone
  useGSAP(
    () => {
      if (errore) gsap.to('[data-modulo]', { keyframes: { x: [0, -12, 10, -7, 4, 0] }, duration: 0.5, ease: 'none' })
    },
    { scope: rif, dependencies: [errore] },
  )

  // Pagina da cui si era arrivati (per tornarci dopo il login)
  const destinazione = (posizione.state as { da?: string } | null)?.da ?? '/'

  if (!caricamento && sessione) return <Navigate to={destinazione} replace />

  async function accedi(e: FormEvent) {
    e.preventDefault()
    setErrore(null)
    setInvio(true)
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: emailAccesso(email),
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
    <div ref={rif} className="pt-safe pb-safe relative flex min-h-dvh flex-col justify-center overflow-hidden px-6">
      {/* bagliore viola dietro al logo */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-[18%] size-[28rem] -translate-x-1/2 rounded-full bg-primario/25 blur-[110px]"
      />
      <div className="relative mx-auto w-full max-w-sm">
        <div className="mb-10 flex flex-col items-center text-center">
          <img data-logo src="/logo.svg" alt="" className="mb-6 size-24 rounded-[1.6rem] shadow-2xl shadow-primario/35" />
          <h1 data-entra className="text-[34px] font-bold tracking-[-0.03em]">
            Magazzino
          </h1>
          <p data-entra className="mt-1 text-[17px] text-testo-tenue">
            Accedi per continuare
          </p>
        </div>

        <form data-entra data-modulo onSubmit={accedi} className="space-y-4 rounded-3xl bg-superficie/80 p-5 backdrop-blur-xl" noValidate>
          <Campo
            etichetta="Nome utente o email"
            type="text"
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
            <div role="alert" className="rounded-xl bg-guasto/12 px-4 py-3 text-sm text-guasto">
              <p>{errore.testo}</p>
              {/* Testo originale dell'errore: utile da mandare a chi fa assistenza */}
              <p className="mt-1 break-all font-mono text-xs opacity-75">Dettaglio: {errore.dettaglio}</p>
            </div>
          )}
          {!online && (
            <p className="rounded-xl bg-fuori/12 px-4 py-3 text-sm text-fuori">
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

        <p data-entra className="mt-8 text-center text-[13px] text-testo-tenue">
          Non hai un account? Gli accessi li crea il responsabile.
        </p>
        <p data-entra className="mt-3 text-center font-mono text-[11px] text-testo-tenue/70">
          Server: {hostSupabase} · v{__VERSIONE_APP__}
        </p>
      </div>
    </div>
  )
}
