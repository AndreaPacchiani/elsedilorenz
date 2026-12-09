import { lazy, Suspense } from 'react'
import { pagine } from '../../app/pagine'
import { SchermataCaricamento } from '../../components/ui/Caricamento'
import { useAuth } from '../auth/useAuth'

const Dashboard = lazy(() => pagine.dashboard().then((m) => ({ default: m.Dashboard })))
const Oggi = lazy(() => pagine.oggi().then((m) => ({ default: m.Oggi })))

/** Pagina iniziale: la dashboard per i responsabili, "Oggi" per i dipendenti */
export function Inizio() {
  const { admin } = useAuth()
  return <Suspense fallback={<SchermataCaricamento />}>{admin ? <Dashboard /> : <Oggi />}</Suspense>
}
