import { useSyncExternalStore } from 'react'

function iscriviti(avvisa: () => void) {
  window.addEventListener('online', avvisa)
  window.addEventListener('offline', avvisa)
  return () => {
    window.removeEventListener('online', avvisa)
    window.removeEventListener('offline', avvisa)
  }
}

/** true se il telefono ha connessione */
export function useOnline(): boolean {
  return useSyncExternalStore(
    iscriviti,
    () => navigator.onLine,
    () => true,
  )
}
