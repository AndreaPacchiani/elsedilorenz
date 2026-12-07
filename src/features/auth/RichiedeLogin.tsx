import { UserX } from 'lucide-react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { SchermataCaricamento } from '../../components/ui/Caricamento'
import { Pulsante } from '../../components/ui/Pulsante'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { useAuth } from './useAuth'

/**
 * Protegge tutte le pagine dell'app: chi non ha fatto login viene
 * mandato alla pagina di accesso. Nessuna pagina è visibile senza login.
 */
export function RichiedeLogin() {
  const { caricamento, sessione, accountDisattivato, esci } = useAuth()
  const posizione = useLocation()

  if (caricamento) return <SchermataCaricamento />

  if (!sessione) {
    return <Navigate to="/accesso" replace state={{ da: posizione.pathname }} />
  }

  if (accountDisattivato) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <StatoVuoto
          icona={<UserX />}
          titolo="Account non attivo"
          testo="Il tuo utente è stato disattivato. Se pensi sia un errore, contatta il titolare."
          azione={
            <Pulsante variante="secondario" onClick={() => void esci()}>
              Esci
            </Pulsante>
          }
        />
      </div>
    )
  }

  return <Outlet />
}
