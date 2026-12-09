// Le pagine delle schede in basso: separate dal resto, ma scaricate subito
// dopo l'avvio (precaricaPagine), così passare da una scheda all'altra è
// immediato e funzionano anche offline.
export const pagine = {
  dashboard: () => import('../features/dashboard/Dashboard'),
  oggi: () => import('../features/dipendenti/Oggi'),
  calendario: () => import('../features/calendario/Calendario'),
  inventario: () => import('../features/inventario/Inventario'),
  articolo: () => import('../features/inventario/SchedaArticolo'),
  pezzo: () => import('../features/inventario/SchedaPezzo'),
  lavori: () => import('../features/lavori/Lavori'),
  lavoro: () => import('../features/lavori/SchedaLavoro'),
  scansiona: () => import('../features/scanner/Scansiona'),
  altro: () => import('../features/altro/Altro'),
}

/** Pagine che un dipendente non apre: non serve scaricarle sul suo telefono */
const SOLO_RESPONSABILI: (keyof typeof pagine)[] = ['dashboard', 'lavori']

/** Scarica in anticipo le pagine delle schede, quando il telefono è libero */
export function precaricaPagine(admin: boolean) {
  const via = () =>
    Object.entries(pagine).forEach(([nome, carica]) => {
      if (admin ? nome !== 'oggi' : !SOLO_RESPONSABILI.includes(nome as keyof typeof pagine)) void carica().catch(() => {})
    })
  if ('requestIdleCallback' in window) window.requestIdleCallback(via, { timeout: 3000 })
  else setTimeout(via, 1500)
}
