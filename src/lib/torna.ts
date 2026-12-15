import { useLocation, useNavigate } from 'react-router'

/** Dove si torna se la pagina è stata aperta da un collegamento diretto */
const PAGINE_SOPRA = ['/inventario', '/lavori', '/clienti', '/riparazioni', '/subnoleggi', '/dipendenti', '/furgoni', '/altro']

/**
 * Il pulsante «Indietro». Se la pagina è stata aperta da un collegamento
 * diretto (o ricaricata in una scheda nuova) non c'è niente a cui tornare:
 * il pulsante portava fuori dall'app o non faceva nulla. Si sale alla pagina sopra.
 */
export function useTorna(): () => void {
  const naviga = useNavigate()
  const { pathname } = useLocation()
  return () => {
    if ((window.history.state as { idx?: number } | null)?.idx) void naviga(-1)
    else if (/^\/lavori\/[^/]+\/./.test(pathname)) void naviga(pathname.split('/').slice(0, 3).join('/'), { replace: true })
    else void naviga(PAGINE_SOPRA.find((b) => pathname.startsWith(b + '/')) ?? '/', { replace: true })
  }
}

