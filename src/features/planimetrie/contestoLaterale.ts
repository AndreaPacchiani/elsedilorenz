import type { LucideIcon } from 'lucide-react'
import { createContext, useContext } from 'react'

/**
 * Colonna dei pannelli dell'editor, come quella di Photoshop: a destra una
 * barra di icone (elemento scelto, allestimento, planimetria…); toccandone
 * una si apre il suo pannello a metà pagina. Sullo schermo largo il pannello
 * sta di lato e si allarga trascinandone il bordo; sul telefono in verticale
 * sale dal basso fino a metà (o a tutta pagina, trascinando la maniglia).
 *
 * Qui solo lo stato (niente React): chi è aperto, chi si vede, quanto è
 * grande. I pannelli ci si registrano montandosi e se ne tolgono smontandosi.
 */

/** Da questa larghezza (px) il pannello sta di lato; sotto sale dal basso */
export const AFFIANCATA_DA = 640
/** Larghezza della barra delle icone sullo schermo largo (px, margini compresi) */
const BINARIO = 84
/** Sul computer i nomi si leggono per intero (a 84 px «Allestimento» era tagliato) */
const BINARIO_GRANDE = 124
const SCHERMO_GRANDE = 1024
/** Quanto è larga la barra delle icone su questo schermo (px) */
export const binario = (s: Pick<StatoColonna, 'area'>) => (s.area.l >= SCHERMO_GRANDE ? BINARIO_GRANDE : BINARIO)
/** Larghezza della barra delle icone sul telefono (galleggia sul disegno) */
const BINARIO_TELEFONO = 60
/** Il pannello di lato non scende sotto questa larghezza (px) */
export const LARGHEZZA_MINIMA = 320
/** Il disegno resta visibile almeno per questa larghezza accanto al pannello (px) */
const DISEGNO_MINIMO = 120

export type PannelloAperto = {
  id: string
  etichetta: string
  icona?: LucideIcon
  /** l'elemento scelto: chiudendo un altro pannello si torna a lui */
  discreto?: boolean
  /** chiude il pannello (come la sua X) */
  esci: () => void
}

export type Altezza = 'meta' | 'piena'

export type StatoColonna = {
  /** pannelli aperti (montati), dal più vecchio al più nuovo */
  aperti: readonly PannelloAperto[]
  /** quello che si vede */
  attivo: string | null
  /** false = ridotta alla sola barra delle icone (i pannelli restano com'erano) */
  aperto: boolean
  /** l'ha ridotta l'utente: i pannelli «discreti» (l'elemento scelto) non la riaprono da soli */
  ridottaDaUtente: boolean
  /** larghezza del pannello di lato, in frazione della pagina */
  larghezza: number
  /** altezza del pannello sul telefono in verticale */
  altezza: Altezza
  /** misure della zona del disegno (px) */
  area: { l: number; h: number }
}

const CHIAVE = 'planimetria.colonna'

function letto(): Pick<StatoColonna, 'larghezza' | 'altezza'> {
  try {
    const v = JSON.parse(localStorage.getItem(CHIAVE) ?? 'null') as Partial<StatoColonna> | null
    return {
      larghezza: typeof v?.larghezza === 'number' && v.larghezza >= 0.2 && v.larghezza <= 0.8 ? v.larghezza : 0.5,
      altezza: v?.altezza === 'piena' ? 'piena' : 'meta',
    }
  } catch {
    return { larghezza: 0.5, altezza: 'meta' }
  }
}

/** true: telefono in verticale (il pannello sale dal basso) */
export const stretta = (s: Pick<StatoColonna, 'area'>) => s.area.l < AFFIANCATA_DA

/**
 * Larghezza in pixel del pannello di lato. «Metà pagina» è metà davvero:
 * pannello e barra delle icone insieme, così al disegno resta l'altra metà.
 */
export function larghezzaPannello(s: Pick<StatoColonna, 'area' | 'larghezza'>): number {
  const b = binario(s)
  const max = Math.max(LARGHEZZA_MINIMA, s.area.l - b - DISEGNO_MINIMO)
  return Math.round(Math.min(max, Math.max(LARGHEZZA_MINIMA, s.area.l * s.larghezza - b)))
}

/** Altezza in pixel del pannello sul telefono */
export function altezzaPannello(s: Pick<StatoColonna, 'area'>, a: Altezza): number {
  return Math.round(a === 'piena' ? Math.max(200, s.area.h - 52) : Math.max(180, s.area.h * 0.5))
}

/** Quanto disegno copre la colonna, a destra e in basso (px): il resto è libero */
export function spazioCoperto(s: StatoColonna): { destra: number; basso: number } {
  const visibile = s.aperto && s.attivo !== null
  if (stretta(s)) return visibile ? { destra: 0, basso: altezzaPannello(s, s.altezza) } : { destra: BINARIO_TELEFONO, basso: 0 }
  return { destra: binario(s) + (visibile ? larghezzaPannello(s) + 8 : 0), basso: 0 }
}

export type Colonna = ReturnType<typeof creaColonna>

export function creaColonna() {
  let s: StatoColonna = { ...letto(), aperti: [], attivo: null, aperto: false, ridottaDaUtente: false, area: { l: 0, h: 0 } }
  const ascoltatori = new Set<() => void>()
  const cambia = (n: Partial<StatoColonna>) => {
    s = { ...s, ...n }
    ascoltatori.forEach((f) => f())
  }
  const salva = () => {
    try {
      localStorage.setItem(CHIAVE, JSON.stringify({ larghezza: s.larghezza, altezza: s.altezza }))
    } catch {
      /* spazio pieno o navigazione privata: pazienza */
    }
  }
  /** copie dei pannelli appena chiusi, per farli uscire con l'animazione */
  let fantasma: ((nodo: HTMLElement, scorso: number) => void) | null = null

  return {
    get: () => s,
    ascolta(f: () => void) {
      ascoltatori.add(f)
      return () => {
        ascoltatori.delete(f)
      }
    },
    /**
     * Un pannello si apre: diventa quello che si vede. Un pannello «discreto»
     * (l'elemento scelto) non riapre la colonna se l'utente l'aveva ridotta.
     */
    registra(p: PannelloAperto, discreto: boolean) {
      const apri = !discreto || !s.ridottaDaUtente
      cambia({
        aperti: [...s.aperti.filter((x) => x.id !== p.id), { ...p, discreto }],
        attivo: p.id,
        aperto: apri || s.aperto,
        ridottaDaUtente: discreto ? s.ridottaDaUtente : false,
      })
    },
    aggiorna(id: string, n: Partial<Omit<PannelloAperto, 'id'>>) {
      if (!s.aperti.some((x) => x.id === id)) return
      cambia({ aperti: s.aperti.map((x) => (x.id === id ? { ...x, ...n } : x)) })
    },
    /**
     * Un pannello si chiude: si torna all'elemento scelto, se c'è; altrimenti
     * si chiude la colonna. (Prima tornava fuori l'ultimo pannello lasciato
     * aperto dietro: si sceglieva una luce e compariva «Planimetria».)
     */
    togli(id: string) {
      const aperti = s.aperti.filter((x) => x.id !== id)
      const attivo = s.attivo === id ? (aperti.find((x) => x.discreto)?.id ?? null) : s.attivo
      cambia({ aperti, attivo, aperto: attivo !== null && s.aperto })
    },
    /** Mostra un pannello già aperto (tocco sulla sua icona); se non è aperto non fa niente */
    mostra(id: string) {
      if (!s.aperti.some((x) => x.id === id)) return
      cambia({ attivo: id, aperto: true, ridottaDaUtente: false })
    },
    /** Si comincia a disegnare: la colonna si fa da parte (e si riapre da sola al prossimo elemento scelto) */
    faSpazio() {
      if (s.aperto) cambia({ aperto: false })
    },
    /** Riduce la colonna alla barra delle icone */
    riduci() {
      cambia({ aperto: false, ridottaDaUtente: true })
    },
    setLarghezza(f: number) {
      cambia({ larghezza: Math.min(0.8, Math.max(0.2, f)) })
      salva()
    },
    setAltezza(a: Altezza) {
      cambia({ altezza: a })
      salva()
    },
    setArea(area: { l: number; h: number }) {
      if (area.l === s.area.l && area.h === s.area.h) return
      cambia({ area })
    },
    /** la colonna riceve la copia di un pannello che si sta chiudendo */
    suFantasma(f: ((nodo: HTMLElement, scorso: number) => void) | null) {
      fantasma = f
    },
    fantasma(nodo: HTMLElement, scorso: number) {
      fantasma?.(nodo, scorso)
    },
  }
}

/**
 * La colonna dell'editor e il posto dove vanno i pannelli («slot», null =
 * niente colonna: i pannelli tornano fogli dal basso); «dentro» = siamo già
 * in un pannello.
 */
export const Laterale = createContext<{ slot: HTMLElement | null; colonna: Colonna | null; dentro: boolean }>({ slot: null, colonna: null, dentro: false })

/** true dentro la colonna: le schede non hanno bordo, altezza massima né X loro */
export const useDentroLaterale = () => useContext(Laterale).dentro
