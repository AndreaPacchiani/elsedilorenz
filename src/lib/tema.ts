import { useSyncExternalStore } from 'react'

/**
 * Tema dell'app: scuro (predefinito, si lavora spesso al buio) o chiaro.
 * La scelta resta salvata sul telefono.
 */
export type Tema = 'scuro' | 'chiaro'

const CHIAVE = 'tema'
const COLORE_BARRA: Record<Tema, string> = { scuro: '#000000', chiaro: '#f2f2f7' }
const ascoltatori = new Set<() => void>()

function temaAttuale(): Tema {
  return document.documentElement.dataset.tema === 'chiaro' ? 'chiaro' : 'scuro'
}

export function impostaTema(tema: Tema) {
  document.documentElement.dataset.tema = tema
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COLORE_BARRA[tema])
  try {
    localStorage.setItem(CHIAVE, tema)
  } catch {
    // memoria non disponibile (es. navigazione privata): pazienza
  }
  ascoltatori.forEach((avvisa) => avvisa())
}

function iscriviti(avvisa: () => void) {
  ascoltatori.add(avvisa)
  return () => ascoltatori.delete(avvisa)
}

/** Restituisce il tema attuale e si aggiorna quando cambia */
export function useTema(): Tema {
  return useSyncExternalStore(iscriviti, temaAttuale, () => 'scuro')
}

// Allinea il colore della barra di sistema al tema salvato
impostaTema(temaAttuale())
