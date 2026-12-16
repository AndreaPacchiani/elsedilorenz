import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ConflittoRevisione, chiaviPlanimetrie, salvaPlanimetria, type Planimetria } from './dati'
import { apriDocumento } from './americane/converti'
import { leggiDocumento, type Documento } from './modello'

/**
 * Salvataggio automatico dell'editor.
 * - Ogni modifica finisce subito in una bozza sul dispositivo (localStorage):
 *   se manca la rete o si chiude l'app, non si perde niente.
 * - Dopo poco più di un secondo senza modifiche si salva nel database,
 *   solo se lì c'è ancora la revisione letta (altrimenti: conflitto).
 */

export type StatoSalvataggio = 'salvato' | 'modifiche' | 'salvataggio' | 'offline' | 'errore' | 'conflitto'

const ATTESA_MS = 1200
const chiaveBozza = (id: string) => `planimetria-bozza:${id}`

export type Bozza = { revisione: number; nome: string; documento: Documento; quando: number }

export function leggiBozza(id: string): Bozza | null {
  try {
    const testo = localStorage.getItem(chiaveBozza(id))
    if (!testo) return null
    const b = JSON.parse(testo) as Partial<Bozza>
    if (typeof b.revisione !== 'number' || typeof b.nome !== 'string') return null
    return { revisione: b.revisione, nome: b.nome, documento: apriDocumento(b.documento), quando: Number(b.quando) || 0 }
  } catch {
    return null
  }
}

function scriviBozza(id: string, b: Bozza) {
  try {
    localStorage.setItem(chiaveBozza(id), JSON.stringify(b))
  } catch {
    /* memoria piena: resta solo il salvataggio nel database */
  }
}

export function cancellaBozza(id: string) {
  try {
    localStorage.removeItem(chiaveBozza(id))
  } catch {
    /* niente */
  }
}

type Contenuto = { documento: Documento; nome: string }

export function useSalvataggio(p: Planimetria, contenuto: Contenuto, attivo: boolean, revisioneIniziale: number) {
  const queryClient = useQueryClient()
  const [stato, setStato] = useState<StatoSalvataggio>('salvato')
  const revisione = useRef(revisioneIniziale)
  const salvato = useRef<Contenuto>({ documento: p.documento, nome: p.nome })
  const attuale = useRef(contenuto)
  const inCorso = useRef<Promise<void> | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const bloccato = useRef(false) // dopo un conflitto non si riprova da soli

  useEffect(() => {
    attuale.current = contenuto
  })

  const modificato = () => attuale.current.documento !== salvato.current.documento || attuale.current.nome !== salvato.current.nome

  const salva = useCallback(async function salvaOra(): Promise<void> {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    if (inCorso.current) {
      await inCorso.current
      return salvaOra()
    }
    if (bloccato.current) return
    if (!modificato()) {
      // es. tornati con «Annulla» a quello che c'è nel database
      setStato('salvato')
      return
    }
    if (!navigator.onLine) {
      setStato('offline')
      return
    }
    const da = attuale.current
    setStato('salvataggio')
    const lavoro = (async () => {
      try {
        revisione.current = await salvaPlanimetria(p.id, revisione.current, { documento: da.documento, nome: da.nome })
        salvato.current = da
        queryClient.setQueryData<Planimetria>(chiaviPlanimetrie.dettaglio(p.id), (v) =>
          v ? { ...v, documento: da.documento, nome: da.nome, revisione: revisione.current } : v,
        )
        if (modificato()) {
          // modifiche arrivate durante il salvataggio: la bozza riparte dalla revisione nuova
          // (altrimenti, chiudendo l'app adesso, al ritorno sembrerebbe un conflitto con un altro dispositivo)
          const ora = attuale.current
          scriviBozza(p.id, { revisione: revisione.current, nome: ora.nome, documento: ora.documento, quando: Date.now() })
          setStato('modifiche')
        } else {
          cancellaBozza(p.id)
          setStato('salvato')
        }
      } catch (e) {
        if (e instanceof ConflittoRevisione) {
          bloccato.current = true
          setStato('conflitto')
        } else setStato(navigator.onLine ? 'errore' : 'offline')
      }
    })()
    inCorso.current = lavoro
    await lavoro
    inCorso.current = null
    // arrivate altre modifiche durante il salvataggio
    if (!bloccato.current && modificato() && navigator.onLine) timer.current = setTimeout(() => void salvaOra(), ATTESA_MS)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.id, queryClient])

  // Ogni modifica: bozza subito, database dopo una pausa
  useEffect(() => {
    if (!attivo) return
    if (modificato()) {
      scriviBozza(p.id, { revisione: revisione.current, nome: contenuto.nome, documento: contenuto.documento, quando: Date.now() })
      if (bloccato.current) return
      setStato((s) => (s === 'salvataggio' ? s : 'modifiche'))
    } else {
      // tornati (con «Annulla») a quello che c'è nel database: niente bozza; il giro qui sotto rimette «Salvato»
      cancellaBozza(p.id)
    }
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => void salva(), ATTESA_MS)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contenuto.documento, contenuto.nome, attivo])

  // Torna la rete: si riprova
  useEffect(() => {
    if (!attivo) return
    const riprova = () => void salva()
    window.addEventListener('online', riprova)
    return () => window.removeEventListener('online', riprova)
  }, [attivo, salva])

  // Uscendo dall'editor si salva subito quello che manca
  useEffect(() => {
    if (!attivo) return
    const avviso = (e: BeforeUnloadEvent) => {
      if (modificato() && !bloccato.current) {
        void salva()
        e.preventDefault()
      }
    }
    window.addEventListener('beforeunload', avviso)
    return () => {
      window.removeEventListener('beforeunload', avviso)
      if (timer.current) clearTimeout(timer.current)
      void salva().finally(() => queryClient.invalidateQueries({ queryKey: chiaviPlanimetrie.lavoro(p.lavoro_id) }))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attivo])

  /**
   * Operazione che scrive nel database con la revisione attuale (es. cambio
   * dello sfondo): aspetta il salvataggio in corso e aggiorna la revisione.
   */
  const conRevisione = useCallback(
    async (fn: (rev: number) => Promise<number>, dopo: Contenuto) => {
      if (timer.current) clearTimeout(timer.current)
      if (inCorso.current) await inCorso.current
      revisione.current = await fn(revisione.current)
      salvato.current = dopo
      setStato(modificato() ? 'modifiche' : 'salvato')
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  /** Conflitto: si tiene la propria versione e si sovrascrive quella del database */
  const sovrascrivi = useCallback(
    async (revisioneDb: number) => {
      revisione.current = revisioneDb
      bloccato.current = false
      salvato.current = { documento: leggiDocumento({}), nome: '' } // forza il salvataggio
      await salva()
    },
    [salva],
  )

  return { stato, salva, conRevisione, sovrascrivi }
}
