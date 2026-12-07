# Scelte di progetto

Documento di riferimento per chi sviluppa l'app: decisioni prese, piano degli
step e cose da ricordare. Le istruzioni d'uso sono nel [README](../README.md).

## Piano degli step

| Step | Contenuto | Stato |
|---|---|---|
| 1 | Setup, login, PWA installabile, tab bar, tema scuro/chiaro | ✅ |
| 2 | Inventario: articoli, pezzi, foto, ricerca, QR, scanner, cache offline | |
| 3 | Clienti/fornitori + lavori (senza controllo disponibilità) | |
| 4 | Disponibilità per date con avvisi (rosso = conflitto sui confermati, arancione = solo con le opzioni) | |
| 5 | Manutenzione (lista "Da riparare", apertura/chiusura interventi) | |
| 6 | Uscita e rientro (scansione continua, rientro parziale, mancanti, aggiornamento in tempo reale) | |
| 7 | Sub-noleggi | |
| 8 | Dashboard | |
| 9 | Rifiniture, README completo | |

**Fase 2 (non ora):** kit, etichette QR stampabili, packing list PDF,
preventivi, calendario, export CSV/backup, ruoli admin/tecnico.

## Decisioni prese

- **Hosting Netlify** invece di Vercel: il piano gratuito Hobby di Vercel è
  riservato all'uso personale non commerciale.
- **Scanner**: libreria `barcode-detector` (ZXing in WebAssembly, usa il
  lettore nativo su Android). Compatibile anche con pistole barcode Bluetooth.
- **QR = codice semplice** (es. `AUD-0012-03`), non un URL: su iPhone un URL
  aprirebbe Safari invece dell'app installata, e il codice resta valido anche
  se cambia il dominio. La scansione trova anche il numero di serie.
- **Codici automatici**: articoli `PREFISSO-0001` (prefisso dalla categoria),
  pezzi `CODICEARTICOLO-01`. Si possono inserire codici già esistenti.
- **"Impegnato" è calcolato**, non salvato: pezzo in magazzino ma assegnato a
  un lavoro confermato. Lo stato salvato è solo quello fisico.
- **Disponibilità**: periodo = da `data_uscita` a `data_rientro_prevista`;
  calcolo sui picchi reali (non somma lavori che non si sovrappongono);
  un lavoro in ritardo tiene il materiale finché non rientra; i sub-noleggi
  collegati a un articolo aggiungono disponibilità solo nel loro periodo.
- **Clienti e fornitori in un'unica tabella** (`anagrafiche`) con due flag.
- **Stati e quantità cambiano solo tramite funzioni del database** (permessi
  per colonna), che scrivono sempre nello storico `movimenti` (sola lettura).
- **Archiviazione invece di eliminazione**: il database impedisce di eliminare
  ciò che ha una storia.
- **Utenti**: `profili.attivo = false` blocca subito un utente; `ruolo` è già
  presente per la fase 2.
- **Offline**: sola lettura. Il guscio dell'app è in cache (service worker);
  dallo step 2 i dati verranno salvati sul telefono (TanStack Query + IndexedDB).
  La ricerca nell'inventario avviene sul telefono (istantanea, anche offline).
- **Aggiornamenti dell'app**: `registerType: 'prompt'`: l'app chiede prima di
  aggiornarsi, così non si ricarica a metà di un carico.
- **Tab bar**: Dashboard · Inventario · [Scansiona al centro] · Lavori · Altro.
- **Colori**: verde disponibile, blu impegnato (opzione = blu tratteggiato),
  arancione fuori, rosso guasto/ritardo/perso, grigio dismesso. Colore
  principale dell'interfaccia: viola (non usato dagli stati). Definiti in
  `src/index.css` e `src/lib/stati.ts`.

## Domande ancora aperte (per ora valgono le scelte predefinite)

1. In magazzino c'è rete? Se no, uscita/rientro offline (con coda di invio)
   come step aggiuntivo dopo l'MVP.
2. "Impegnato" va bene come descritto sopra?
3. Esiste già un inventario in Excel da importare? Ci sono già etichette/codici
   sui pezzi?
4. Nome definitivo dell'app e logo (ora: "Magazzino", logo provvisorio in
   `public/logo.svg`; dopo averlo sostituito: `npm run icone`).

## Note tecniche

- Lo schema SQL è stato provato su PostgreSQL 16 con una simulazione minima di
  Supabase (ruoli `anon`/`authenticated`, `auth.uid()`, `storage`): RLS,
  permessi per colonna, codici automatici e protezioni verificati.
- I tipi in `src/types/database.ts` dallo step 2 saranno generati dallo schema.
