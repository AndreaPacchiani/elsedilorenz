import { createBrowserRouter, Navigate } from 'react-router'
import { AppLayout } from '../components/layout/AppLayout'
import { SchermoIntero } from '../components/layout/Transizione'
import { Accesso } from '../features/auth/Accesso'
import { RichiedeLogin } from '../features/auth/RichiedeLogin'
import { SchermataCaricamento } from '../components/ui/Caricamento'
import { ErroreApp } from './ErroreApp'
import { pagine } from './pagine'

/**
 * Elenco delle pagine dell'app.
 * Ogni pagina è un pezzo a sé ("lazy"): all'avvio si scarica solo quella
 * aperta, le altre quando servono (le schede in basso subito dopo).
 * Tutto ciò che sta dentro <RichiedeLogin> è visibile solo dopo l'accesso.
 */
export const router = createBrowserRouter([
  { path: '/accesso', element: <Accesso />, errorElement: <ErroreApp /> },
  {
    element: <RichiedeLogin />,
    errorElement: <ErroreApp />,
    // mentre arriva la prima pagina (all'avvio)
    hydrateFallbackElement: <SchermataCaricamento />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { index: true, lazy: () => pagine.dashboard().then((m) => ({ Component: m.Dashboard })) },
          { path: 'inventario', lazy: () => pagine.inventario().then((m) => ({ Component: m.Inventario })) },
          { path: 'inventario/nuovo', lazy: () => import('../features/inventario/ModuloArticolo').then((m) => ({ Component: m.NuovoArticolo })) },
          { path: 'inventario/pezzo/:id', lazy: () => pagine.pezzo().then((m) => ({ Component: m.SchedaPezzo })) },
          { path: 'inventario/:id', lazy: () => pagine.articolo().then((m) => ({ Component: m.SchedaArticolo })) },
          { path: 'inventario/:id/modifica', lazy: () => import('../features/inventario/ModuloArticolo').then((m) => ({ Component: m.ModificaArticolo })) },
          { path: 'lavori', lazy: () => pagine.lavori().then((m) => ({ Component: m.Lavori })) },
          { path: 'lavori/nuovo', lazy: () => import('../features/lavori/ModuloLavoro').then((m) => ({ Component: m.NuovoLavoro })) },
          { path: 'lavori/:id', lazy: () => pagine.lavoro().then((m) => ({ Component: m.SchedaLavoro })) },
          { path: 'lavori/:id/modifica', lazy: () => import('../features/lavori/ModuloLavoro').then((m) => ({ Component: m.ModificaLavoro })) },
          { path: 'preventivi/:id', lazy: () => import('../features/preventivi/EditorPreventivo').then((m) => ({ Component: m.EditorPreventivo })) },
          { path: 'clienti', lazy: () => import('../features/anagrafiche/Anagrafiche').then((m) => ({ Component: m.Anagrafiche })) },
          { path: 'clienti/nuovo', lazy: () => import('../features/anagrafiche/ModuloAnagrafica').then((m) => ({ Component: m.NuovaAnagrafica })) },
          { path: 'clienti/:id', lazy: () => import('../features/anagrafiche/SchedaAnagrafica').then((m) => ({ Component: m.SchedaAnagrafica })) },
          { path: 'clienti/:id/modifica', lazy: () => import('../features/anagrafiche/ModuloAnagrafica').then((m) => ({ Component: m.ModificaAnagrafica })) },
          { path: 'statistiche', lazy: () => import('../features/statistiche/Statistiche').then((m) => ({ Component: m.Statistiche })) },
          { path: 'situazione/:filtro', lazy: () => import('../features/dashboard/Situazione').then((m) => ({ Component: m.Situazione })) },
          { path: 'riparazioni', lazy: () => import('../features/manutenzione/DaRiparare').then((m) => ({ Component: m.DaRiparare })) },
          { path: 'riparazioni/nuova', lazy: () => import('../features/manutenzione/NuovaRiparazione').then((m) => ({ Component: m.NuovaRiparazione })) },
          { path: 'riparazioni/:id', lazy: () => import('../features/manutenzione/SchedaRiparazione').then((m) => ({ Component: m.SchedaRiparazione })) },
          { path: 'subnoleggi', lazy: () => import('../features/subnoleggi/Subnoleggi').then((m) => ({ Component: m.Subnoleggi })) },
          { path: 'subnoleggi/nuovo', lazy: () => import('../features/subnoleggi/ModuloSubnoleggio').then((m) => ({ Component: m.NuovoSubnoleggio })) },
          { path: 'subnoleggi/:id', lazy: () => import('../features/subnoleggi/SchedaSubnoleggio').then((m) => ({ Component: m.SchedaSubnoleggio })) },
          { path: 'subnoleggi/:id/modifica', lazy: () => import('../features/subnoleggi/ModuloSubnoleggio').then((m) => ({ Component: m.ModificaSubnoleggio })) },
          { path: 'scansiona', lazy: () => pagine.scansiona().then((m) => ({ Component: m.Scansiona })) },
          { path: 'altro', lazy: () => pagine.altro().then((m) => ({ Component: m.Altro })) },
          { path: 'altro/impostazioni', lazy: () => import('../features/impostazioni/Impostazioni').then((m) => ({ Component: m.Impostazioni })) },
          { path: 'altro/azienda', lazy: () => import('../features/impostazioni/DatiAzienda').then((m) => ({ Component: m.DatiAzienda })) },
        ],
      },
      // A tutto schermo, senza la barra in basso
      {
        element: <SchermoIntero />,
        children: [
          { path: 'lavori/:id/materiale', lazy: () => import('../features/lavori/SceltaMateriale').then((m) => ({ Component: m.SceltaMateriale })) },
          { path: 'lavori/:id/carico', lazy: () => import('../features/uscite/Carico').then((m) => ({ Component: m.Carico })) },
          { path: 'lavori/:id/rientro', lazy: () => import('../features/uscite/Rientro').then((m) => ({ Component: m.Rientro })) },
          { path: 'preventivi/:id/stampa', lazy: () => import('../features/preventivi/StampaPreventivo').then((m) => ({ Component: m.StampaPreventivo })) },
        ],
      },
    ],
  },
  // Indirizzi sconosciuti: si torna alla dashboard
  { path: '*', element: <Navigate to="/" replace /> },
])
