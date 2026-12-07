import { createBrowserRouter, Navigate } from 'react-router'
import { AppLayout } from '../components/layout/AppLayout'
import { Accesso } from '../features/auth/Accesso'
import { RichiedeLogin } from '../features/auth/RichiedeLogin'
import { Altro } from '../features/altro/Altro'
import { Dashboard } from '../features/dashboard/Dashboard'
import { Impostazioni } from '../features/impostazioni/Impostazioni'
import { Inventario } from '../features/inventario/Inventario'
import { Lavori } from '../features/lavori/Lavori'
import { Scansiona } from '../features/scanner/Scansiona'
import { ErroreApp } from './ErroreApp'

/**
 * Elenco delle pagine dell'app.
 * Tutto ciò che sta dentro <RichiedeLogin> è visibile solo dopo l'accesso.
 */
export const router = createBrowserRouter([
  { path: '/accesso', element: <Accesso />, errorElement: <ErroreApp /> },
  {
    element: <RichiedeLogin />,
    errorElement: <ErroreApp />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <Dashboard /> },
          { path: 'inventario', element: <Inventario /> },
          { path: 'lavori', element: <Lavori /> },
          { path: 'scansiona', element: <Scansiona /> },
          { path: 'altro', element: <Altro /> },
          { path: 'altro/impostazioni', element: <Impostazioni /> },
        ],
      },
    ],
  },
  // Indirizzi sconosciuti: si torna alla dashboard
  { path: '*', element: <Navigate to="/" replace /> },
])
