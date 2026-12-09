import { Navigate, Outlet } from 'react-router'
import { useAuth } from './useAuth'

/**
 * Pagine solo per i responsabili (lavori, clienti, preventivi, statistiche,
 * dipendenti...). Un dipendente che ci arriva torna alla sua pagina iniziale.
 * È solo comodità: i dati li protegge comunque il database.
 */
export function SoloResponsabili() {
  const { admin } = useAuth()
  return admin ? <Outlet /> : <Navigate to="/" replace />
}
