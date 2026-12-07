import { useEffect } from 'react'
import { toast } from 'sonner'
import { useRegisterSW } from 'virtual:pwa-register/react'

const OGNI_ORA = 60 * 60 * 1000

/**
 * Registra il service worker (ciò che rende l'app installabile e usabile
 * offline) e, quando è pubblicata una nuova versione, chiede se aggiornare.
 */
export function AggiornamentoApp() {
  const {
    needRefresh: [daAggiornare],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registrazione) {
      // Controlla gli aggiornamenti ogni ora (l'app può restare aperta a lungo)
      if (registrazione) setInterval(() => void registrazione.update(), OGNI_ORA)
    },
  })

  useEffect(() => {
    if (!daAggiornare) return
    toast('È disponibile una nuova versione', {
      id: 'aggiornamento',
      duration: Infinity,
      action: { label: 'Aggiorna', onClick: () => void updateServiceWorker(true) },
    })
  }, [daAggiornare, updateServiceWorker])

  return null
}
