/**
 * Formati italiani usati in tutta l'app:
 * date gg/mm/aaaa, orari 24h, euro con la virgola decimale.
 * Il fuso orario è sempre quello italiano, anche se il telefono è all'estero.
 */
const FUSO = 'Europe/Rome'

const fmtData = new Intl.DateTimeFormat('it-IT', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: FUSO,
})
const fmtOra = new Intl.DateTimeFormat('it-IT', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: FUSO,
})
const fmtGiornoEsteso = new Intl.DateTimeFormat('it-IT', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: FUSO,
})
const fmtEuro = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' })
const fmtNumero = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2 })

type DataLike = Date | string | number | null | undefined

function aData(valore: DataLike): Date | null {
  if (valore === null || valore === undefined || valore === '') return null
  const d = valore instanceof Date ? valore : new Date(valore)
  return Number.isNaN(d.getTime()) ? null : d
}

/** 07/12/2026 */
export function formatData(valore: DataLike): string {
  const d = aData(valore)
  return d ? fmtData.format(d) : '—'
}

/** 08:30 */
export function formatOra(valore: DataLike): string {
  const d = aData(valore)
  return d ? fmtOra.format(d) : '—'
}

/** 07/12/2026 08:30 */
export function formatDataOra(valore: DataLike): string {
  const d = aData(valore)
  return d ? `${fmtData.format(d)} ${fmtOra.format(d)}` : '—'
}

/** lunedì 7 dicembre */
export function formatGiornoEsteso(valore: DataLike): string {
  const d = aData(valore)
  return d ? fmtGiornoEsteso.format(d) : '—'
}

/** 1.234,50 € */
export function formatEuro(valore: number | null | undefined): string {
  return valore === null || valore === undefined ? '—' : fmtEuro.format(valore)
}

/** 1.234,5 */
export function formatNumero(valore: number | null | undefined): string {
  return valore === null || valore === undefined ? '—' : fmtNumero.format(valore)
}

/** «1 pezzo», «5 pezzi» */
export function contati(n: number, uno: string, tanti: string): string {
  return `${formatNumero(n)} ${n === 1 ? uno : tanti}`
}
