import { DatabaseZap, UserX } from 'lucide-react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { SchermataCaricamento } from '../../components/ui/Caricamento'
import { Pulsante } from '../../components/ui/Pulsante'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { useOnline } from '../../lib/online'
import { useAuth } from './useAuth'

/**
 * Protegge tutte le pagine dell'app: chi non ha fatto login viene
 * mandato alla pagina di accesso. Nessuna pagina è visibile senza login.
 */
export function RichiedeLogin() {
  const { caricamento, sessione, accountDisattivato, erroreProfilo, riprovaProfilo, esci, profiloInArrivo } = useAuth()
  const posizione = useLocation()
  const online = useOnline()

  if (caricamento) return <SchermataCaricamento />

  if (!sessione) {
    return <Navigate to="/accesso" replace state={{ da: posizione.pathname }} />
  }

  // Il ruolo decide cosa si vede: si aspetta il profilo (offline si prosegue
  // con quello salvato o, senza, con la vista da dipendente)
  if (profiloInArrivo && online) return <SchermataCaricamento />

  if (accountDisattivato) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <StatoVuoto
          icona={<UserX />}
          titolo="Account non attivo"
          testo="Il tuo utente è stato disattivato. Se pensi sia un errore, contatta il responsabile."
          azione={
            <Pulsante variante="secondario" onClick={() => void esci()}>
              Esci
            </Pulsante>
          }
        />
      </div>
    )
  }

  // Login riuscito ma il database non risponde come previsto
  // (offline invece si prosegue: si consultano i dati già salvati)
  if (erroreProfilo && online) {
    const tabellaMancante = /profili|schema cache|does not exist|42P01|PGRST205/i.test(erroreProfilo)
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <StatoVuoto
          icona={<DatabaseZap />}
          titolo={tabellaMancante ? 'Database non preparato' : 'Errore di collegamento al database'}
          testo={
            <>
              {tabellaMancante
                ? 'Il login funziona, ma nel database mancano le tabelle dell\'app. Esegui lo script 0001_schema_iniziale.sql nel SQL Editor di Supabase (README, punto 2.2), poi premi Riprova.'
                : 'Il login funziona, ma non riesco a leggere i dati. Riprova tra poco.'}
              <span className="mt-3 block break-all font-mono text-xs opacity-75">Dettaglio: {erroreProfilo}</span>
            </>
          }
          azione={
            <div className="flex gap-3">
              <Pulsante onClick={riprovaProfilo}>Riprova</Pulsante>
              <Pulsante variante="secondario" onClick={() => void esci()}>
                Esci
              </Pulsante>
            </div>
          }
        />
      </div>
    )
  }

  return <Outlet />
}
