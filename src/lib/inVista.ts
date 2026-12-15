/**
 * Da mettere come «ref» ai moduli che si aprono dentro la pagina: spesso il
 * pulsante è in fondo allo schermo e il modulo compariva sotto, non visto.
 */
export function inVista(e: HTMLElement | null) {
  if (e) requestAnimationFrame(() => e.scrollIntoView({ block: 'center', behavior: 'smooth' }))
}
