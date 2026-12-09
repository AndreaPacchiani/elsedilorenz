import { useEffect, useRef } from 'react'
import { useBlocker } from 'react-router'

/**
 * Chiede conferma prima di lasciare una pagina con modifiche non salvate
 * (freccia indietro, barra in basso, gesto "indietro" del telefono).
 * Dopo un salvataggio riuscito chiamare `consenti()` prima di navigare.
 */
export function useConfermaUscita(modificato: boolean, domanda = 'Uscire senza salvare le modifiche?') {
  const daSalvare = useRef(modificato)
  const consentito = useRef(false)
  useEffect(() => {
    daSalvare.current = modificato
  }, [modificato])

  const blocco = useBlocker(() => daSalvare.current && !consentito.current)
  useEffect(() => {
    if (blocco.state !== 'blocked') return
    if (window.confirm(domanda)) blocco.proceed()
    else blocco.reset()
  }, [blocco, domanda])

  return {
    consenti: () => {
      consentito.current = true
    },
  }
}
