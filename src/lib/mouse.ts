/** Computer con mouse: cambiano le parole («clicca», tasto destro) e la fotocamera parte spenta */
export const colMouse = typeof matchMedia !== 'undefined' && matchMedia('(hover: hover) and (pointer: fine)').matches

/**
 * Le istruzioni sono scritte per il dito («Tocca…»): col mouse diventano
 * «Clicca…», e i gesti a due dita il loro equivalente.
 */
export function conMouse(testo: string): string {
  if (!colMouse) return testo
  return testo
    .replace(/Due dita per spostare il foglio/g, 'Tieni premuto il tasto destro per spostare il foglio')
    .replace(/\bToccando\b/g, 'Cliccando')
    .replace(/\btoccando\b/g, 'cliccando')
    .replace(/\bTocca\b/g, 'Clicca')
    .replace(/\btocca\b/g, 'clicca')
    .replace(/\bTocco\b/g, 'Clic')
    .replace(/\btoccare\b/g, 'cliccare')
    .replace(/\btocchi\b/g, 'clicchi')
}
