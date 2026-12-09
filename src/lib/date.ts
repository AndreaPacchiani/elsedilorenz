/**
 * Date per i campi <input type="date"> e <input type="datetime-local">,
 * che lavorano nell'ora locale del telefono.
 */

const due = (n: number) => String(n).padStart(2, '0')

/** Date → "2026-12-09" (giorno locale) */
export function aInputData(d: Date): string {
  return `${d.getFullYear()}-${due(d.getMonth() + 1)}-${due(d.getDate())}`
}

/** ISO del database → "2026-12-09T08:30" per datetime-local */
export function aInputDataOra(valore: string | Date | null | undefined): string {
  if (!valore) return ''
  const d = new Date(valore)
  if (Number.isNaN(d.getTime())) return ''
  return `${aInputData(d)}T${due(d.getHours())}:${due(d.getMinutes())}`
}

/** "2026-12-09T08:30" (ora locale) → ISO per il database */
export function daInputDataOra(valore: string): string | null {
  if (!valore) return null
  const d = new Date(valore)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

/** Mezzanotte locale del giorno indicato */
export function inizioGiorno(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

/**
 * Giorni di noleggio: giorni di calendario tra uscita e rientro.
 * Esce venerdì e rientra lunedì = 3 giorni. Minimo 1.
 */
export function giorniNoleggio(uscita: string | Date, rientro: string | Date): number {
  const a = inizioGiorno(new Date(uscita)).getTime()
  const b = inizioGiorno(new Date(rientro)).getTime()
  return Math.max(1, Math.round((b - a) / 86_400_000))
}

/** Chiave del mese "2026-12" (ora locale) */
export function chiaveMese(d: Date): string {
  return `${d.getFullYear()}-${due(d.getMonth() + 1)}`
}

const fmtMese = new Intl.DateTimeFormat('it-IT', { month: 'long', year: 'numeric' })
const fmtMeseBreve = new Intl.DateTimeFormat('it-IT', { month: 'short' })

/** "2026-12" → "Dicembre 2026" */
export function nomeMese(chiave: string): string {
  const [a, m] = chiave.split('-').map(Number)
  const t = fmtMese.format(new Date(a, m - 1, 1))
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/** "2026-12" → "dic" */
export function nomeMeseBreve(chiave: string): string {
  const [a, m] = chiave.split('-').map(Number)
  return fmtMeseBreve.format(new Date(a, m - 1, 1)).replace('.', '')
}
