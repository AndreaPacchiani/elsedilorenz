import { use } from 'react'
import { AuthContext } from './contesto'

/** Accesso a sessione, profilo e funzione "esci" da qualsiasi componente */
export function useAuth() {
  const stato = use(AuthContext)
  if (!stato) throw new Error('useAuth va usato dentro <AuthProvider>')
  return stato
}
