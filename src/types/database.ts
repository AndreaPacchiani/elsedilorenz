/**
 * Tipi delle tabelle del database, scritti a mano seguendo
 * supabase/migrations/0001_schema_iniziale.sql.
 * Contengono solo le colonne che l'app legge.
 */

export type RuoloUtente = 'admin' | 'tecnico'

export interface Profilo {
  id: string
  nome: string
  /** admin = responsabile, tecnico = dipendente (0009) */
  ruolo: RuoloUtente
  attivo: boolean
  /** nome utente per il login dei dipendenti; null per chi entra con l'email */
  username: string | null
  telefono: string | null
  created_at: string
}

export type TipoArticolo = 'serializzato' | 'quantita'

/** Stato FISICO salvato nel database ("impegnato" è calcolato a parte) */
export type StatoPezzoDb = 'disponibile' | 'fuori' | 'manutenzione' | 'perso' | 'dismesso'

export interface Categoria {
  id: string
  nome: string
  prefisso: string
  ordine: number
}

export interface Ubicazione {
  id: string
  nome: string
  ordine: number
}

export interface Pezzo {
  id: string
  articolo_id: string
  codice: string
  numero_serie: string | null
  data_acquisto: string | null
  stato: StatoPezzoDb
  note: string | null
  ubicazione: Pick<Ubicazione, 'id' | 'nome'> | null
}

export interface Articolo {
  id: string
  tipo: TipoArticolo
  nome: string
  marca: string | null
  modello: string | null
  codice_interno: string
  peso_kg: number | null
  valore_eur: number | null
  prezzo_giorno_eur: number | null
  quantita_totale: number
  /** percorso nel bucket "foto" oppure link https a un'immagine online */
  foto_path: string | null
  note: string | null
  created_at: string
  categoria: Categoria
  ubicazione: Pick<Ubicazione, 'id' | 'nome'> | null
}

export type TipoMovimento =
  | 'carico'
  | 'uscita'
  | 'annullo_uscita'
  | 'rientro_ok'
  | 'rientro_danneggiato'
  | 'mancante'
  | 'ritrovato'
  | 'perso'
  | 'guasto'
  | 'riparato'
  | 'dismesso'
  | 'rettifica'

export interface Movimento {
  id: number
  tipo: TipoMovimento
  quantita: number
  note: string | null
  created_at: string
  pezzo: Pick<Pezzo, 'id' | 'codice'> | null
  utente: Pick<Profilo, 'nome'> | null
}

// ---------------------------------------------------------------------
// Step 3: clienti, lavori, preventivi (0001 + 0003_lavori_preventivi.sql)
// ---------------------------------------------------------------------

export interface Anagrafica {
  id: string
  ragione_sociale: string
  is_cliente: boolean
  is_fornitore: boolean
  referente: string | null
  telefono: string | null
  email: string | null
  partita_iva: string | null
  codice_fiscale: string | null
  indirizzo: string | null
  note: string | null
  created_at: string
}

export type StatoLavoroDb = 'opzione' | 'confermato' | 'fuori' | 'rientrato' | 'chiuso' | 'annullato'

export interface Lavoro {
  id: string
  numero: number
  nome: string
  luogo: string | null
  referente: string | null
  referente_telefono: string | null
  data_uscita: string
  data_evento: string | null
  data_evento_fine: string | null
  data_rientro_prevista: string
  stato: StatoLavoroDb
  note: string | null
  created_at: string
  cliente: Pick<Anagrafica, 'id' | 'ragione_sociale'> | null
}

export interface LavoroRiga {
  id: string
  articolo_id: string
  quantita: number
  qta_caricata: number
  /** true = sovrapprenotazione accettata ("Aggiungi comunque") */
  forzata: boolean
  note: string | null
  ordine: number
}

export type StatoPreventivo = 'bozza' | 'inviato' | 'accettato' | 'rifiutato'

export interface PreventivoRiga {
  id: string
  articolo_id: string | null
  descrizione: string
  quantita: number
  prezzo_giorno: number
  ordine: number
}

export interface Preventivo {
  id: string
  anno: number
  numero: number
  lavoro_id: string
  cliente_id: string | null
  data: string
  valido_fino: string | null
  giorni: number
  coefficiente: number
  sconto_percentuale: number
  /** Il prezzo deciso a mano (imponibile): se c'è sostituisce quello calcolato */
  prezzo_finale: number | null
  iva_percentuale: number
  stato: StatoPreventivo
  note: string | null
  condizioni: string | null
  created_at: string
  righe: PreventivoRiga[]
}

export interface Impostazioni {
  ragione_sociale: string
  indirizzo: string | null
  partita_iva: string | null
  codice_fiscale: string | null
  telefono: string | null
  email: string | null
  sito: string | null
  iban: string | null
  logo_path: string | null
  iva_percentuale: number
  validita_giorni: number
  condizioni: string | null
  /** 7 valori: noleggio di 1, 2, … 7 giorni */
  coefficienti: number[]
  coeff_giorno_extra: number
}

// ---------------------------------------------------------------------
// Step 5: manutenzione (0001 + 0005_manutenzione.sql)
// ---------------------------------------------------------------------

export type StatoManutenzione = 'aperta' | 'in_riparazione' | 'chiusa'
export type EsitoManutenzione = 'riparato' | 'non_riparabile' | 'nessun_guasto'
export type TipoRiparatore = 'interno' | 'esterno'

export interface Manutenzione {
  id: string
  articolo_id: string
  pezzo_id: string | null
  quantita: number
  lavoro_id: string | null
  problema: string
  segnalato_at: string
  stato: StatoManutenzione
  riparatore_tipo: TipoRiparatore | null
  riparatore_nome: string | null
  laboratorio_id: string | null
  costo_eur: number | null
  esito: EsitoManutenzione | null
  chiuso_at: string | null
  note: string | null
  articolo: Pick<Articolo, 'id' | 'nome' | 'codice_interno' | 'tipo' | 'marca' | 'modello' | 'foto_path'>
  pezzo: Pick<Pezzo, 'id' | 'codice'> | null
  lavoro: Pick<Lavoro, 'id' | 'numero' | 'nome'> | null
  laboratorio: Pick<Anagrafica, 'id' | 'ragione_sociale' | 'telefono'> | null
  segnalatore: Pick<Profilo, 'nome'> | null
}

// ---------------------------------------------------------------------
// Step 6: uscita e rientro (0001 + 0006_uscita_rientro.sql)
// ---------------------------------------------------------------------

export type StatoPezzoLavoro =
  | 'da_caricare'
  | 'caricato'
  | 'rientrato_ok'
  | 'rientrato_danneggiato'
  | 'mancante'
  | 'ritrovato'
  | 'perso'

/** Contatori di uscita e rientro di una riga (articoli a quantità) */
export interface ContatoriRiga {
  qta_caricata: number
  qta_rientrata_ok: number
  qta_danneggiata: number
  qta_mancante: number
  qta_ritrovata: number
  qta_persa: number
}

/** Un pezzo serializzato uscito (o da caricare) con un lavoro */
export interface LavoroPezzo {
  id: string
  riga_id: string
  articolo_id: string
  pezzo_id: string
  stato: StatoPezzoLavoro
  caricato_at: string | null
  rientrato_at: string | null
  pezzo: Pick<Pezzo, 'id' | 'codice' | 'numero_serie'>
}

export interface VoceVerbale {
  articolo: string
  codice: string | null
  quantita: number
  problema?: string
  manutenzione_id?: string
}

/** Verbale della chiusura di un rientro */
export interface ControlloRientro {
  id: string
  lavoro_id: string
  chiuso_at: string
  esito: 'completo' | 'mancanti' | 'persi'
  rientrati: number
  usciti: number
  mancanti: VoceVerbale[]
  danni: VoceVerbale[]
  controllori: string[]
  chiusore: Pick<Profilo, 'nome'> | null
}

// ---------------------------------------------------------------------
// Step 7: sub-noleggi (0001 + 0007_subnoleggi.sql)
// ---------------------------------------------------------------------

export type StatoSubnoleggio = 'prenotato' | 'ritirato' | 'riconsegnato' | 'annullato'

export interface SubnoleggioRiga {
  id: string
  /** collegata al nostro catalogo: conta nella disponibilità */
  articolo_id: string | null
  /** obbligatoria se non è a catalogo (es. "Ledwall 4×3") */
  descrizione: string | null
  quantita: number
  note: string | null
  articolo: Pick<Articolo, 'id' | 'nome' | 'codice_interno' | 'tipo'> | null
}

export interface Subnoleggio {
  id: string
  fornitore_id: string
  lavoro_id: string | null
  data_ritiro: string
  data_riconsegna: string
  stato: StatoSubnoleggio
  costo_eur: number | null
  ritirato_at: string | null
  riconsegnato_at: string | null
  note: string | null
  created_at: string
  fornitore: Pick<Anagrafica, 'id' | 'ragione_sociale' | 'telefono'>
  lavoro: Pick<Lavoro, 'id' | 'numero' | 'nome' | 'stato' | 'data_uscita' | 'data_rientro_prevista'> | null
  righe: SubnoleggioRiga[]
}

// ---------------------------------------------------------------------
// Dipendenti e furgoni (0009)
// ---------------------------------------------------------------------

/** Un dipendente nella squadra di un lavoro, con il suo compenso */
export interface Assegnazione {
  id: string
  lavoro_id: string
  profilo_id: string
  mansione: string | null
  compenso_eur: number | null
  /** null = compenso ancora da pagare */
  pagato_at: string | null
  note: string | null
  created_at: string
}

/** Nome e mansione dei colleghi (senza compensi): squadra_lavoro() */
export interface MembroSquadra {
  profilo_id: string
  nome: string
  telefono: string | null
  mansione: string | null
}

export interface Furgone {
  id: string
  nome: string
  targa: string | null
  note: string | null
  scadenza_assicurazione: string | null
  scadenza_revisione: string | null
  scadenza_bollo: string | null
  archiviato_at: string | null
  created_at: string
}

export interface LavoroFurgone {
  id: string
  lavoro_id: string
  furgone_id: string
  autista_id: string | null
  note: string | null
}
