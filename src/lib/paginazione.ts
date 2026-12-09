/**
 * Supabase (PostgREST) restituisce al massimo 1000 righe per richiesta: oltre
 * quel numero un elenco verrebbe troncato senza avvisi. Gli elenchi che
 * possono crescere si leggono quindi a blocchi da 1000 con .range(), finché
 * un blocco arriva incompleto.
 *
 * La query deve avere un ordine stabile (in fondo .order('id')), altrimenti
 * tra un blocco e l'altro una riga potrebbe saltare o ripetersi.
 */
export const BLOCCO = 1000

export async function tutte<T>(leggi: (da: number, a: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  const risultato: T[] = []
  for (let da = 0; ; da += BLOCCO) {
    const { data, error } = await leggi(da, da + BLOCCO - 1)
    if (error) throw error
    const blocco = (data ?? []) as T[]
    risultato.push(...blocco)
    if (blocco.length < BLOCCO) return risultato
  }
}
