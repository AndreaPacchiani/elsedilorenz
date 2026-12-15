/**
 * Etichette e colori degli stati, uguali in tutta l'app:
 * verde = disponibile, blu = impegnato, arancione = fuori,
 * rosso = guasto/ritardo/perso, grigio = dismesso.
 */

export type ColoreStato = 'disponibile' | 'impegnato' | 'fuori' | 'guasto' | 'dismesso'

/** Classi Tailwind per i "badge" colorati (scritte per intero, così Tailwind le trova) */
export const CLASSI_BADGE: Record<ColoreStato, string> = {
  disponibile: 'bg-disponibile/10 text-disponibile',
  impegnato: 'bg-impegnato/10 text-impegnato',
  fuori: 'bg-fuori/10 text-fuori',
  guasto: 'bg-guasto/10 text-guasto',
  dismesso: 'bg-dismesso/10 text-dismesso',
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

/**
 * Passaggi di stato che si possono fare a mano (gli altri li fanno uscita e
 * rientro, step 6). Uguali a quelli di cambia_stato_lavoro nel database.
 */
export const PASSAGGI_LAVORO: Record<StatoLavoro, { a: StatoLavoro; etichetta: string; pericolo?: boolean }[]> = {
  opzione: [
    { a: 'confermato', etichetta: 'Conferma' },
    { a: 'annullato', etichetta: 'Annulla', pericolo: true },
  ],
  confermato: [
    { a: 'chiuso', etichetta: 'Chiudi lavoro' },
    { a: 'opzione', etichetta: 'Rimetti in opzione' },
    { a: 'annullato', etichetta: 'Annulla', pericolo: true },
  ],
  fuori: [],
  rientrato: [{ a: 'chiuso', etichetta: 'Chiudi lavoro' }],
  chiuso: [{ a: 'confermato', etichetta: 'Riapri' }],
  annullato: [{ a: 'opzione', etichetta: 'Ripristina come opzione' }],
}

export type StatoPreventivo = 'bozza' | 'inviato' | 'accettato' | 'rifiutato'

export const STATI_PREVENTIVO: Record<StatoPreventivo, { etichetta: string; colore: ColoreStato }> = {
  bozza: { etichetta: 'Bozza', colore: 'dismesso' },
  inviato: { etichetta: 'Inviato', colore: 'impegnato' },
  accettato: { etichetta: 'Accettato', colore: 'disponibile' },
  rifiutato: { etichetta: 'Rifiutato', colore: 'guasto' },
}

export type StatoManutenzione = 'aperta' | 'in_riparazione' | 'chiusa'

export const STATI_MANUTENZIONE: Record<StatoManutenzione, { etichetta: string; colore: ColoreStato }> = {
  aperta: { etichetta: 'Da riparare', colore: 'guasto' },
  in_riparazione: { etichetta: 'In riparazione', colore: 'fuori' },
  chiusa: { etichetta: 'Chiusa', colore: 'dismesso' },
}

export type EsitoManutenzione = 'riparato' | 'non_riparabile' | 'nessun_guasto'

export const ESITI_MANUTENZIONE: Record<EsitoManutenzione, { etichetta: string; spiegazione: string; colore: ColoreStato }> = {
  riparato: { etichetta: 'Riparato', spiegazione: 'Torna disponibile', colore: 'disponibile' },
  nessun_guasto: { etichetta: 'Nessun guasto', spiegazione: 'Torna disponibile', colore: 'disponibile' },
  non_riparabile: { etichetta: 'Non riparabile', spiegazione: 'Esce dall\'inventario (dismesso)', colore: 'dismesso' },
}

export type StatoSub = 'prenotato' | 'ritirato' | 'riconsegnato' | 'annullato'

/** Sub-noleggi: prenotato (blu tratteggiato, come le opzioni), ritirato = da noi (arancione), riconsegnato (verde) */
export const STATI_SUBNOLEGGIO: Record<StatoSub, { etichetta: string; colore: ColoreStato; tratteggiato?: boolean }> = {
  prenotato: { etichetta: 'Prenotato', colore: 'impegnato', tratteggiato: true },
  ritirato: { etichetta: 'Ritirato', colore: 'fuori' },
  riconsegnato: { etichetta: 'Riconsegnato', colore: 'disponibile' },
  annullato: { etichetta: 'Annullato', colore: 'dismesso' },
}

/** Passaggi possibili (uguali a cambia_stato_subnoleggio nel database) */
export const PASSAGGI_SUBNOLEGGIO: Record<StatoSub, { a: StatoSub; etichetta: string; principale?: boolean; pericolo?: boolean }[]> = {
  prenotato: [
    { a: 'ritirato', etichetta: 'Segna ritirato', principale: true },
    { a: 'annullato', etichetta: 'Annulla sub-noleggio', pericolo: true },
  ],
  ritirato: [
    { a: 'riconsegnato', etichetta: 'Segna riconsegnato', principale: true },
    { a: 'prenotato', etichetta: 'Non ancora ritirato' },
  ],
  riconsegnato: [{ a: 'ritirato', etichetta: 'Non ancora riconsegnato' }],
  annullato: [{ a: 'prenotato', etichetta: 'Riapri' }],
}
