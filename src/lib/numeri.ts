/**
 * Numeri scritti dall'utente, all'italiana.
 * "12,5" o "12.5" → 12.5 ; "1.250,50" → 1250.5 ; vuoto → null ; non valido → NaN
 */
export function leggiNumero(testo: string): number | null {
  let t = testo.trim().replace(/[\s€%]/g, '')
  if (!t) return null
  // con la virgola, i punti sono separatori delle migliaia
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.')
  return Number(t)
}

/** 12.5 → "12,5" per mostrarlo nei campi */
export function testoNumero(n: number | null | undefined): string {
  return n === null || n === undefined ? '' : String(n).replace('.', ',')
}

/** Arrotonda ai centesimi (evita 0.1 + 0.2 = 0.30000000000000004) */
export function centesimi(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}
