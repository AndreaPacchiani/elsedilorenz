import type { Session } from '@supabase/supabase-js'
import { useQuery } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { svuotaCache } from '../../lib/queryClient'
import { supabase } from '../../lib/supabase'
import type { Profilo } from '../../types/database'
import { AuthContext, type StatoAuth } from './contesto'

/** Testo leggibile di un errore di Supabase (che non è sempre un Error) */
function descriviErrore(errore: unknown): string {
  if (errore && typeof errore === 'object') {
    const e = errore as { code?: string; message?: string }
    return [e.code, e.message].filter(Boolean).join(' ') || 'Errore sconosciuto'
  }
  return String(errore)
}

/** Tiene traccia di chi è collegato e del suo profilo */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [sessione, setSessione] = useState<Session | null>(null)
  const [caricamento, setCaricamento] = useState(true)

  useEffect(() => {
    // Sessione salvata sul telefono (funziona anche offline)
    supabase.auth.getSession().then(({ data }) => {
      setSessione(data.session)
      setCaricamento(false)
    })

    // Login, logout, rinnovo automatico della sessione
    const { data } = supabase.auth.onAuthStateChange((_evento, nuovaSessione) => {
      setSessione(nuovaSessione)
      setCaricamento(false)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const idUtente = sessione?.user.id

  // Il profilo è visibile solo agli utenti ATTIVI (regola nel database):
  // se torna vuoto, l'account è stato disattivato.
  const queryProfilo = useQuery({
    queryKey: ['profilo', idUtente],
    enabled: Boolean(idUtente),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profili')
        .select('id, nome, ruolo, attivo, username, telefono, created_at')
        .eq('id', idUtente!)
        .maybeSingle()
      if (error) throw error
      return data as Profilo | null
    },
  })

  const esci = useCallback(async () => {
    await supabase.auth.signOut()
    await svuotaCache() // nessun dato resta sul telefono dopo l'uscita
  }, [])

  // Se la sessione finisce in altro modo (scaduta, password cambiata altrove)
  // si cancellano comunque i dati salvati
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((evento) => {
      if (evento === 'SIGNED_OUT') void svuotaCache()
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const valore = useMemo<StatoAuth>(
    () => ({
      caricamento,
      sessione,
      profilo: queryProfilo.data ?? null,
      admin: queryProfilo.data?.ruolo === 'admin' && queryProfilo.data.attivo,
      profiloInArrivo: Boolean(idUtente) && queryProfilo.isPending,
      accountDisattivato: queryProfilo.isSuccess && queryProfilo.data === null,
      erroreProfilo: queryProfilo.error ? descriviErrore(queryProfilo.error) : null,
      riprovaProfilo: () => void queryProfilo.refetch(),
      esci,
    }),
    [caricamento, sessione, queryProfilo, esci, idUtente],
  )

  return <AuthContext value={valore}>{children}</AuthContext>
}
