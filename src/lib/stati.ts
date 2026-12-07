/**
 * Etichette e colori degli stati, uguali in tutta l'app:
 * verde = disponibile, blu = impegnato, arancione = fuori,
 * rosso = guasto/ritardo/perso, grigio = dismesso.
 */

export type ColoreStato = 'disponibile' | 'impegnato' | 'fuori' | 'guasto' | 'dismesso'

/** Classi Tailwind per i "badge" colorati (scritte per intero, così Tailwind le trova) */
export const CLASSI_BADGE: Record<ColoreStato, string> = {
  disponibile: 'bg-disponibile/15 text-disponibile ring-disponibile/35',
  impegnato: 'bg-impegnato/15 text-impegnato ring-impegnato/35',
  fuori: 'bg-fuori/15 text-fuori ring-fuori/35',
  guasto: 'bg-guasto/15 text-guasto ring-guasto/35',
  dismesso: 'bg-dismesso/15 text-dismesso ring-dismesso/35',
}

/** Stato di un singolo pezzo ("impegnato" è calcolato, non salvato) */
export type StatoPezzo = 'disponibile' | 'impegnato' | 'fuori' | 'manutenzione' | 'perso' | 'dismesso'

export const STATI_PEZZO: Record<StatoPezzo, { etichetta: string; colore: ColoreStato }> = {
  disponibile: { etichetta: 'Disponibile', colore: 'disponibile' },
  impegnato: { etichetta: 'Impegnato', colore: 'impegnato' },
  fuori: { etichetta: 'Fuori', colore: 'fuori' },
  manutenzione: { etichetta: 'In manutenzione', colore: 'guasto' },
  perso: { etichetta: 'Perso', colore: 'guasto' },
  dismesso: { etichetta: 'Dismesso', colore: 'dismesso' },
}

export type StatoLavoro = 'opzione' | 'confermato' | 'fuori' | 'rientrato' | 'chiuso' | 'annullato'

export const STATI_LAVORO: Record<
  StatoLavoro,
  { etichetta: string; colore: ColoreStato; tratteggiato?: boolean }
> = {
  // L'opzione è una prenotazione provvisoria: blu, ma solo bordo tratteggiato
  opzione: { etichetta: 'Opzione', colore: 'impegnato', tratteggiato: true },
  confermato: { etichetta: 'Confermato', colore: 'impegnato' },
  fuori: { etichetta: 'Materiale fuori', colore: 'fuori' },
  rientrato: { etichetta: 'Rientrato', colore: 'disponibile' },
  chiuso: { etichetta: 'Chiuso', colore: 'dismesso' },
  annullato: { etichetta: 'Annullato', colore: 'dismesso' },
}
