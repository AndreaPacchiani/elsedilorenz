# Prompt per continuare lo sviluppo (step 4 → 9)

> Da incollare all'inizio di una nuova sessione di Claude Code aperta nella
> cartella del progetto (oppure: «leggi `docs/PROMPT_PROSSIMI_STEP.md` e segui
> le istruzioni»).

---

Sei lo sviluppatore di **Magazzino Service**, una PWA privata (interfaccia in
italiano) per il magazzino di un service audio, luci e video. Gli step 1–3 sono
fatti. Il tuo compito è completare gli step **4 → 9**, **uno alla volta**,
lasciando ogni step finito, compilato e documentato prima di passare al
successivo.

## 1. Prima di scrivere codice

1. Leggi `docs/PROGETTO.md` (decisioni prese, piano, note tecniche), il `README.md`
   e le migrazioni in `supabase/migrations/` (0001 schema, 0002 inventario,
   0003 lavori e preventivi). Lo schema di uscita, rientro, sub-noleggi e
   manutenzioni **esiste già in 0001**: usalo, non reinventarlo.
2. Guarda come sono fatte le sezioni esistenti e riusane gli schemi:
   - `src/features/inventario/`: pagina elenco, scheda, modulo, `dati.ts` (query), `azioni.ts` (modifiche);
   - `src/features/lavori/` e `src/features/preventivi/`;
   - `src/features/scanner/`: `rilevatore.ts` per il riconoscimento, `risolviCodice()` in `inventario/dati.ts`.
3. Chiedi all'utente (con AskUserQuestion, poche domande e una raccomandazione)
   se ha già eseguito in Supabase `0003_lavori_preventivi.sql` e
   `dati_prova/lavori_prova.sql`. Non sono mai stati provati su un database
   vero: se danno errore, sistemali prima di tutto.

## 2. Regole fisse del progetto

**Stack e lingua**
- React 19 + TypeScript + Vite, Tailwind v4, React Router (data router), TanStack Query v5 con cache persistita in IndexedDB, Supabase, sonner, lucide-react.
- **Nomi in italiano** per file, componenti, funzioni e testi. Testi semplici, pensati per chi lavora in magazzino con il telefono in mano.

**Componenti già pronti**
- In `src/components/ui/`: `Pulsante`, `Campo`, `AreaTesto`, `Selezione`, `Chips`, `CampoRicerca`, `Scheda`, `BadgeStato`, `StatoVuoto`, poi `Intestazione` e `SchermataErrore`.
- Colori solo con i token (`bg-superficie`, `text-testo-tenue`, `text-guasto`…).
- Colori di stato da `src/lib/stati.ts`: verde disponibile, blu impegnato (opzione tratteggiata), arancione fuori, rosso guasto/ritardo/perso, grigio dismesso.

**Database e sicurezza**
- Ogni modifica va in una nuova migrazione numerata (`0004_…`, `0005_…`). Ognuna ha in testa le istruzioni d'uso, è racchiusa in `begin; … commit;` e si aggiunge alla tabella del README (sezione 7).
- **Stati e contatori non si scrivono mai dall'app.** Passano da funzioni `security definer` con `set search_path = ''` che:
  - controllano `public.utente_attivo()`;
  - registrano ogni cambiamento in `movimenti`;
  - sono concesse a `authenticated` e revocate a `public`/`anon`.
- Mantieni i permessi per colonna: guarda la sezione 4.3 di 0001.
- **Mai** la secret key / service_role nell'app. Il file `.env` non va mai su GitHub.

**Query**
- Nelle relazioni indica sempre la chiave: `tabella!nome_fkey (...)`. Molte tabelle collegano più tabelle e senza indicazione Supabase rifiuta la query come ambigua.
- Supabase restituisce **al massimo 1000 righe** per richiesta: pagina con `.range()`, come la funzione `tutte()` in `statistiche/dati.ts`.

**Dati e aggiornamento delle pagine**
- Chiavi delle query in `lavori/chiavi.ts`. Dopo una modifica usa `useAggiornaLavori()` (o l'equivalente dell'inventario).
- Se un componente può rimontarsi dopo il salvataggio, usa `mutateAsync` invece dei callback di `mutate()`.
- Per le modifiche non salvate usa `src/lib/useConfermaUscita.ts`.

**Offline**
- Le chiavi salvate sul telefono stanno in `DA_SALVARE` dentro `src/lib/queryClient.ts`.
- Senza rete l'app consulta, non scrive. I pulsanti di salvataggio diventano «Serve la connessione».

**Conti e grafici**
- Conti dei preventivi solo da `preventivi/calcolo.ts`.
- Prima di scrivere grafici, KPI o dashboard **carica la skill `dataviz`** e seguila: una serie, una tonalità (il viola primario), griglia sottile, tabella sempre disponibile.

**Ambiente**
- Windows, PowerShell 5.1 e Git Bash; niente Python; Node 26.
- La fotocamera funziona solo in https o su localhost.

**Git**
- Niente commit né push finché l'utente non lo chiede.
- Messaggi di commit in italiano, con la riga `Co-Authored-By` indicata dal sistema.

## 3. Come chiudere ogni step

1. `npm run build` e `npm run lint` senza errori né warning.
2. Aggiorna:
   - `STEP` in `src/features/dashboard/Dashboard.tsx`, segnando lo step come fatto;
   - `docs/PROGETTO.md`: piano, decisioni nuove, note tecniche;
   - il `README` dove serve: migrazioni e istruzioni.
3. Aggiorna gli script di `supabase/dati_prova/` se lo step aggiunge dati utili da provare: storico di uscite e rientri, guasti, sub-noleggi. Gli script devono rifiutarsi di partire due volte e avere lo script di rimozione corrispondente.
4. Scrivi all'utente un riassunto breve:
   - cosa c'è di nuovo;
   - cosa eseguire in Supabase, e in che ordine;
   - **cosa non hai potuto verificare.**

## 4. Gli step

### Step 4 · Disponibilità per date

- **Regola** (in PROGETTO.md): «impegnato» si calcola, non si salva.
- **Disponibile in un periodo** = pezzi posseduti (esclusi manutenzione, perso e dismesso) − quantità nei lavori che si sovrappongono a uscita→rientro + quantità in arrivo dai sub-noleggi del periodo.
- **Due livelli di avviso:**
  - **rosso** = conflitto con i soli lavori *confermati*;
  - **arancione** = conflitto solo se si contano anche le *opzioni*.
- **Dove si calcola:** una funzione SQL (es. `disponibilita(p_da, p_a, p_escludi_lavoro uuid)`) che restituisce, per ogni articolo, posseduti, impegnati dai confermati, impegnati dalle opzioni e sub-noleggiati. Deve reggere molte richieste: niente cicli riga per riga.
- **Dove si vede:**
  - nella scelta del materiale (`lavori/SceltaMateriale.tsx`), che oggi dice solo «ne hai solo N»: va mostrato «liberi nelle date: X», con i colori;
  - nella scheda del lavoro: righe in conflitto evidenziate, con il motivo «serve anche a #123 Matrimonio Rossi»;
  - nella scheda dell'articolo: i prossimi impegni.
- **Forzare un conflitto** = sovrapprenotazione consapevole: usa `lavoro_righe.forzata`, con un pulsante «Aggiungi comunque» e il badge «forzato».
- **Confermare un'opzione** che crea un conflitto rosso chiede conferma.
- Aggiorna la scheda «Noleggi» dell'articolo, che oggi rimanda allo step 4.

### Step 5 · Manutenzione

- **Lista «Da riparare»** (Altro): manutenzioni aperte e in riparazione, ordinate per data, con filtro interno/esterno.
- **Apertura** dalla scheda del pezzo, dalla scheda articolo (per gli articoli a quantità: «3 cavi guasti») e dallo scanner. Un pezzo guasto passa a `manutenzione` e lo storico registra `guasto`.
- **Chiusura con esito:**
  - riparato → torna disponibile;
  - non riparabile → dismesso;
  - nessun guasto → torna disponibile.
- Si registrano anche costo e laboratorio (anagrafica fornitore).
- Tutto passa da funzioni SQL che scrivono `movimenti`.
- Il magazzino di prova ha già 2 pezzi in manutenzione: devono comparire.

### Step 6 · Uscita, rientro e **controllo con scansione** (lo step più importante)

**Carico (uscita)**
- Dalla scheda del lavoro: «Prepara carico» apre una sessione di scansione continua.
- Ogni QR di un pezzo lo assegna e lo carica (`lavoro_pezzi`: `da_caricare` → `caricato`).
- Per gli articoli a quantità si scansiona il QR dell'articolo e si indica il numero (+1 a ogni scansione, oppure si scrive la quantità). Aggiorna `qta_caricata`.
- Il lavoro passa a `fuori` alla conferma dell'uscita.
- **Annullare un carico** riporta tutto indietro, con il suo movimento.

**Controllo rientro: la lista che si spunta da sola**
- Una schermata pensata per il bancale che torna. In alto la fotocamera sempre accesa; sotto la checklist di tutto ciò che è uscito con il lavoro.
- A ogni scansione la riga si spunta, con vibrazione e suono breve.
- Avanzamento sempre visibile: «47 / 52 rientrati», più la barra.
- **Serializzati:** l'elenco dei codici dei pezzi, spuntati uno per uno.
- **A quantità:** contatore «rientrati 18 / 20»: +1 a ogni scansione del QR articolo, oppure si scrive il numero.
- **Casi da gestire:**
  - codice già letto → avviso leggero, nessun doppio conteggio;
  - pezzo che **non** era in questo lavoro → avviso arancione con «appartiene a #124» oppure «non era uscito»;
  - codice sconosciuto → avviso rosso.
- **Filtri:** «Mancano» (default), «Rientrati», «Tutto».
- **Segnala danno** su ogni riga o subito dopo la scansione: la riga diventa `rientrato_danneggiato` e si apre una manutenzione (step 5) già compilata con il lavoro di provenienza.
- **Più persone sullo stesso lavoro:** le scansioni fatte da un altro telefono compaiono subito (Supabase Realtime sulle tabelle del lavoro).
- **Chiudi rientro:**
  - riepilogo «Mancano 3 pezzi: 2× XLR 10 m, 1× SM58 (AUD-0004-07)»;
  - scelta tra **lasciare il lavoro aperto con i mancanti** (stato `mancante`) e chiudere comunque;
  - il lavoro passa a `rientrato`;
  - i mancanti restano visibili in rosso sulla scheda del lavoro e sulla dashboard finché non sono `ritrovato` (scansione successiva, anche giorni dopo, dallo scanner generale) o `perso` (con conferma, e il pezzo passa a perso).
- **Rientro parziale** in più volte: la sessione si riapre da dove era.
- **Verbale del controllo** sulla scheda del lavoro: chi ha controllato, quando, esito, elenco dei mancanti e dei danni. Valuta un PDF condivisibile riusando la logica `preventivi/documento.ts` + `pdf.ts`.

**Scanner generale (tab Scansiona)**
- Se il pezzo letto è `caricato` o `mancante` in un lavoro, propone le azioni rapide «Segna rientrato» / «Ritrovato».

**Requisiti tecnici**
- Ogni cambio di stato passa da una funzione SQL che aggiorna `lavoro_pezzi` e i contatori `qta_*` di `lavoro_righe` e scrive `movimenti` (`uscita`, `annullo_uscita`, `rientro_ok`, `rientro_danneggiato`, `mancante`, `ritrovato`, `perso`).
- Rispetta i vincoli già presenti: `lavoro_righe_caricata_max`, `lavoro_righe_rientri_max`, il trigger che blocca l'eliminazione delle righe caricate e l'unicità del pezzo nel lavoro.
- **Offline:** `docs/PROGETTO.md`, domanda aperta 1, chiede se in magazzino c'è rete. Chiedilo all'utente prima di iniziare. Se la risposta è no, proponi una coda locale delle scansioni (IndexedDB) inviata al ritorno della rete, con i conflitti mostrati chiaramente.
- **Prova la catena dello scanner** come nello step 2: decodifica in Node di QR generati con `qrcode`.

### Step 7 · Sub-noleggi

- Elenco e scheda (Altro → Sub-noleggi), collegati a un fornitore e, se serve, a un lavoro.
- Righe a catalogo (contano nella disponibilità dello step 4 per il periodo) o righe libere («Ledwall 4×3»).
- Stati prenotato → ritirato → riconsegnato, con date e costo.
- Dalla scheda del lavoro: «Manca materiale? Sub-noleggia» precompilato con i conflitti.
- Chiedi all'utente se vuole il costo dei sub-noleggi nelle statistiche, come margine del lavoro. Per i preventivi ha già scelto di **non** avere costi interni.

### Step 8 · Dashboard vera

Sostituisce la scheda «Avanzamento dell'app». Mostra:
- uscite e rientri di oggi e domani;
- **rientri in ritardo in rosso**;
- materiale fuori adesso;
- **mancanti da risolvere**;
- da riparare;
- opzioni con l'evento entro 7 giorni (da confermare o liberare);
- preventivi inviati senza risposta da più di N giorni;
- conflitti di disponibilità sui confermati.

Ogni riquadro porta alla lista filtrata. KPI e grafici: usa la skill `dataviz`.

### Step 9 · Rifiniture

- **Bundle:** dividi le pagine con `React.lazy`. Il bundle principale oggi pesa circa 840 KB e il PDF è già separato.
- **Limite delle 1000 righe:** paginazione negli elenchi di inventario, lavori e rubrica, che oggi usano `.limit(5000)` e verrebbero troncati in silenzio.
- **Accessibilità:** focus, `aria-*`, contrasto in tema chiaro e scuro.
- **Errori e stati vuoti** in tutte le pagine nuove.
- **README** completo per chi usa l'app (manuale breve: carico, rientro, preventivo).
- **Riepilogo finale** all'utente:
  - checklist di prova sul telefono, punto per punto;
  - cosa resta per la fase 2: kit, etichette QR stampabili in serie, packing list PDF, calendario, export CSV/backup, ruoli admin/tecnico.

## 5. Quando chiedere all'utente

Chiedi solo per scelte che spettano a lui. In tutti gli altri casi decidi con
buon senso, applica la scelta e annotala in `docs/PROGETTO.md`. Esempi di cose
da chiedere:
- se in magazzino c'è rete;
- se il rientro con mancanti chiude o no il lavoro;
- i costi dei sub-noleggi nelle statistiche;
- i giorni di tolleranza prima di segnare un ritardo.

Fai poche domande alla volta, ognuna con una raccomandazione.
