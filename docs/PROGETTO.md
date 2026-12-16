# Scelte di progetto

Documento di riferimento per chi sviluppa l'app: decisioni prese, piano degli
step e cose da ricordare. Le istruzioni d'uso sono nel [README](../README.md).

## Piano degli step

| Step | Contenuto | Stato |
|---|---|---|
| 1 | Setup, login, PWA installabile, tab bar, tema scuro/chiaro | ✅ |
| 2 | Inventario: articoli, pezzi, foto, ricerca, QR, scanner, cache offline | ✅ |
| 3 | Clienti/fornitori, lavori con materiale (senza controllo disponibilità), preventivi PDF, statistiche | ✅ |
| 4 | Disponibilità per date con avvisi (rosso = conflitto sui confermati, arancione = solo con le opzioni) | ✅ |
| 5 | Manutenzione (lista "Da riparare", apertura/chiusura interventi) | ✅ |
| 6 | Uscita e rientro (scansione continua, rientro parziale, mancanti, aggiornamento in tempo reale) | ✅ |
| 7 | Sub-noleggi (fornitore, lavoro, materiale a catalogo o libero, costo e margine) | ✅ |
| 8 | Dashboard (oggi e domani, ritardi, mancanti, conflitti, materiale fuori, riparazioni, opzioni, preventivi, sub-noleggi) | ✅ |
| 9 | Rifiniture: pagine separate, elenchi senza limite di 1000 righe, accessibilità, README con il manuale | ✅ |
| 10 | Dipendenti (accesso con nome utente, ruoli), squadre e compensi per lavoro, calendario, furgoni con autista e scadenze | ✅ |
| AI 0 | Assistente AI, fase 0: creazione degli articoli in una sola operazione, chiave di confronto e ricerca dei simili, nota dello storico, frasi di prova ([proposta](PROPOSTA_AI_INVENTARIO.md)) | ✅ |
| AI 1 | Assistente AI, fase 1: motore e chat nel gestionale (testo), catalogo iniziale, bozza, importazione | in attesa |
| Planimetrie 1 | Planimetrie dei lavori, MVP: procedura guidata, disegno a mano, foto/mappa/PDF come riferimento, scala da una misura nota, muri e perimetri, porte, colonne e ostacoli, salvataggio nel lavoro, esportazione PDF e PNG | ✅ |
| Planimetrie 2 | Editor di allestimento: simboli tecnici, attrezzature posizionate e ruotate, livelli, legenda e numerazione, collegamento agli articoli del magazzino e lista materiale; in più americane con torri e pezzi calcolati, carico del materiale nel lavoro, vista 3D | ✅ |
| Strutture 1 | Allestimento, strutture come oggetti: americane, ring e portali con nome, misure, altezza e pezzi diritti o curvi, cubi o angoli a 2 vie, torri ground support, torri elevatrici e motori messi sotto la struttura e numerati, avvisi indicativi su campate e sbalzi, elenco «Strutture» con blocca e nascondi, gli appesi che seguono, disegno in versione 3 | ✅ |
| Strutture 2 | «Nuova struttura» dalle misure (ring, dritta, portale, ground support 4 e 6 torri): pezzi da 3/2/1 m scelti con quelli liberi, proposte vicine, sostegni dalla campata, modifica per misure, disegno in versione 4 | ✅ (da provare in Chrome) |
| Strutture 2b | Ring con traverso (cubi a T) e «Aggiungi traverso» a mano, anche nella vista 3D | ✅ (da provare in Chrome) |
| Torri a pezzi | Torri in americana montate come le americane (3 m + 3 m + base), anche in piedi da sole sulla pianta; 3D pezzo per pezzo con i giunti, disegno in versione 5 (`0014`) | ✅ (da provare in Chrome) |
| Montaggio a pezzi veri | I pezzi sono rigidi e le misure vengono da pezzi e cubi: una torre va solo sulle giunzioni, il suo cubo si mette da solo e la struttura si allunga; «Pezzi, lato per lato» nella scheda (`montaggio.ts`) | ✅ |
| Stanze e oggetti | Stanze disegnate trascinando, muri che si spingono, misure che si scrivono sul disegno, rientranze e sporgenze; ostacoli che si allargano dai bordi; 71 oggetti da evento (mezzi, transenne, pubblico, servizi, persone e musicisti, strumenti) in pianta e in 3D, disegno in versione 6 (`0015`) | ✅ |
| Americane dal catalogo | Motore nuovo in 4 tappe. **1** prove, catalogo, scelta degli angoli in piano, lista corretta (`0016`, versione 7): fatta. **2** 3D nuovo: fatta. **3** altezze, pendenze, archi, vista di lato: fatta. **4** forme pronte, altre marche, pezzi a mano | 🔶 tappa 3 |
| Strutture 2c | «Salva come modello» (tabella nuova), connettori per giunto, catena dei motori e punti d'appendimento | da fare |
| Strutture 3 | Torri elevatrici e motori: controlli di carico dal peso degli apparecchi appesi (`peso_kg`) | da fare |
| Strutture 4 | Vista 3D: scelta col tocco, scheda e quota, spostamento col dito, traverso e sostegni ✅ (da provare in Chrome); resta lo spostamento in altezza col dito | in parte |
| Planimetrie 3 | Importazione intelligente: riconoscimento da foto, ricalco automatico delle planimetrie, perimetri proposti in automatico, correzione a mano | da fare |
| Planimetrie 4 | Modelli di location riutilizzabili, più versioni dello stesso allestimento e confronto, strutture e punti di appendimento, documentazione tecnica | da fare |

**Fase 2 (non ora):**
- **kit**: gruppi di articoli che si aggiungono al lavoro in un colpo
  (es. «Impianto piccolo»), con la disponibilità controllata pezzo per pezzo;
- **etichette QR stampabili in serie** (foglio A4 di etichette, per
  categoria o per articolo), oltre a quella singola che c'è già;
- **packing list PDF** del lavoro, da stampare per il furgone;
- **calendario per settimana** (quello del mese c'è dallo step 10);
- **export CSV e backup** (il piano gratuito di Supabase non fa backup);
- **compensi nel margine**: oggi il margine delle statistiche è fatturato −
  sub-noleggi; si potrebbero togliere anche i compensi della squadra;
- **notifiche** ai dipendenti quando vengono messi in un lavoro.

## Decisioni prese

- **Hosting**: all'inizio Netlify, perché il piano gratuito Hobby di Vercel è
  riservato all'uso personale non commerciale. Dal 10/12/2026 il progetto si
  pubblica anche su Vercel (richiesta del titolare): `vercel.json` ha le stesse
  regole di `netlify.toml` (pagina singola, `noindex` e intestazioni di
  sicurezza, `sw.js` sempre ricontrollato, `assets/` in cache per un anno).
  Per l'uso in azienda su Vercel serve il piano Pro; i testi dell'app citano
  entrambi gli hosting.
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
- **Foto degli articoli**: `articoli.foto_path` contiene o un percorso nel bucket
  privato `foto` (foto scattata o dalla galleria, ridotta a max 1600 px JPEG
  sul telefono prima del caricamento) oppure un link `https://` a una foto
  ufficiale online. Le foto del bucket si mostrano con link firmati di 1 ora.
  Le foto ufficiali sono dei produttori: vanno bene per uso interno, non
  per materiale pubblicato (preventivi, sito) senza permesso.
- **Archiviazione invece di eliminazione**: il database impedisce di eliminare
  ciò che ha una storia.
- **Utenti**: `profili.attivo = false` blocca subito un utente; dallo step 10
  `ruolo` distingue responsabile (`admin`) e dipendente (`tecnico`).
- **Offline**: sola lettura. Il guscio dell'app e il lettore dello scanner
  (`.wasm`) sono in cache (service worker). I dati letti (inventario,
  categorie, ubicazioni, profilo, link delle foto) restano salvati sul
  telefono in IndexedDB per 7 giorni (TanStack Query persist) e vengono
  cancellati all'uscita. Le foto di Thomann e Supabase sono salvate dal
  service worker (CacheFirst, `ignoreSearch` per i link firmati). Le schede
  si aprono subito usando i dati dell'elenco già in memoria.
- **Scanner**: lettore nativo del browser se c'è (Android), altrimenti
  ZXing WebAssembly (iPhone), con il file `.wasm` incluso nell'app. Riconosce
  codice pezzo, codice articolo e numero di serie (prima nei dati in memoria,
  poi nel database). La fotocamera richiede https (o localhost).
- **Aggiornamenti dell'app**: `registerType: 'prompt'`: l'app chiede prima di
  aggiornarsi, così non si ricarica a metà di un carico.
- **Tab bar**: Dashboard · Inventario · [Scansiona al centro] · Lavori · Altro.
  Per i dipendenti (step 10): Oggi · Calendario · [Scansiona] · Inventario ·
  Altro.
- **Colori**: verde disponibile, blu impegnato (opzione = blu tratteggiato),
  arancione fuori, rosso guasto/ritardo/perso, grigio dismesso. Colore
  principale dell'interfaccia: viola (non usato dagli stati). Definiti in
  `src/index.css` e `src/lib/stati.ts`.
- **Grafica in stile Apple** (richiesta del 09/12/2026): colori di sistema di
  iOS (in tema chiaro le varianti "accessibili", leggibili su fondo chiaro),
  sfondo nero / grigio raggruppato, schede senza bordo, carattere San
  Francisco (`-apple-system`), pulsanti a capsula, campi grigi senza bordo,
  separatori delle liste che partono dal testo (`lista-ios`), titoli dei
  gruppi `titolo-gruppo`. Barra in basso e barre fisse sono capsule di
  «vetro» (`vetro`: sfocatura, bordo sottile, riflesso), come in iOS 26.
  Titoli grandi che si riducono nella barra scorrendo, notifiche di vetro,
  fogli che salgono dal basso (`components/ui/Foglio.tsx`).
  Nel foglio entrata, trascinamento e uscita animano tutti `y` in pixel e
  Draggable si crea **prima** dell'animazione d'entrata: con `yPercent`,
  Draggable creato a metà entrata convertiva lo spostamento in pixel e lo
  lasciava, e il foglio restava sotto il bordo dello schermo (si vedeva
  solo lo sfondo scuro: segnalato al cambio password, valeva per tutti i
  fogli).
- **Animazioni con GSAP** (`gsap` + `@gsap/react`, tutto in
  `src/lib/animazioni.ts`): curve «ios» (quella dei fogli di UIKit) e
  «ios-molla». Usate per: ingresso delle pagine (da destra andando avanti, da
  sinistra tornando, dissolvenza tra le voci della barra; poi i blocchi in
  sequenza), titolo grande ↔ barra (ScrollTrigger), pillola che scorre nella
  barra in basso e nei filtri, pressione dei pulsanti con molla (un solo
  ascoltatore per tutta l'app), fogli trascinabili (Draggable), esito della
  scansione (molla se va bene, scossa se c'è un problema), barra di
  avanzamento di carico e rientro, barre delle statistiche, accesso (scossa
  con le credenziali sbagliate). Con «Riduci movimento» attivo sul telefono le
  animazioni diventano quasi istantanee. Gli elementi `fixed` non vengono mai
  spostati con transform durante le transizioni (li trascinerebbe).
- **Pagine caricate quando servono** (`lazy` nel router, step 9): **tutte**
  le pagine dopo il login sono pezzi a sé; quelle delle schede in basso
  (`src/app/pagine.ts`) si scaricano subito dopo l'avvio, quando il
  telefono è libero, così cambiare scheda resta immediato. Le librerie usate
  all'avvio stanno in tre file separati (`react`, `supabase`, `librerie`:
  dati, GSAP, notifiche) che cambiano di rado: dopo un aggiornamento si
  riscarica solo il codice dell'app (~45 KB). Il service worker salva tutto
  per l'uso offline.
- **Elenchi senza limite** (step 9): Supabase restituisce al massimo 1000
  righe per richiesta; inventario, lavori, rubrica, sub-noleggi,
  riparazioni, lavori di un articolo, pezzi di un lavoro e statistiche si
  leggono a blocchi da 1000 (`lib/paginazione.ts`, ordine stabile con `id`
  in fondo). Restano con un limite solo le liste che non possono crescere
  tanto (fornitori, mancanti, righe di un lavoro).
- **Contrasto** (step 9): tutti i testi almeno 4,5:1 nei due temi. In tema
  scuro il viola dei testi è più chiaro (`#b583f0`), i pulsanti pieni usano
  `primario-pieno` (`#8e44d1`, testo bianco 5,4:1); blu e rosso sono le
  varianti accessibili di Apple (`#409cff`, `#ff6961`); i badge hanno il
  fondo al 10%. Le icone bianche su cerchi colorati sono decorative (il
  testo accanto dice la stessa cosa). I grafici sono gruppi di pulsanti con
  `aria-pressed` e hanno sempre la tabella.
- **Preventivi** (anticipati dalla fase 2 su richiesta): nascono dal materiale
  del lavoro con i prezzi di listino (`prezzo_giorno_eur`), poi si correggono:
  prezzo per riga, sconto % oppure **il mio prezzo finale** (imponibile scritto
  a mano, che sostituisce il calcolo; nel PDF compare come "Sconto riservato").
  Niente righe libere né costi interni/margine. Numerazione per anno (12/2026)
  assegnata dal database.
- **Più giorni = coefficienti**: tabella modificabile in Altro → Dati azienda
  (1 g = 1, 2 g = 1,5 … 7 g = 3,25; oltre: +0,25 al giorno). Giorni di
  noleggio = giorni di calendario tra uscita e rientro (esce venerdì, rientra
  lunedì = 3). Il coefficiente si può cambiare a mano nel singolo preventivo.
- **Conti uguali ovunque**: `src/features/preventivi/calcolo.ts` (editor, PDF,
  statistiche). importo = q.tà × €/giorno × coefficiente; imponibile = prezzo
  finale se c'è, altrimenti listino − sconto %; IVA dalle impostazioni (22%).
- **PDF intestato** creato sul telefono con `pdf-lib` (caricato solo quando
  serve): logo e dati azienda, cliente, evento, righe, totali, condizioni, IBAN,
  spazio per la firma. Si scarica o si condivide (WhatsApp, mail) dal menu del
  telefono; da computer anche "Stampa".
- **Stati dei lavori a mano**: opzione ↔ confermato, annullato, chiuso, riapri
  (funzione `cambia_stato_lavoro`). "Fuori" e "rientrato" li impostano uscita
  e rientro (step 6). I lavori non si eliminano: si annullano.
- **Statistiche** calcolate sul telefono: contano i lavori confermati o svolti;
  fatturato = imponibile dei preventivi accettati, nel mese di uscita del
  lavoro. Utilizzo = pezzi × giorni fuori ÷ (pezzi posseduti × giorni del
  periodo). Il ricavo per articolo divide il prezzo accettato in proporzione al
  listino delle righe. Nell'editor del preventivo lo storico suggerisce lo
  sconto medio accettato dal cliente.
- **Disponibilità per date** (step 4, `0004_disponibilita.sql`): funzioni
  `disponibilita(da, a, escludi_lavoro)` e `impegni_nel_periodo(...)`, con i
  permessi di chi le chiama (vale la RLS). Regole:
  - posseduti = pezzi non in manutenzione, persi o dismessi; per gli articoli a
    quantità: quantità totale − manutenzioni aperte (lo step 5 deve restare
    coerente con questa regola);
  - si guarda il **momento peggiore** del periodo, non la somma: due lavori in
    giorni diversi possono usare gli stessi pezzi. Gli istanti controllati sono
    gli inizi dei lavori e gli inizi e le fini dei sub-noleggi;
  - contano opzioni, confermati e lavori fuori; un lavoro **fuori in ritardo**
    tiene il materiale finché non rientra (anche per i periodi futuri);
  - rosso = quantità > liberi contando i confermati; arancione = quantità >
    liberi contando anche le opzioni;
  - oltre i liberi serve «Aggiungi comunque»: la riga è salvata con
    `forzata = true` (sovrapprenotazione consapevole, badge «forzato»);
  - confermare un'opzione (anche dal preventivo accettato) con conflitti rossi
    chiede conferma elencando il materiale e gli altri lavori;
  - dallo step 6 un lavoro fuori impegna solo ciò che non è ancora rientrato;
    i mancanti di un lavoro rientrato o chiuso restano impegnati senza fine
    finché non sono ritrovati o dati per persi.
- **Manutenzione** (step 5, `0005_manutenzione.sql`): l'app non scrive stato
  e righe di `manutenzioni`, usa le funzioni `apri_manutenzione`,
  `segna_in_riparazione` e `chiudi_manutenzione`, che scrivono sempre
  `movimenti` (`guasto`, poi `riparato` o `dismesso`, con `manutenzione_id`).
  Regole:
  - si segnala solo un pezzo in magazzino (`disponibile`): quello fuori con un
    lavoro si segnala al rientro (step 6: `apri_manutenzione` ha già
    `p_lavoro_id` per il lavoro di provenienza). Un pezzo ha al massimo una
    riparazione aperta (indice unico);
  - a quantità: non più dei pezzi non già in manutenzione; restano nella
    quantità totale e la disponibilità li toglie (regola dello step 4). La
    rettifica della quantità non può scendere sotto i guasti aperti;
  - esiti: riparato / nessun guasto → il pezzo torna disponibile;
    non riparabile → pezzo `dismesso`, oppure (a quantità) la quantità totale
    cala;
  - `dismetti_pezzo` rifiuta i pezzi in manutenzione: si chiude la riparazione
    come «non riparabile», così la lista resta pulita;
  - stati: `aperta` = «Da riparare», `in_riparazione` = consegnato al tecnico o
    al laboratorio (si può tornare indietro);
  - il laboratorio esterno è un fornitore in anagrafica (`laboratorio_id`)
    oppure un nome libero (`riparatore_nome`); per l'interno il nome è il
    tecnico;
  - la vista «Chiuse» mostra l'ultimo anno con la spesa totale; nello scanner
    la scelta «Segnala guasto» apre il modulo invece della scheda;
  - nell'inventario i disponibili degli articoli a quantità tolgono i guasti
    (le query incorporano le manutenzioni non chiuse, filtro
    `guasti.stato <> chiusa`).
- **Uscita e rientro** (step 6, `0006_uscita_rientro.sql`): sempre online
  (in magazzino c'è rete); ogni scansione chiama subito una funzione del
  database che cambia lo stato e scrive `movimenti` (`uscita`,
  `annullo_uscita`, `rientro`, `rientro_danneggiato`, `rettifica`, `perso`…).
  Regole:
  - **la scansione è facoltativa** (richiesta del 09/12/2026): la fotocamera
    si spegne con «A mano» (scelta ricordata sul telefono), il codice si può
    scrivere, ogni riga si spunta col dito e ci sono «Carica tutto» e «Segna
    tutto». Funziona anche con le pistole barcode;
  - **carico** (`/lavori/:id/carico`, lavori confermati o fuori): pezzi con
    codice uno per uno (`carica_pezzo`), articoli a quantità con il contatore
    (`carica_quantita`). Un pezzo di un articolo non previsto dà l'errore
    `MS001`, uno in più del richiesto `MS002`: l'app propone «Aggiungi al
    lavoro» / «Aggiungine uno» e richiama con `p_aggiungi = true`. «Conferma
    uscita» porta il lavoro a fuori; «Annulla uscita» è possibile solo finché
    non è rientrato nulla;
  - **rientro** (`/lavori/:id/rientro`): la lista si spunta da sola alla
    scansione, con vibrazione e suono (verde = ok, giallo = già letto,
    arancione = avviso, rosso = errore) e il conteggio «47 / 52 rientrati».
    Casi: già letto, «appartiene a #124» (con link), «non era uscito», codice
    sconosciuto. Filtri Mancano / Rientrati / Tutto. Si può fare in più volte
    («Continua più tardi»), anche da più telefoni insieme;
  - **danni**: «Segnala danno» apre una riparazione collegata al lavoro
    (`segnala_danno_rientro`): il pezzo va in manutenzione, il lavoro lo conta
    come rientrato danneggiato;
  - **chiudi rientro** mostra il riepilogo dei mancanti e chiede: «i mancanti
    restano da cercare» (stato `mancante`, rossi sul lavoro e in Dashboard)
    oppure «dai per persi» (pezzo `perso`, a quantità cala la quantità
    totale). Un mancante resta rosso finché non è **ritrovato** (anche
    scansionandolo, dal rientro o dallo scanner) o **perso**
    (`risolvi_mancante`). Il lavoro passa a `rientrato`;
  - **verbale** (`controlli_rientro`, solo lettura per l'app): esito
    (completo / mancanti / persi), rientrati su usciti, mancanti, danni e chi
    ha controllato. Si condivide come testo (WhatsApp, mail); il PDF non c'è;
  - **tempo reale**: Supabase Realtime su `lavoro_pezzi`, `lavoro_righe` e
    `lavori` (filtro `lavoro_id`). Le cancellazioni non si possono filtrare,
    quindi arrivano tutte e l'app ricarica solo se serve (attesa di 350 ms per
    raggruppare);
  - **scanner generale**: un pezzo fuori con un lavoro o mancante mostra un
    pannello rapido «Segna rientrato» / «Ritrovato» con il link al lavoro;
    la scheda di un pezzo fuori dice con quale lavoro;
  - `cambia_stato_lavoro` non annulla né riapre un lavoro con materiale
    caricato: prima si scarica (o si annulla l'uscita).
- **Sub-noleggi** (step 7, `0007_subnoleggi.sql`): in Altro → Sub-noleggi
  (lista In corso / Riconsegnati / Annullati, quelli in ritardo in cima),
  scheda e modulo. Ognuno ha un fornitore (anagrafica segnata come
  fornitore, si può creare al volo), un lavoro facoltativo, date di ritiro e
  riconsegna, costo e note. Regole:
  - **materiale**: righe a catalogo (contano nella disponibilità) o libere
    per ciò che non abbiamo («Ledwall 4×3»);
  - **stati**: prenotato → ritirato → riconsegnato, oppure annullato; si
    torna indietro di un passo se segnato per sbaglio, un annullato si
    riapre. Lo stato cambia solo con `cambia_stato_subnoleggio`, «ritirato»
    vuole almeno una riga. Riconsegnati e annullati non si modificano più,
    tranne costo e note. Non si eliminano: si annullano;
  - **disponibilità**: un sub-noleggio **collegato a un lavoro** è riservato
    a quel lavoro: riduce il suo impegno e ciò che si carica dal magazzino
    (non ha i nostri codici, non si scansiona) e **non** aggiunge pezzi
    liberi agli altri. Uno **senza lavoro** (o con il lavoro annullato)
    aggiunge pezzi liberi a tutti tra ritiro e riconsegna. Così il conto
    resta giusto anche se lavoro e sub-noleggio rientrano in giorni diversi.
    Le righe del lavoro restano intere (vanno nel preventivo); sulla scheda
    si legge «di cui N sub-noleggiati» e nel carico «+ N sub-noleggiati»;
  - **dal lavoro**: l'avviso rosso dei conflitti ha «Manca materiale?
    Sub-noleggia», che apre il modulo già compilato con il lavoro, le sue
    date e i pezzi che mancano; la card «Sub-noleggi» del lavoro li elenca
    con il costo. Sulla scheda del fornitore c'è la sua lista;
  - **niente `movimenti`**: lo storico è del nostro materiale; del
    sub-noleggio restano `ritirato_at`, `riconsegnato_at` e chi l'ha creato;
  - **statistiche**: il costo conta nel mese del lavoro collegato (se il
    lavoro è nel conteggio) altrimenti nel mese del ritiro; gli annullati
    non contano. Riquadri «Margine» (fatturato − sub-noleggi) e «Spesa
    sub-noleggi», misura «Sub-noleggi» nel grafico, «Lavori con
    sub-noleggi» (margine più basso in cima) e «Spesa per fornitore»; i
    clienti mostrano il margine. Mai nei preventivi né nel PDF.

- **Dashboard** (step 8, `0008_dashboard.sql`): sostituisce la scheda
  «Avanzamento dell'app». Dall'alto:
  - **saluto e stato**: «Tutto in ordine» in verde, oppure in rosso le cose
    da sistemare (rientri in ritardo, mancanti, confermati senza materiale);
  - **Oggi** e **Domani**: uscite e rientri con l'ora. In cima a «Oggi», in
    rosso, i rientri in ritardo (di qualsiasi giorno) e le uscite dei
    confermati che dovevano già partire. Ogni riga apre il lavoro e ha il
    pulsante del momento: «Carico» per un confermato, «Rientro» per un lavoro
    fuori. Uscite e rientri già fatti restano, con la spunta verde;
  - **Situazione**: un riquadro per ogni cosa, con il numero (che conta fino
    al valore, GSAP) e una nota. Rossi se c'è qualcosa, grigi a zero.
    Ognuno apre la sua lista (`/situazione/:filtro`, la Dashboard resta
    attiva nella barra in basso): rientri in ritardo, mancanti (la lista
    con i pezzi), conflitti (per lavoro, con «Sub-noleggia quello che
    manca» già compilato), materiale fuori (pezzi per lavoro), opzioni con
    l'evento entro **7 giorni** (anche quelle passate e mai decise),
    preventivi «inviati» con la data di più di **7 giorni** fa (non
    annullati, con l'imponibile). Da riparare e sub-noleggi aprono le loro
    pagine;
  - **Prossimi 14 giorni**: colonne con i lavori in corso ogni giorno,
    confermati e fuori alla base, opzioni sopra con il tratteggio. Due toni
    dello stesso blu (`--c-grafico-confermati`, `--c-grafico-opzioni`)
    verificati con il validatore della skill dataviz nei due temi; legenda
    sempre visibile, lettura del giorno al tocco, tabella con tutti i
    numeri. Un lavoro fuori in ritardo occupa i giorni finché non rientra.
  Conflitti e pezzi fuori arrivano da `conflitti_confermati()` e
  `materiale_fuori()` (stesso conto della scheda del lavoro, con i permessi
  di chi chiama); il resto dalle query già in memoria per le altre pagine.
  Se la migrazione manca, la dashboard lo dice invece di dare errore; se un
  dato non arriva, il suo riquadro resta senza numero, compare «Riprova» e
  «Tutto in ordine» non si mostra finché ritardi, mancanti e conflitti non
  sono noti.

- **Dipendenti, squadre e furgoni** (step 10, `0009_dipendenti_furgoni.sql`,
  richiesta del 09/12/2026). Scelte dell'utente: accesso con **nome utente**
  creato dall'app, il dipendente vede **solo i suoi lavori**, compenso =
  **cifra per lavoro**, **furgoni sul lavoro + scadenze**. Regole:
  - **ruoli**: `admin` = «Responsabile», `tecnico` = «Dipendente». Le
    regole di accesso (RLS) sono riscritte per ruolo: i responsabili tutto
    (`e_admin()`); i dipendenti leggono categorie, ubicazioni, articoli,
    pezzi, manutenzioni e furgoni, più lavori, righe, pezzi, verbali e
    furgoni **dei soli lavori a cui sono assegnati** (`miei_lavori()`,
    con il cast `::uuid[]`), lo storico di quei lavori e le proprie
    assegnazioni. Niente clienti, preventivi, sub-noleggi, impostazioni,
    compensi altrui; foto solo in lettura;
  - **prezzi** (`valore_eur`, `prezzo_giorno_eur`) spostati in
    `articoli_prezzi`, leggibile solo dai responsabili: la RLS filtra le
    righe, non le colonne, e così un dipendente non li vede nemmeno
    interrogando il database. L'app li incorpora
    (`prezzi:articoli_prezzi!articoli_prezzi_articolo_id_fkey`) e li
    appiattisce con `conPrezzi()`; per i dipendenti restano `null`;
  - **chi è responsabile**: il primo utente (nessun admin attivo) nasce
    responsabile, gli altri dipendenti; il ruolo non si legge mai dai
    metadati. Solo un responsabile cambia ruolo e `attivo`; il nome utente
    non si cambia; deve restare **almeno un responsabile attivo** (trigger).
    La migrazione promuove gli utenti esistenti solo se non c'è ancora un
    admin;
  - **accesso dei dipendenti**: email interna `nomeutente@dipendenti.local`
    (nessuna email vera); nella pagina di accesso un testo senza «@» diventa
    quell'email. Gli accessi li crea e le password le cambia la Edge
    Function `dipendenti` (`supabase/functions/dipendenti/index.ts`), che
    usa la chiave segreta presa dall'ambiente di Supabase
    (`SUPABASE_SECRET_KEYS`, in mancanza `SUPABASE_SERVICE_ROLE_KEY`) e
    controlla da sola che chi chiama sia un responsabile attivo («Verify
    JWT» spento). La password generata è di 3 parole + 3 cifre;
  - **password** (`0010_password.sql`, dopo la segnalazione «non mi fa
    cambiare le password»): non passano più da Supabase Auth, che secondo
    le impostazioni del progetto può chiedere la password attuale o una
    conferma via email (impossibile con `@dipendenti.local`), né dalla
    Edge Function. Due funzioni del database scrivono
    `auth.users.encrypted_password` con bcrypt (`gen_salt('bf', 10)`,
    stesso formato `$2a$10$` di GoTrue): `cambia_mia_password(attuale,
    nuova)` per tutti (controlla quella attuale, 1 s di attesa se è
    sbagliata) e `imposta_password(persona, nuova)` solo per i
    responsabili. Regole: 8-72 caratteri, niente spazi all'inizio o alla
    fine, diversa dalla precedente. Se la migrazione manca, l'app ripiega
    su Supabase Auth (verificando prima la password attuale) e sulla Edge
    Function, mostrando l'errore vero;
  - **carico e rientro**: `_blocca_lavoro` (usata da tutte le azioni di
    carico/rientro) controlla anche che chi agisce sia responsabile o
    assegnato al lavoro. Le azioni da responsabile sono rinominate
    `_base` (non chiamabili) con un involucro della stessa firma che
    controlla il ruolo: aggiungere materiale dal carico (`p_aggiungi`),
    dare per perso (chiusura del rientro e mancanti), cambiare stato al
    lavoro o al sub-noleggio, rettifiche, dismissioni e riparazioni (tranne
    la segnalazione). Il dipendente può ritrovare un mancante. I pezzi
    sub-noleggiati del lavoro li legge da `subnoleggiati_lavoro()` (solo le
    quantità);
  - **squadra** (`assegnazioni`: lavoro, persona, mansione, compenso,
    pagato il, note; una persona una volta per lavoro): dalla scheda del
    lavoro, con l'avviso se la persona è già su un lavoro sovrapposto. Il
    dipendente vede i colleghi con nome, telefono e mansione
    (`squadra_lavoro()`), non i loro compensi;
  - **compensi**: «da pagare» = lavoro svolto (rientrato o chiuso, o rientro
    previsto passato) e non pagato; «in programma» = lavori futuri. Il totale
    da pagare è in Altro e in dashboard. Il **margine delle statistiche resta
    fatturato − sub-noleggi** (scelta dello step 7): i compensi non ci
    entrano;
  - **furgoni**: nome, targa (unica), note, scadenze di assicurazione,
    revisione e bollo, archiviazione. Sul lavoro (`lavoro_furgoni`) con
    l'autista (scelto preferibilmente dalla squadra) e l'avviso se è già
    su un lavoro sovrapposto o se una scadenza cade prima del rientro.
    Scadenze entro **30 giorni** (o passate) in dashboard e in Altro;
  - **pagine**: per i dipendenti la prima scheda è **Oggi** (lavori di oggi
    e domani con carico/rientro, materiale fuori, da ritrovare, prossimi
    lavori, compensi da ricevere) e c'è **I miei compensi**. Il
    **Calendario** (mese, barre colorate per stato) è per tutti: il
    responsabile filtra per persona. Le pagine da responsabile sono dentro
    `SoloResponsabili` (un dipendente che apre il link torna all'inizio);
    i pulsanti da responsabile sono nascosti, ma il blocco vero è nel
    database.
- **Assistente AI** (proposta in [PROPOSTA_AI_INVENTARIO.md](PROPOSTA_AI_INVENTARIO.md);
  decisioni D1–D4 accettate come proposte il 10/12/2026: **un'istanza per
  azienda**, **numero WhatsApp unico** della piattaforma con smistamento,
  **trascrizione** scelta dopo una prova sui vocali veri, assistente **solo
  per i responsabili**). Fase 0 (`0011_crea_articolo.sql`):
  - **`crea_articolo(...)`**: articolo, prezzi e pezzi (con i numeri di
    serie, nell'ordine) in una transazione. **Gira con i permessi di chi
    chiama** (`security invoker`): RLS e permessi per colonna valgono come
    per gli inserimenti diretti; controlla in più che sia un responsabile e
    ripete le regole del modulo (nome, massimo 200 pezzi, seriali non più
    dei pezzi e non ripetuti). È l'unico modo di creare articoli: la userà
    anche l'importazione dell'assistente (nella proposta era
    `_crea_articolo`: una funzione interna non serve, perché questa non
    concede permessi in più). Il modulo «Nuovo articolo» la usa e, se lo
    0011 non è stato eseguito (PGRST202), torna al modo di prima
    (`creaArticoloSenzaFunzione` in `inventario/azioni.ts`, **da togliere**
    quando tutte le installazioni avranno lo 0011). `funzioneDbMancante` è
    in `lib/supabase.ts` (la usano inventario, dipendenti e impostazioni);
  - **`articoli.chiave`** (colonna calcolata): marca + modello, o il nome se
    mancano, normalizzati con `chiave_prodotto()` (minuscole, senza accenti
    né punteggiatura: «HDL 20-A» → `hdl20a`). Niente `concat_ws` nelle
    colonne calcolate: non è immutabile;
  - **`articoli_simili(testo, limite, anche_archiviati)`** con pg_trgm (nello
    schema `extensions`: lo 0011 si ferma con un messaggio se è altrove).
    Punteggio: **1** = stessa chiave o stesso codice, **0,95** = stesso
    modello scritto senza marca, **al massimo 0,9** per le somiglianze, così
    1 vuol dire sempre «sicuro». Gira con i permessi di chi chiama. Nessun
    indice trigram: con qualche migliaio di articoli non serve (servirà sul
    catalogo);
  - **storico**: `trg_storico_carico` usa `app.nota_carico` se impostata
    nella transazione (`set_config(..., true)`), altrimenti le note di
    sempre;
  - **frasi di prova** in `supabase/tests/assistente/` (JSONL, per ora 10
    esempi sul magazzino di prova): vanno raccolte quelle vere (almeno 200).
  - La chat (fase 1) è **in attesa** per scelta del titolare: si cerca un
    modello gratuito o economico prima di andare avanti.
- **Planimetrie, fase 1** (`0012_planimetrie.sql`, codice in
  `src/features/planimetrie/`):
  - **dentro il lavoro**: tabella `planimetrie`, più d'una per lavoro, che
    se ne va con il lavoro (cascata). Niente «location» separate per ora: i
    modelli riutilizzabili sono della fase 4;
  - **permessi**: le crea, modifica ed elimina il responsabile; i
    dipendenti le vedono (e le esportano) solo sui loro lavori
    (`miei_lavori()`). `lavoro_id` non cambia dopo l'inserimento e
    `revisione` la scrive solo il trigger. Vincoli nel database: nome non
    vuoto, origine nota, immagine solo in `planimetrie/…`, documento oggetto
    con `elementi` lista, al massimo 2 MB;
  - **disegno = JSON in metri** (`documento`, `versione: 1`, y verso il
    basso): `parete` (spezzata aperta o chiusa, con spessore), `zona`
    (poligono con genere: area, riservata, tecnica, passaggio), oggetti
    (porta, finestra, uscita, accesso, colonna, pilastro, ostacolo, palco,
    scala: centro, larghezza, profondità, rotazione, `specchio`), `quota`,
    `testo`. Ogni elemento ha già `livello` (oggi sempre `ambiente`): è il
    posto dei livelli della fase 2. `leggiDocumento` (in `modello.ts`)
    normalizza tutto ciò che arriva dal database o dalla bozza: un elemento
    sbagliato si scarta, non blocca l'editor;
  - **aperture nel muro**: porte, finestre, uscite e accessi si agganciano
    al muro più vicino; profondità = spessore del muro, il lato +y è
    «dentro», `specchio` = lato della cerniera;
  - **immagine di riferimento** nel bucket `foto`, cartella
    `planimetrie/<lavoro>/`: JPEG fino a 4096 px e sotto 4,8 MB (il bucket
    accetta 5 MB, solo jpeg/png/webp). Un PDF diventa immagine nel telefono
    con pdf.js (si sceglie la pagina). Il documento ne tiene posizione e
    larghezza in metri, dimensioni in pixel, opacità e visibilità.
    Sostituirla o toglierla aggiorna riga e documento insieme (con la
    revisione) e poi elimina il file vecchio; se il salvataggio fallisce si
    toglie il file appena caricato. Le regole del bucket sono quelle dello
    0009 (caricare ed eliminare: responsabile; leggere: utenti attivi, senza
    distinguere la cartella): un dipendente potrebbe aprire l'immagine di un
    altro lavoro solo conoscendone il percorso, che è casuale;
  - **scala verificata** (`scalaVerificata` nel documento): vera per il
    disegno a mano, falsa con un'immagine finché non si imposta la scala
    con una misura nota. Finché è falsa: misure con «≈», avviso in alto e
    nell'esportazione (niente scala 1:N né barra). «Solo l'immagine» scala
    lo sfondo, «Immagine e disegno» scala tutto;
  - **salvataggio**: automatico dopo 1,2 s di pausa, «con revisione»
    (`update … where revisione = r`, il trigger fa +1): 0 righe = qualcuno
    ha salvato da un altro dispositivo → avviso con «Tieni la mia» / «Carica
    l'altra». A ogni modifica una **bozza** nel telefono
    (`planimetria-bozza:<id>` nel localStorage): senza rete si continua a
    disegnare e si salva al ritorno della rete; se all'apertura la bozza è
    di una revisione vecchia, si sceglie quale tenere. Tornando con
    «Annulla» allo stato salvato la bozza si cancella;
  - **esportazione**: il disegno è un SVG (lo stesso componente `Disegno`
    di editor e anteprime) trasformato in immagine con un canvas, con
    `createRoot` + `flushSync` (`react-dom/server` gonfiava il pezzo di
    React caricato all'avvio). PDF con pdf-lib: A4 o A3, orientamento dal
    disegno, scala tonda (1:50, 1:100, 1:200…) con la barra e «stampa al
    100%». Il disegno nel PDF ha almeno 150 pixel per metro (non solo i
    200 dpi della carta: una pianta di 50 × 40 m a 1:300 ne avrebbe ~30),
    fatto a tessere da 4000 px (JPEG, al massimo 48 milioni di pixel per
    pagina), così ingrandendo si leggono simboli e sigle. Se la pianta
    intera è grande, dopo la prima pagina ci sono le **pagine di dettaglio**
    della zona dell'allestimento (o di tutto il disegno se non c'è
    allestimento) fino a 1:100, divise in più pagine solo dove c'è
    qualcosa, segnate e numerate in blu sulla pianta intera. PNG fino a 400
    pixel per metro e 12 milioni di pixel (una tela sola: sul telefono di più
    non si può). Il modulo di esportazione si scarica solo quando si apre;
  - **pdfjs-dist** in un pezzo a parte (`pdfjs`, ~440 kB), escluso dal
    precache del service worker: si scarica solo quando si importa un PDF
    (serve comunque la rete per caricare l'immagine);
  - **duplica** copia riga e immagine (`copy` dello storage) con il nome
    «(copia)»: utile per provare un'altra disposizione. Versioni e
    confronto veri sono della fase 4;
  - se lo 0012 non è stato eseguito, la card del lavoro lo dice al
    responsabile (`tabellaDbMancante` in `lib/supabase.ts`) e il resto
    della scheda funziona.
- **Planimetrie, fase 2 – allestimento** (`0013_planimetrie_allestimento.sql`;
  codice in `allestimento.ts`, `PannelloAllestimento.tsx`, `Simboli.tsx`,
  `Vista3d.tsx` di `src/features/planimetrie/`):
  - **documento versione 2**: `voci` è la legenda, cioè i **tipi** (sigla,
    nome, famiglia struttura/luci/audio/video/altro, uno dei 22 simboli,
    colore da 12 in ordine fisso, articolo del magazzino copiato come
    `{id, nome, codice}` perché si veda offline e nei file, ingombro; per le
    americane i pezzi diritti con la lunghezza, l'angolo e la base). Elementi
    nuovi, sempre `livello: 'allestimento'`: `americana` (spezzata aperta o
    chiusa, `quota` del lato inferiore, `torri`) e `apparecchio` (centro,
    rotazione, ingombro, `quota` del fondo, `quantita`, `numero` per tipo;
    il fronte guarda +y). Per il 3D: `parete.altezza` (4 m) e
    `oggetto.altezza` (secondo il tipo). `leggiDocumento` legge anche la
    versione 1; un elemento con un tipo che non c'è più fa ricreare il tipo
    come «Tipo mancante» (sigla «?») invece di sparire;
  - **app vecchie**: il trigger rifiuta un salvataggio che abbassa
    `documento.versione` (MS003, «aggiorna l'app»): un'app della fase 1
    rimasta in cache non cancella l'allestimento salvando. L'app apre in
    sola lettura, con un avviso, un disegno di versione più alta della sua.
    I disegni della versione 1 si salvano ancora come prima. In più
    `documento.voci`, se c'è, deve essere un elenco;
  - **livelli**: «Ambiente | Allestimento» sopra il disegno; si tocca solo il
    livello attivo, l'aggancio usa i suoi punti più quelli dei muri;
    l'allestimento si vede in trasparenza quando si lavora sull'ambiente e
    si può nascondere dal menu;
  - **americane** (dalla versione 3 sono strutture: vedi sotto): ogni tratto si compone con i pezzi del tipo
    (programmazione dinamica a passi di 5 cm: misura esatta con meno pezzi,
    altrimenti il minimo eccesso, segnalato); torri = un tratto verticale per
    vertice lungo quanto la quota, con la base; angoli = vertici interni
    (tutti se chiusa) più gli estremi con le torri. Scegliendo il primo pezzo
    arrivano anche gli articoli con lo stesso nome senza la lunghezza
    («Americana quadra 29 cm – 2 m»…), e la sezione si legge dal nome;
  - **apparecchi appesi**: entro 24 px (almeno 30 cm) da un'americana il
    punto va sul suo asse e la quota diventa quella dell'americana meno
    l'ingombro. «Appeso» = sull'asse e a quella quota (2 cm di tolleranza):
    segue l'americana quando la si sposta o la si alza; trascinato via torna
    a terra (o sul palco che ha sotto);
  - **materiale** per articolo: apparecchi × quantità (ledwall: moduli in
    larghezza × altezza), pezzi d'americana, angoli e basi, nell'ordine della
    legenda; i tipi senza articolo si elencano a parte. «Carica nel lavoro»
    passa a `useSalvaMateriale` tutte le righe del lavoro con la quantità
    portata al massimo tra lavoro e pianta: non riduce e non toglie mai. La
    disponibilità è `disponibilita()` nelle date del lavoro (escluso il
    lavoro stesso, meno i sub-noleggi): se non basta chiede conferma e le
    righe diventano `forzata`. Solo per lavori in opzione o confermati;
  - **vista 3D** con three.js 0.187 in un pezzo a parte (`three`, ~590 kB,
    147 kB compressi) escluso dal precache e salvato al primo uso (regola
    CacheFirst `librerie-pesanti`, insieme a pdf.js). Pianta (x, y) → scena
    (x, altezza, y), rotazione −θ. Si disegna solo mentre la vista si muove:
    un ciclo requestAnimationFrame acceso dal dito, dall'inerzia
    (OrbitControls con `enableDamping`, `zoomToCursor`) o dai passaggi
    animati tra le inquadrature (ease in-out, ~0,65 s) e spento appena
    `update()` dice che è ferma. Doppio tocco: raggio sulla scena (esclusi
    fasci, sigle e tralicci) o sul pavimento e volo a metà distanza.
    Muri trasparenti o pieni con i vani di porte e finestre, palco, scale,
    americane a traliccio con torri e basi, apparecchi per simbolo nei colori
    della legenda, fasci di luce fermati dai muri, sigle. Serve WebGL 2
    (altrimenti un messaggio); alla chiusura si libera tutto;
  - **file**: nel PDF una colonna di legenda accanto al disegno (170 pt su A4,
    220 su A3; con troppi tipi le righe si stringono e il resto rimanda alla
    pagina del materiale) e le pagine «Materiale dell'allestimento»; nel PNG
    la legenda a destra. Si può esportare anche senza allestimento;
  - **non fatti** (fase 4 o dopo): punti di appendimento e carichi, cavi,
    patch DMX, tipi condivisi tra planimetrie, kit.
- **Strutture, passo 1 – strutture come oggetti** (nessuna migrazione;
  codice in `allestimento.ts`, `ProprietaStruttura.tsx`,
  `PannelloAllestimento.tsx`, `Vista3d.tsx`):
  - **documento versione 3**: l'elemento `struttura` sostituisce
    `americana`: `nome`, `quota` (lato inferiore), `nodi` (punti) e `lati`
    `{a, b, curva}` (un grafo: aperta, chiusa ad anello o con più rami),
    `sostegni` `{voce, numero, lato, t}` (posizione lungo un lato, così
    seguono la struttura quando si sposta), `bloccata`, `nascosta`, `modello`
    (per il passo 2). `curva` è la freccia con segno (positiva = verso destra
    andando da a a b, con y verso il basso): un lato curvo è un arco. Il tipo
    (`voce` della famiglia struttura, simbolo americana / torre / elevatrice /
    motore) ha `pezzi` `{articolo, lunghezza, raggio}` (raggio 0 = diritto),
    `cubo`, `angolo`, `giunto` preferito (`cubo` | `angolo`), `braccio`,
    `campata`; per le torri `base` (`sleeve` e `top` non si
    usano più); per le elevatrici
    `altezzaMin`, `altezzaMax`, `portata`; per i motori `portata` e
    `accessori` `{articolo, quantita}` per punto. Una americana della
    versione 2 diventa una struttura con gli stessi punti; le sue torri
    diventano sostegni di un tipo «Torre …» nuovo con i pezzi e la base
    dell'americana. Il trigger dello 0013
    (non abbassare la versione) vale già per la 3: nessuna migrazione;
  - **giunti**: cubo dove si incontrano tre o più lati o dove c'è una torre;
    negli altri angoli il giunto preferito del tipo (se manca l'articolo,
    l'altro). Con una torre in americana tutti gli angoli sono cubi. Le
    misure dei lati le fanno i pezzi e i giunti (vedi «Montaggio con i
    pezzi veri»);
  - **composizione**: come nella fase 2 (passi di 5 cm, meno pezzi, minimo
    eccesso), ma a parità di pezzi vince il più lungo (4 m = 3 + 1, non
    2 + 2). I lati curvi usano solo i pezzi con quel raggio (tolleranza
    del 3 %, almeno 5 cm), altrimenti un avviso. Torri: pezzi verticali
    fino alla quota, base e, in cima, il cubo;
  - **avvisi** («Da verificare», indicativi, mai un calcolo strutturale):
    il grafo si taglia sui sostegni (union-find) e ogni tratto libero oltre
    la campata del tipo è segnalato (predefinita 6 m per sezioni sotto 35
    cm, 8 m da 35 cm in su), così come gli sbalzi oltre 1 m, i tratti
    senza sostegni (un traverso poggia sui lati dove arriva: la sua campata
    è solo la sua), la quota fuori dall'altezza minima / massima delle
    elevatrici, i pezzi curvi o i pezzi del magazzino mancanti;
  - **appesi**: un apparecchio è appeso se sta entro 2 cm dall'asse di un
    lato (anche curvo) e alla quota della struttura meno il suo ingombro.
    `trasforma(doc, prima, dopo)` porta gli appesi con la struttura quando
    si sposta, ruota, alza, allunga un lato, si toglie o aggiunge un punto
    (con la mappa dei lati che cambiano); duplicando si copiano anche loro;
  - **nascoste**: solo nel disegno, nell'aggancio e nel 3D (con i loro
    appesi); materiale, legenda e file le contano sempre. **Bloccate**: niente
    maniglie, spostamenti, sostegni né eliminazione finché non si sbloccano;
  - **interfaccia**: pulsante «Strutture» → elenco con le strutture
    (occhio e lucchetto, tocco = seleziona e centra la vista) e i tipi;
    strumento struttura con quota e «Su ogni angolo»; strumento sostegno che
    si aggancia alla struttura (e all'angolo entro 14 px); scheda della
    struttura (`ProprietaStruttura.tsx`) con misure, pezzi uniti per
    articolo, avvisi, lunghezza e raggio dei lati del punto scelto, sostegni
    e azioni. Il «+» a metà lato aggiunge un punto (non sugli anelli). Dal menu ⋯ «Strutture»
    apre l'elenco anche in sola lettura (senza i tipi);
  - **vista 3D**: lati curvi a segmenti, cubi sui giunti, torri con base
    e cubo in cima, elevatrici con stabilizzatori e forche, motori con la
    catena, sigle `T2.1` e il nome della struttura;
  - **bozza**: dopo un salvataggio riuscito, se intanto sono arrivate altre
    modifiche, la bozza locale si riscrive con la revisione nuova (prima
    restava quella vecchia e alla riapertura sembrava un conflitto);
  - **non fatti** (passi 2–4): procedura guidata con i modelli, controlli
    di carico, scheda nel 3D.
- **Strutture, passo 2 – strutture dalle misure** (nessuna migrazione;
  codice in `allestimento.ts`, `NuovaStruttura.tsx`, `scorte.ts`,
  `ProprietaStruttura.tsx`, `Editor.tsx`):
  - **misure = metri d'americana dritta per lato, giunti esclusi**: «ring
    15 × 8» = lati lunghi 3 + 3 + 3 + 3 + 3, lati corti 3 + 3 + 2, più 4 cubi
    (fuori tutto 15,58 × 8,58 con la F34). Il fuori tutto si mostra a parte;
  - **forme** (`FORME`): ring, dritta, portale (2 torri + traverso), ground
    support su 4 torri e su 6 (torre anche a metà dei lati lunghi, messa dove
    servono meno pezzi entro 1,5 m dal centro). Misure già pronte per forma;
  - **composizione con i pezzi liberi** (`componiLimitato`, zaino 0/1 a
    fasci): misura esatta, meno pezzi, a parità i più lunghi; i lati uguali
    prendono gli stessi pezzi; finiti i 3 m si passa ai 2 m e così via. Prima
    si tolgono i pezzi verticali delle torri. «Liberi» = `disponibilita()`
    nelle date del lavoro (escluso il lavoro), altrimenti i disponibili oggi,
    meno quello già sulla pianta (`scorteResidue`);
  - **proposte** (`proposteStruttura`): la misura chiesta se si fa esatta,
    altrimenti la più vicina sotto e sopra per lato (al massimo 3); se manca
    americana o giunti (non solo motori o torri, che si sub-noleggiano) anche
    la più grande che ci sta, a passi di 50 cm. Ogni proposta ha pezzi per
    lato, totale per lunghezza, giunti, sostegni, materiale completo con i
    liberi e cosa manca;
  - **sostegni proposti** (`posizioniConsigliate`): torri solo sugli angoli
    per portale e ground support; motori ed elevatrici sugli angoli e lungo
    i lati a distanze uguali entro la campata del tipo (ai 5 cm). Se in
    legenda non c'è un tipo adatto se ne crea uno, con gli articoli che
    sembrano giusti dal nome (base; paranco e portata in kg):
    da controllare;
  - **documento versione 4**: `Lato.pezzi` = lunghezze scelte, in ordine.
    `dettaglioStruttura` li usa finché la somma torna con il lato e i pezzi
    esistono nel tipo; se il lato cambia a mano (o lo spezza una torre) si
    ricompone come prima. Il trigger dello 0013 (non abbassare la versione)
    basta: nessuna migrazione;
  - **posa**: «Metti sulla pianta» → anteprima trasparente che segue il dito
    (o al centro dello schermo), «Ruota 90°», tocco = centro agganciato alla
    griglia; la struttura resta selezionata;
  - **modifica per misure**: nella scheda di una struttura nata da un modello
    (`modello` non nullo) lunghezza e profondità la ricompongono con le
    stesse regole (`richiestaDa` + `rifaiStruttura`): sostegni e appesi
    restano sugli stessi lati alla stessa frazione; se la misura non si
    chiude si sceglie tra le vicine. «Rimetti … secondo la campata»
    ridistribuisce i sostegni del tipo principale. Spostando un punto a mano
    la struttura diventa forma libera, come prima;
  - **non fatti** (passo 2c): «salva come modello», connettori per giunto,
    catena dei motori e punti d'appendimento.
- **Strutture, passo 2b – traversi e vista 3D che si tocca** (nessuna
  migrazione, documento sempre versione 4):
  - **ring con traverso** (forma `ring-traverso`): 1, 2 o 3 traversi
    paralleli al lato lungo o al corto, che dividono la misura in parti
    uguali. Dove il traverso tocca il lato nasce un nodo con un cubo a T
    (3 vie), uno per parte; agli angoli resta il giunto del tipo. Le misure
    sono sempre di americana dritta, giunti esclusi: «15 × 8, 1 traverso» =
    3 lati da 15 (3+3+3+3+3) e 4 tratti da 4 (3+1), 6 cubi. Un tratto che
    non si chiude esatto (tra angolo a 2 vie e cubo a T) si compone
    arrotondato per eccesso da `dettaglioStruttura`;
  - **«Aggiungi traverso»** nella scheda della struttura: due tocchi
    sull'americana (sul nodo se vicino, altrimenti ai 5 cm lungo il lato; il
    secondo punto si mette a squadra col primo se è lì vicino). Dal montaggio
    a pezzi veri lo fa `mettiTraverso`: va sulle giunzioni, con i suoi cubi. No sullo stesso lato, tra nodi già collegati o sotto i
    30 cm. La struttura diventa forma libera (`modello` nullo);
  - **vista 3D** (`Vista3d.tsx`): un solo motore per tutta l'apertura, la
    scena si rifà a ogni modifica senza muovere la camera. Ogni oggetto porta
    l'id dell'elemento (`userData.el`), le americane hanno una presa
    invisibile più grossa per il dito. Un tocco sceglie (struttura o
    apparecchio, evidenziati in giallo) e sotto si apre la stessa scheda della
    pianta (misure, quota, sostegni, traverso…); toccando il vuoto si lascia.
    Trascinando la struttura scelta la si sposta in piano ai 5 cm, con
    sostegni e appesi (i comandi della camera si fermano; con un secondo dito
    si annulla). «Aggiungi traverso» e «Aggiungi sostegno» funzionano anche
    qui, toccando l'americana (il punto si prende sul piano dell'americana,
    con la tolleranza in pixel di quel punto). «Annulla» e Ctrl+Z in alto;
    Esc lascia lo strumento, poi la scelta, poi chiude. Con un pannello sopra
    la vista resta aperta sotto, nascosta.
  - **sub-noleggi dalla pianta**: i pezzi già sub-noleggiati per il lavoro
    (non annullati) contano come liberi in «Nuova struttura» e nella modifica
    per misure (il database li tiene fuori dai liberi). Dove non bastano, nella
    proposta e nel «Materiale dell'allestimento», «Sub-noleggia quello che
    manca» apre il nuovo sub-noleggio già compilato con il lavoro e le
    quantità mancanti (`linkSubnoleggiaRighe`); l'editor salva uscendo. Le
    scelte di «Nuova struttura» restano per la sessione (`sessionStorage`),
    così tornando indietro si ritrovano;
  - **3D leggero** (`sincronizza` in `Vista3d.tsx`): la scena è fatta a pezzi,
    uno per elemento (più il pavimento), e si rifà solo il pezzo cambiato
    (gli elementi del documento non cambiano mai sul posto: stesso oggetto =
    uguale). I pezzi di ogni elemento si uniscono per materiale
    (`compatta` con `mergeGeometries`): 4 ring con traverso, motori e 40
    teste passano da 578 a 186 oggetti da disegnare; spostare una struttura
    costa ~1 ms invece di rifare tutto. Materiali e forme di base condivisi
    per tutta l'apertura, correnti delle americane a 6 lati. Sui telefoni
    (schermi fitti) niente antialiasing, e mentre la vista si muove la
    risoluzione scende a 1,25 e torna piena appena si ferma; niente
    `preserveDrawingBuffer` (l'immagine si salva subito dopo un disegno);
  - **gesti del 3D come una mappa** (Google Earth): al posto di
    `OrbitControls` un comando nostro (`creaMotore`), perché le librerie
    guardate non fanno girare e inclinare con due dita (camera-controls:
    un dito ruota, due avvicinano/spostano; `MapControls` di three.js: un
    dito sposta, due avvicinano e ruotano, niente inclinazione; harp.gl
    inclina solo con un pulsante; three.map.control solo sposta e avvicina).
    La vista è centro + distanza + giro + inclinazione. Un dito trascina la
    scena tenendo il punto preso sotto il dito (sul piano di quel punto, o
    del pavimento) e lasciato in corsa scivola ancora un po'; due dita
    insieme allargano/stringono attorno al punto tra le dita, girano con le
    dita e le seguono; due dita che salgono o scendono parallele inclinano
    (da dall'alto fino a quasi orizzontale); tocco con due dita allontana,
    doppio tocco avvicina. Col mouse: trascina = sposta, tasto destro (o
    Maiusc) = gira e inclina, rotella e pizzico del trackpad avvicinano
    verso il puntatore. Bussola in alto a destra: la freccia segna l'alto
    della pianta, toccandola la pianta torna dritta. Il centro non scappa
    lontano dal disegno;
  - **spostare nel 3D anche apparecchi e oggetti**: si trascina l'elemento
    scelto (strutture sul piano dell'americana, il resto all'altezza dove
    lo si prende), ai 5 cm. Lasciato, passa per la stessa funzione della
    pianta (`conSpostamento` in `Editor.tsx`): gli oggetti si appoggiano ai
    muri, le strutture si portano dietro gli appesi. Gli oggetti
    dell'ambiente (palco, colonne, ostacoli…) ora si toccano anche nel 3D;
  - **appendere o posare, pensando anche in altezza** (funzioni pure in
    `allestimento.ts`: `appendibile`, `trascinaApparecchio`,
    `posaApparecchio`, `testoPosa`, `trasformaOggetto`). Il formato del
    disegno non cambia (niente nuova versione né migrazione):
    - si appendono solo le cose che si appendono davvero (teste mobili,
      PAR, barre LED, blinder, strobo, sagomatori, line array, casse,
      proiettori, monitor video; ledwall e schermi solo dal pannello).
      Monitor da palco, sub, console, regia, quadri, seguipersona, macchine
      del fumo e «generico» restano sempre in basso;
    - trascinando un apparecchio, l'americana su cui finirebbe **si
      illumina** di giallo (nella pianta e nel 3D) e in alto una pillola
      dice «Si appende a Ring 1», «Va sul palco» o «Va a terra»; lasciando
      il dito succede quello che c'è scritto;
    - lontano dalle americane l'apparecchio va sulla superficie sotto il
      dito: a terra (quota 0) o sopra il palco (quota = altezza del palco),
      tenendo l'eventuale altezza propria (una cassa su stativo da 1,4 m
      portata sul palco da 1,2 m va a 2,6 m);
    - quello già appeso **scorre lungo la sua americana** senza staccarsi
      (tiene un po' di più), ma solo il tratto vicino: non salta sull'altro
      lato del ring;
    - un apparecchio a terra che ha già un'americana sopra (preso proprio lì
      sotto) non si appende appena lo si tocca: quell'americana torna buona
      quando il dito se ne allontana o ci si avvicina di almeno 8 px;
    - nella scheda dell'apparecchio appeso c'è «Metti a terra» (o «Metti
      sul palco»): scende nello stesso punto;
    - **il palco porta con sé quello che ci sta sopra**: spostandolo,
      girandolo o cambiandone l'altezza, le cose sopra lo seguono; se lo si
      cancella scendono a terra;
    - nel 3D la scelta col dito si misura in pixel sullo schermo (non più
      con la tolleranza della pianta vista dall'alto), quindi da lontano non
      si prende un'americana per sbaglio; i muri trasparenti non fermano il
      dito; trascinando il cielo la vista si sposta lo stesso; all'apertura
      il 3D inquadra palco, strutture e apparecchi (non tutta la sala);
  - **colonna dei pannelli, come Photoshop** (`Laterale.tsx`; lo stato,
    senza React, in `contestoLaterale.ts`): a destra una barra di icone
    (Elemento, Allestimento, Planimetria, più i pannelli aperti di passaggio
    come «Oggetti dell'ambiente»); toccandone una il suo pannello si apre a
    **metà pagina** con GSAP (di lato si srotola dalla barra, sul telefono
    sale dal basso). Un pannello alla volta: gli altri aperti restano com'erano
    dietro (pallino sull'icona) e si riprendono con un tocco; toccare l'icona
    di quello in vista riduce la colonna alla sola barra. Chiudendone uno si
    torna solo all'elemento scelto, mai a un pannello dimenticato dietro.
    Metà pagina è pannello **più** barra; sul computer la barra è larga 124 px
    (84 sotto i 1024 px) e il pulsante è uno solo, «Chiudi». Da 640 px di
    larghezza il pannello sta di lato: si allarga o si stringe trascinandone
    il bordo (si ferma da solo a un terzo, metà, due terzi; doppio clic =
    metà; il disegno resta visibile per almeno 120 px), la misura resta
    salvata. Sul telefono in verticale sale fino a metà; la maniglia lo porta
    a tutta pagina (tocco o trascinamento) e, tirata giù, lo riduce; in cima
    le icone diventano schede. Il pannello copre il disegno senza
    ridimensionarlo (niente scatti): l'elemento scelto che finirebbe sotto si
    porta nella parte libera, e gli avvisi si centrano lì. L'elemento scelto
    apre la colonna da solo, a meno che l'utente l'abbia appena ridotta (si
    tocca e si sposta in pace). Esc chiude il pannello in vista; con
    Allestimento o Planimetria in vista Ctrl+Z vale, Canc e Invio no.
    «Allestimento» ha in cima le schede Strutture | Legenda | Materiale
    (non più nella barra degli strumenti né nel menu); «Planimetria» è il
    vecchio menu ⋯. Nei pannelli i campi vanno su 2, 3 o 4 colonne secondo
    la larghezza del pannello (container query), non dello schermo. Fuori
    dall'editor lo stesso componente è un foglio dal basso;
  - **un solo pulsante acceso nella barra in basso**: `BarraStrumenti`
    accende l'elenco che si vede (`elenco`, calcolato nell'editor dalla
    colonna: catalogo degli oggetti, strutture o una famiglia) oppure lo
    strumento in uso, mai tutti e due. Il pulsante «Fine» non c'è più: si
    cambia strumento direttamente e quello acceso, toccato di nuovo, torna a
    «Seleziona»; «Fatto» o «Lascia stare» restano solo per gli strumenti senza
    un pulsante loro (allinea immagine, struttura da posare, traverso). Porte,
    finestre, uscite e accessi si scelgono nella barra, senza catalogo.
    L'utente cambia strumento con `scegliStrumento`, che prima tiene il
    disegno a metà (`tieniBozza`); `setStrumento` da solo lo butta;
  - **linee dritte** (`aggancia` in `aggancio.ts`): il tratto va sull'asse
    entro 12° (fino a 20° se è corto, 3° con la griglia spenta), sui 45° e a
    squadra col tratto prima entro 6°. Un vertice vicino ma fuori asse non
    piega più la linea: ci si ferma alla sua altezza; solo il primo punto del
    disegno si prende sempre, e chiudendo si raddrizza l'ultimo lato
    (`raddrizza` in `stanze.ts`). «Raddrizza» nella scheda mette dritti i lati
    entro 10°, con porte e muri attaccati che seguono. Prove: 5000 linee tirate
    con 10° di errore, tutte dritte; editor in Chrome col mouse e a 390 px;
  - **immagine sostituita o tolta**: il file vecchio si cancella, quindi
    `cambiaImmagine` mette l'immagine nuova anche nei disegni della storia:
    «Annulla» non la riporta indietro;
  - **3D nella stessa pagina**: «Pianta | 3D» in alto al posto del
    pulsante 3D; il 3D non è più una finestra sopra l'editor ma prende il
    posto della pianta, con la stessa intestazione (annulla e ripeti), la
    stessa colonna dei pannelli (l'elemento scelto si modifica lì, si apre
    l'allestimento senza uscire) e gli stessi tasti (Esc: strumento, scelta,
    poi torna alla pianta). Inquadrature, fasci, sigle, muri e «Salva
    immagine» in una barra di vetro in alto; bussola, legenda e strumento in
    uso in basso, sempre nella parte non coperta dal pannello;
  - **correzioni**: nel 3D un tocco fuori dall'americana col traverso non
    aggancia più un punto a caso; uno strumento di disegno chiesto dal 3D
    (es. «Metti sulla pianta») chiude il 3D e torna alla pianta;
    `eForma` accetta solo le forme vere (non «toString»);
  - **torri fatte di pezzi, come le americane** (documento versione 5,
    `0014_planimetrie_torri.sql`: controlla solo la forma dei campi nuovi;
    i disegni vecchi si leggono e le torri si compongono da sole):
    - una torre è `3 m + 2 m + base` (`componiTorre` in
      `allestimento.ts`: pezzi dal basso, altezza vera = somma). **Sotto una
      struttura arriva esattamente alla sua altezza e lì ci poggia il cubo
      dell'americana, che unisce la torre ai lati** (5 m = 3 + 2 + cubo):
      nessun pezzo spunta sopra, e il cubo si conta una volta sola, con la
      struttura. Regola decisa da chi monta: sostituisce il mezzo metro in
      più, lo sleeve block e la top section, che non si contano più (chi li
      usa li mette negli «articoli in più per ogni torre»). **Nei disegni
      vecchi il materiale delle torri cambia** (a 5 m: 3 + 2 al posto di
      3 + 3 o 3 + 2 + 0,5). Se i pezzi non fanno l'altezza (5,2 m) la torre
      viene al mezzo metro sopra, con un avviso e il tasto per portare lì
      l'americana;
    - dalla scheda della struttura un pezzo si sceglie e si cambia con un
      altro, si toglie o se ne aggiungono (`PezziTorre.tsx`): l'americana
      sale o scende con la torre, con quello che ha appeso (`conTorri`).
      I pezzi valgono per tutte le torri di quel tipo in quella struttura
      (`Struttura.torri`) finché fanno la sua altezza, altrimenti si
      ricompongono;
    - **torre in piedi da sola**: con lo strumento di una torre, toccando
      un punto libero (pianta o 3D, anche sul palco) nasce un elemento a sé
      (`Apparecchio` con `pezzi`, `alto` = somma): si sposta, gira,
      duplica e numera come il resto. Nasce di 6 m, o uguale all'ultima
      dello stesso tipo. Non si appende e «Rinumera» non la tocca (divide i
      numeri con le torri delle strutture);
    - nel materiale: pezzi, base e «articoli in più per ogni torre» (pesi,
      controventi…);
    - avvisi nuovi: base o cubo da scegliere, pezzi presi in prestito
      da un'americana di un'altra sezione, pezzi verticali mancanti;
    - **3D pezzo per pezzo**: `trattiStruttura` dice quali pezzi vanno su
      ogni lato e in che ordine, e la usano sia il conto del materiale sia il
      3D: quello che si vede è quello che si porta. Ogni pezzo ha i telai e
      i quattro giunti alle estremità; base a croce, o blocco se il nome
      dell'articolo parla di peso o zavorra; bracci degli angoli a 2 vie.
      Il pulsante «Pezzi» mostra la lunghezza su ognuno.
      Giunti, spine e coppiglie si vedono ma **non si contano ancora**.
- **Montaggio con i pezzi veri** (`montaggio.ts`, solo conti, niente React;
  documento sempre versione 5, nessuna migrazione). Regole di chi monta:
  - **i pezzi sono rigidi**: un 3 m resta 3 m. Lato = giunto + pezzi + giunto,
    mai il contrario. `lati[].pezzi` dice quali pezzi, in fila da `a` a `b`;
  - **una torre va su un angolo, su una punta o tra due pezzi**, mai a metà di
    un pezzo. Tra due pezzi il cubo si mette da solo e la struttura si allunga
    della sua larghezza (29 cm); quello che viene dopo si sposta, con gli
    appesi che restano sul loro pezzo. Tolta la torre, il cubo va via e tutto
    torna com'era. Motori e torri elevatrici stanno dove si vuole e non
    cambiano le misure;
  - **un anello deve chiudersi**: se un lato si allunga, quello di fronte
    prende lo stesso cubo o lo stesso pezzo (`taglio`). I lati di fronte hanno
    i pezzi a specchio, così le giunzioni si guardano (`aSpecchio`);
  - **sulla pianta**: con lo strumento della torre i punti gialli dicono dove
    può andare; trascinando un angolo si cambiano i pezzi, uno scatto alla
    volta, e il rettangolo resta rettangolo. Niente «+» sugli anelli;
  - **traverso**: parte e arriva sulle giunzioni, il punto giallo è quello
    dritto di fronte; se servono, prende i cubi del lato parallelo;
  - **disegno a mano**: restano i pezzi mostrati mentre si disegna (7 m → 3 +
    3 + 1) e i cubi si aggiungono (`soloPezzi`): 7 × 4 disegnato viene
    7,29 × 4,29. Negli anelli a L o a U i cubi che mancano vanno sul lato
    lungo, di fronte all'angolo interno (`chiudiConCubi`). Se non si chiude lo
    stesso, la struttura resta com'è disegnata e un avviso lo dice;
  - **scheda**: «Pezzi, lato per lato» (`LatiStruttura.tsx`), una fila per
    lato con pezzi e cubi in ordine. Un tocco su un pezzo: metti la torre dopo,
    cambialo, toglilo, aggiungine uno. Un tocco su un cubo: metti o togli
    torre o motore, o perché quel cubo è lì. Le azioni rare stanno in «Altre
    azioni»;
  - **disegni vecchi**: non cambiano aprendoli. Se le misure non tornano con i
    pezzi (di solito una torre a metà lato) la scheda lo dice e offre «Monta
    con i pezzi veri».
- **Stanze semplici e oggetti da evento** (documento versione 6,
  `0015_planimetrie_oggetti.sql`: controlla solo il campo nuovo
  `modello` degli ostacoli; i disegni vecchi si leggono senza cambiare):
  - **stanza**: si sceglie la forma (rettangolo, a L, a U, tonda) e si
    trascina da un angolo all'altro; due tocchi funzionano ancora. Con un dito
    si disegna, con due si sposta e si ingrandisce la pianta;
  - **cambiarla**: un muro si prende in qualunque punto e si spinge, gli
    angoli restano dritti (`Muovi gli angoli liberamente` li libera), la
    maniglia al centro sposta tutta la stanza. Porte e finestre seguono il
    loro muro, e se ne vanno con la stanza quando la si elimina;
  - **misure vive** (`MisureVive.tsx`): le pillole blu si toccano e ci si
    scrive la misura. Stanno fuori dai bordi dello schermo, dai comandi e
    dalle altre pillole, o si nascondono;
  - **muro scelto**: porta, finestra, rientranza, sporgenza, angolo in più,
    togli il muro. I conti sono in `stanze.ts` (solo funzioni, niente React);
  - **ostacoli, palco e zone** si disegnano e si allargano allo stesso modo:
    il bordo opposto resta fermo. Il tasto R gira di 90°;
  - **oggetti** (`arredi.ts`: nomi, misure, pezzi e simbolo in pianta): sono
    ostacoli con `modello`. Le transenne e gli altri oggetti in fila si
    trascinano e il numero esce da solo; le sedie riempiono il rettangolo.
    Spostando il palco si sposta anche quello che c'è sopra. **Non entrano
    nella lista del materiale**: servono al disegno. Un modello che l'app non
    conosce si vede come ostacolo semplice, con le sue misure;
  - **forme 3D** (`arredi3d.ts`): i mezzi vengono dal «Free Low Poly
    Vehicles Pack» di Raphael Gonçalves (Rgsdev) su OpenGameArt, di pubblico
    dominio (CC0: uso libero, anche in vendita, senza citare l'autore), messi
    in `modelli/veicoli.json` con la licenza in `modelli/LICENZA.txt`. Tutti
    gli altri sono disegnati dal codice. Per aggiungerne solo modelli CC0, e
    si scrive da dove vengono in quel file.
- **Persone e strumenti musicali** (`manichini3d.ts`; altri 32 oggetti del
  catalogo, nessuna migrazione): disegnati tutti dal codice, niente modelli
  presi da fuori. `manichino` prende i punti di gomiti, mani, ginocchia e
  caviglie, più i colori dei vestiti: una posa nuova sono pochi numeri. Gli
  attrezzi comuni stanno in `officina3d.ts` (`dentro` = pezzo inclinato).
  La folla è `varianti`: cinque persone diverse mescolate, ognuna disegnata
  una volta e ripetuta, con meno triangoli. `gira` = nasce già girato (sedie,
  tribuna e pubblico verso l'alto del foglio). Il fronte di tutti è verso +y.
- **Più elementi insieme** («Scegli più»; `gruppo.ts`, solo conti; documento
  sempre versione 6, la scelta non si salva):
  - il riquadro prende oggetti, apparecchi e scritte con il centro dentro, e
    stanze, zone, quote e strutture solo se ci stanno tutte: un riquadro
    dentro la sala prende le sedie e non la sala;
  - si sceglie nel livello in uso; «Anche l'allestimento» (o l'ambiente) li
    unisce. Strutture bloccate e nascoste non entrano;
  - `conSeguito` trova porte, appesi e cose sul palco: ognuno si sposta una
    volta sola, anche se è stato scelto insieme a chi lo porta. Una porta
    senza il suo muro si aggancia a quello vicino; una luce senza la sua
    americana si appende a quella che trova o va a terra;
  - un'eliminazione è un solo passo di «Annulla», che sta anche nell'avviso
    (sul telefono l'avviso copre i pulsanti in alto).
- **L'app sul computer** (da 1024 px, `lg:`; sul telefono resta com'era):
  - **menu fisso a sinistra** (`MenuPc.tsx`) con tutte le pagine scritte per
    intero, i contatori, i dati dell'azienda, le impostazioni ed «Esci»; la
    barra in basso c'è solo sul telefono. Le pagine a tutto schermo (editor,
    carico, rientro, scelta del materiale, stampa) non hanno il menu;
  - **niente pulsanti solo con l'icona** dove conta: «Indietro» e le azioni
    in alto mostrano il nome (è il loro `aria-label`: va scritto bene);
  - **scritte più grandi**: `text-nota` (12 px, 14 sul computer) e
    `text-mini` (10,5 e 13) al posto delle misure scritte a mano; anche
    `text-xs` e `text-sm` crescono. Sotto i 13 px solo il foglio del
    preventivo, che è quello di carta;
  - **parole da mouse**: `conMouse` (`lib/mouse.ts`) cambia «Tocca» in
    «Clicca» e i gesti a due dita nel tasto destro. I testi nuovi si scrivono
    per il dito e si passano da lì. Con il mouse la fotocamera di carico e
    rientro parte spenta;
  - «Indietro» (`useTorna`) sale alla pagina sopra se la pagina è stata
    aperta da un collegamento diretto; i moduli che si aprono dentro la pagina
    si portano in vista da soli (`inVista`);
  - gli **avvisi** stanno al centro della parte libera e sotto i comandi
    (`--centro-avvisi` e `--alto-avvisi`, scritte dall'editor);
  - **editor**: aprendo o chiudendo un pannello la pianta si rimpicciolisce e
    si sposta da sola nella parte libera; nel 3D si sposta l'immagine
    (`setViewOffset`: i clic restano esatti) e si riadatta l'inquadratura,
    a meno che la vista l'abbia mossa la persona. Pulsanti − + «Vedi tutto»,
    tasto destro per spostare;
  - **scritte sul disegno senza accavallarsi** (`scritte.ts`): ognuna ha più
    posti possibili e prende il primo libero, in ordine d'importanza. A
    schermo quelle senza posto si nascondono (ingrandendo tornano); nei file
    ci sono tutte, tranne le misure dei lati delle americane quando
    finirebbero sopra a un'altra scritta. Nelle miniature niente sigle;
  - **errori veri trovati guardando le pagine**: la dashboard contava anche i
    sub-noleggi riconsegnati; gli errori di Supabase si leggevano «[object
    Object]»; in fondo alle pagine la barra in alto diventava trasparente;
    «liberi −1» nelle proposte di struttura.
- **Americane dal catalogo, tappa 1** (`americane/`, documento versione 7):
  - **solo dati**: `americane/serie/*.json`. Una serie ha la sezione (la
    posizione dei correnti) e i pezzi; angoli e cubi dichiarano gli
    **attacchi** `{p, d, su}` (punto, direzione, dove guarda il «su» della
    sezione), simili ai «Magnet» di GDTF: metri, x a destra, y verso l'alto
    del foglio, z in su. Un tipo nuovo si aggiunge con un file (e una riga in
    `SERIE`), senza altro codice: lo prova una serie inventata;
  - **fonti**: Global Truss F34 e F33 misurate sui disegni ufficiali (solo
    misure, nessun modello 3D copiato). I «Ø» dei curvi sono il diametro
    esterno: il raggio sull'asse è mezzo diametro meno mezza sezione. Quello
    che non si sa è `da completare` e non si usa (F34 C30-85/95, angoli e pesi
    della S36R);
  - **scelta** (`giunti.ts`): si calcolano le direzioni vere dei lati, si
    prova ogni pezzo girato in tutti i modi (mai a specchio) e si confrontano
    i correnti, entro 1°. In ordine: scelto a mano (`nodo.giunto.pezzo`),
    libero in magazzino, in magazzino, cubo o angolo secondo il tipo. Nelle
    strutture nuove la scelta fatta con le scorte si scrive sul nodo, così non
    cambia da sola quando cambiano i pezzi liberi. Niente che va bene = tipo
    `manca`, mai un articolo sbagliato;
  - **ingombro per lato e per capo** (`ingombri`): viene dal pezzo. Lo leggono
    pianta, PDF, 3D, materiale e montaggio;
  - **serie copiata nel tipo** (`voce.serie`): il disegno non cambia se cambia
    il catalogo. I tipi fatti con le misure a mano ne hanno una ricavata
    (`serieDi`: sezione quadrata, cubo, angolo a 90°) e restano identici;
  - **torre a metà lato nelle serie senza cubo** (F33): lì va un pezzo a T e,
    di fronte, un dritto lungo uguale; togliendo la torre, il dritto prende il
    posto del pezzo a T;
  - **disegni di prima** (`converti.ts`): i nodi contati male si segnano
    `{vecchio, gradi}`; il pezzo resta nella lista con l'avviso finché non si
    preme «Correggi» o non si cambiano gli angoli. `apriDocumento` al posto di
    `leggiDocumento` per tutto quello che viene dal database o dal telefono;
  - **3D dai dati** (tappa 2), in tre passi: `forma3d.ts` dice di che tubi è
    fatto un pezzo (dritto, curvo, angolo, cubo) partendo da sezione e
    attacchi, senza sapere la marca; `posa.ts` mette i pezzi nello spazio
    leggendo lo stesso montaggio della pianta e del materiale; `americana3d.ts`
    li disegna con three.js. I primi due sono solo conti e si provano senza
    browser. Le forme sono ricavate dalle misure, non copiate dai produttori:
    il disegno delle diagonali è indicativo;
  - **giunti nel 3D**: a 2 vie i correnti si raccordano come allo specchio; a
    3 o più vie quelli opposti passano da parte a parte e quelli a squadra
    arrivano in fondo (al centro resta un cubo aperto). Dove manca il pezzo c'è
    un raccordo rosso con gli angoli veri, arancione per i giunti contati male;
  - **altezze** (`quote.ts`, `profilo`): la quota è il filo di sotto nel punto
    più basso; asse, fondo e filo di sopra di ogni altro punto vengono dai nodi,
    dalla pendenza, dagli archi e dalla sezione. Le chiedono lì motori, torri,
    apparecchi appesi, 3D, vista di lato e PDF;
  - **leggerezza**: pezzi uguali disegnati insieme, tre versioni secondo la
    distanza (22 e 50 m; da lontanissimo solo i correnti, ingrossati). Festival
    intero: 121 disegni e 17.800 triangoli, prima 140 e 64.000. Il dito tocca
    scatole invisibili, non i tubi;
  - **torre sotto un angolo con la gamba in giù**: la torre arriva dove comincia
    la gamba (per la C31 a 2 m sono 1,76 m), e i suoi pezzi si scelgono su quella
    misura;
- **Americane dal catalogo, tappa 3: altezze, pendenze, archi, vista di lato**
  (documento sempre versione 7, mai pubblicata prima; nessuna migrazione):
  - **dati**: solo campi in più, che mancano nelle strutture in piano.
    `nodo.z` = metri sopra il nodo più basso; `lato.piano` = gradi attorno alla
    corda da che parte sporge l'arco (manca = in piano come prima, 90 = in alto,
    -90 = in basso); `lato.giro` ora va di grado in grado;
  - **una geometria sola** (`americane/asse.ts`, `latiStruttura`): ogni lato è una
    linea o un arco nello spazio, con punto, direzione e «su» della sezione a
    ogni metro. Pianta, vista di lato, 3D, PDF, sostegni e appesi partono da lì;
  - **sezioni d'accordo** (`sezioni.ts`): dopo un cambio di altezza ogni lato
    gira sul suo asse quanto serve perché gli angoli combacino; se non si può il
    giunto «manca»;
  - **cosa si può fare** (`inAltezza.ts`, solo conti): alzare punti, inclinare,
    rimettere in piano, archi da raggio, altezza o gradi, e le proposte quando
    un arco non si fa con i pezzi veri (i curvi più vicini o dritti con angoli,
    con scritto cosa cambia). Scrivendo un'altezza l'americana tiene i suoi pezzi
    e in pianta si accorcia. In un anello a squadra o in un portale i lati in
    piano restano in piano (`saleCon`, `conMontanti`);
  - **vista di lato**: `vistaDiLato.ts` fa i conti (da che parte si guarda,
    punti uno dietro l'altro, agganci a piombo, in piano, sugli angoli del
    catalogo e sui raggi veri), `VistaLato.tsx` i gesti, `DisegnoLato.tsx` il
    disegno, che è lo stesso delle pagine «Viste di lato» del PDF;
  - **disegni di prima**: misurati uno per uno con la versione salvata, stessi
    pezzi, stesse posizioni, stessa lista;
  - **campate**: con archi, pendenze o montanti l'app conta solo i metri che si
    vedono dall'alto, e lo scrive. Un montante che non arriva a terra e un arco
    che va sotto terra sono avvisi;
  - **pubblicarla tutta insieme** (tappe 1, 2 e 3) dopo aver eseguito la `0016`.

## Risposte già date (da applicare negli step successivi)

- **Costi dei sub-noleggi nelle statistiche** (step 7, risposta del
  09/12/2026): **sì, come margine** del lavoro (fatturato − sub-noleggi),
  anche per cliente e per lavoro. Solo dentro l'app, mai nei preventivi né
  nel PDF. *(Applicata nello step 7.)*

## Domande ancora aperte (per ora valgono le scelte predefinite)

1. ~~In magazzino c'è rete?~~ **Sì, sempre** (risposta del 09/12/2026): uscita e
   rientro salvano subito ogni scansione, niente coda offline.
2. "Impegnato" va bene come descritto sopra?
3. Esiste già un inventario in Excel da importare? Ci sono già etichette/codici
   sui pezzi?
4. Strutture (le misure, i cubi preferiti con gli angoli a 2 vie possibili,
   i pezzi curvi, le torri ground support e i motori come articoli del
   magazzino sono confermati; le torri si montano a pezzi come le americane);
   giunti, spine e coppiglie: quanti per ogni attacco, e articoli separati o
   kit? Finché non si sa non si contano. Per ora valgono: campata indicativa 6 m per
   l'americana da 29 cm e 8 m da 35 cm in su, sbalzo massimo 1 m; torre
   alta almeno la quota + 0,5 m; «Nascondi» solo nel disegno e nel 3D
   (materiale e PDF le contano sempre); accessori dei motori scelti per
   ogni tipo di motore.
5. Nome definitivo dell'app e logo (ora: "Magazzino", logo provvisorio in
   `public/logo.svg`; dopo averlo sostituito: `npm run icone`).

## Note tecniche

- Lo schema SQL è stato provato su PostgreSQL 16 con una simulazione minima di
  Supabase (ruoli `anon`/`authenticated`, `auth.uid()`, `storage`): RLS,
  permessi per colonna, codici automatici e protezioni verificati.
- Dallo step 4 le migrazioni e gli script di prova si provano anche con
  PGlite (PostgreSQL in WebAssembly, `npm i @electric-sql/pglite` in una
  cartella temporanea, fuori dal progetto), simulando ruoli, `auth.uid()`,
  `storage` e i permessi predefiniti che Supabase dà su `public`. Verificati:
  0001 → 0008, magazzino, lavori, conflitti, riparazioni e uscite di prova,
  script di rimozione, `disponibilita()` come utente attivo e bloccata per
  `anon`; per lo step 5: apertura, avanzamento e chiusura con tutti gli esiti,
  gli errori attesi (doppia apertura, troppi pezzi, pezzo dismesso, scrittura
  diretta vietata) e lo storico; per lo step 6: carico, uscita, annullo,
  rientro parziale, danni, chiusura con mancanti o persi, ritrovati, verbale,
  disponibilità durante e dopo il rientro, errori attesi (`MS001`/`MS002`,
  pezzo fuori con un altro lavoro, mai uscito) e funzioni interne non
  chiamabili; per lo step 7: 0007, sub-noleggi di prova (e il rifiuto di
  rieseguirli), rimozione da entrambi gli script, liberi con un
  sub-noleggio collegato (riservato al lavoro) e senza lavoro (liberi in più
  per tutti), `carica_tutto` che non carica i sub-noleggiati, messaggio
  `MS002`, errori attesi (fornitore che non è fornitore, stato scritto
  direttamente, ritiro senza righe, modifiche a sub-noleggio chiuso,
  eliminazione, passaggio non permesso, `anon`); per lo step 8: le due
  funzioni della dashboard sui dati di prova (il conflitto di
  `conflitti_prova.sql` trovato uguale al conto a mano, i pezzi fuori dei
  lavori di `uscite_prova.sql`) e bloccate per `anon`; per lo step 10: 0009
  su un database con utenti già presenti e su uno vuoto (il primo utente
  diventa responsabile), cosa vede un dipendente (solo i suoi lavori, niente
  prezzi, clienti, preventivi, sub-noleggi, impostazioni, compensi altrui),
  cosa non può fare (creare lavori, cambiare stato, aggiungere materiale,
  dare per perso, caricare foto, cambiarsi ruolo o nome utente) e cosa sì
  (carico, uscita, rientro e chiusura sui suoi lavori, ritrovare), l'ultimo
  responsabile protetto, gli involucri da responsabile, `squadre_prova.sql`
  (senza dipendenti, poi con, rifiuto di rieseguirlo, rimozione, autisti
  presi dalla squadra), `0010_password.sql` con pgcrypto (password del
  responsabile e propria, formato bcrypt, attuale sbagliata, uguale, corta,
  lunga, spazi, persona inesistente, dipendente che prova a cambiare quella
  di un altro, funzioni interne e `auth.users` non raggiungibili, utente
  disattivato, `anon`), `0011_crea_articolo.sql` con pg_trgm (articolo
  serializzato con seriali e prezzi, a quantità, codice a mano, codici dei
  pezzi, storico, otto errori senza avanzi, dipendente e `anon` respinti,
  nota del carico solo nella transazione, ricerca dei simili sul magazzino
  di prova: chiave uguale, modello senza marca, errori di scrittura,
  codice, archiviati, limite; tutti gli articoli di prova con la chiave) e
  tutti i test precedenti rieseguiti sopra lo 0011. La Edge Function **non**
  è provata in locale. Per le planimetrie: `0012_planimetrie.sql` (20
  controlli: revisione e autore, conflitto rilevato, revisione e lavoro non
  scrivibili, i sei vincoli, dipendente che vede solo il suo lavoro e non
  crea, modifica né elimina, non assegnato, disattivato e `anon` respinti) e
  `planimetrie_prova.sql` (17 controlli: righe e lavori giusti, ogni
  elemento letto da `leggiDocumento` dell'app, misure della sala, rifiuto di
  rieseguirlo, rimozione che lascia le planimetrie vere, ricarica, cascata
  con `rimuovi_lavori_prova.sql`). Per l'allestimento:
  `0013_planimetrie_allestimento.sql` (16 controlli: da 1 a 2 e stessa
  versione sì, da 2 a 1 / senza versione / versione non numerica no con
  MS003 e disegno intatto, rinomina, versione 3 che blocca la 2, versione 1
  sopra versione 1, `voci` non elenco rifiutato, lavoro fisso, dipendente,
  seconda esecuzione che si ferma), i 20 controlli dello 0012 rieseguiti
  sopra lo 0013 e `planimetrie_prova.sql` con l'allestimento (45 controlli:
  blocco senza lo 0013, ogni elemento e tipo letto dall'app, 15 apparecchi
  appesi, quantità di ogni tipo, 84 moduli del ledwall, materiale calcolato
  con `allestimento.ts` dell'app — 12 pezzi da 3 m, 4 da 2 m, 2 da 1 m,
  4 cubi, 4 basi — tutto entro il magazzino di prova, ledwall «da
  scegliere», articoli mancanti che lasciano il tipo da scegliere).
- Le planimetrie si provano con Chrome senza finestra pilotato dal
  protocollo DevTools, su una pagina temporanea con un Supabase finto in
  memoria (55 controlli: selezione e misure, trascinamento dei punti,
  annulla/ripeti, muri a tocchi e con le lunghezze scritte, aggancio delle
  porte al muro, quote e zone, salvataggio e bozza, conflitto, esportazione
  PNG e PDF riletto con pdf.js, scala su un'immagine, procedura guidata con
  disegno e con un PDF vero, tocchi e pizzico, sola lettura del
  dipendente, rimozione dell'immagine, duplica). La pagina non resta nel
  progetto. Non provati: Supabase vero dall'app, fotocamera vera (anche
  HEIC), esportazione e condivisione su Safari per iPhone, uso offline su un
  telefono. L'allestimento ha la sua prova sulla stessa pagina (59
  controlli: livelli, tipi nuovi dal magazzino con i pezzi «fratelli» e il
  simbolo indovinato, americana a tocchi, apparecchi appesi e a terra con la
  numerazione, composizione, americana spostata e alzata con gli appesi,
  apparecchio staccato e duplicato, livello ambiente che non tocca
  l'allestimento, salvataggio in versione 2, legenda, «Carica nel lavoro»
  che non riduce e segna le forzate, vista 3D disegnata con SwiftShader
  (viste, rotazione, chiusura e riapertura, Esc), PDF A4/A3 di 2 pagine e
  PNG, disegno di versione più nuova in sola lettura, dipendente). Altri 23 per i ritocchi: simbolo e nome che seguono l'articolo da sub a line array, a cassa e ritorno, articolo senza indizi; «Cambia tipo» di un sub appeso con numero e misure del line array; secondo tocco che prende il sub sotto il line array; 3D con passaggio animato che si ferma, inerzia che si spegne, doppio tocco. Non
  provati: la vista 3D su un telefono vero (GPU, iPhone), le prestazioni con
  centinaia di apparecchi, «Carica nel lavoro» contro il Supabase vero.
- Strutture, passo 1: la logica pura (`modello.ts`, `allestimento.ts`) ha
  65 controlli in Node (conversione dalla versione 2 con le torri, giunti
  cubo / angolo, composizione 3 + 1, torri fino a quota + 0,5, lati curvi e
  raggio, lato curvato verso l'esterno, campate e sbalzi, appesi che
  seguono spostamento, rotazione, punto tolto e aggiunto, sostegni, torre a
  metà lato, nascoste, conti); `planimetrie_prova.sql` in versione 3 su
  PGlite sopra 0012 e 0013 ha 66 controlli (lettura e riscrittura identica,
  legenda, ring e pista con i pezzi — ring 8 × 3 m e 2 × 1 m, torri
  4 × (3 + 2), pista 2 × 3 m e 1 × 2 m — cubi, basi, paranchi
  con fasce, grilli e cavi di sicurezza, apparecchi appesi, una versione 2
  che non sovrascrive la 3 (MS003), ripetizione, magazzino mancante). In
  Chrome (pagina temporanea, 92 controlli in 17 parti): tipo d'americana
  dal magazzino, struttura a tocchi con misure, pezzi e avvisi, spostata e
  alzata con gli appesi, torre messa toccando la struttura, livello
  ambiente, salvataggio in versione 3, elenco Strutture, ruota / duplica /
  blocca / nascondi, punti, lati curvi e «+», motore in più, disegno della
  versione 2 convertito, 3D, PDF, versione 4 in sola lettura, dipendente.
  Non provati: Supabase vero, il tocco su un telefono vero, il PDF guardato
  a occhio.
- Torri a pezzi: 31 controlli in Node sui conti (torre da sola, sotto una
  struttura, alzata e riabbassata, salvata e riletta, versione 4, dati
  sporchi, avvisi, scorte, pezzi disegnati = pezzi contati), 14 sul motore
  3D (altezze, base, scelta, trascinamento, strumento a terra, sul palco e
  sull'americana, cartellini); `0014` e `planimetrie_prova.sql` su PGlite
  (disegno vecchio già presente, forme sbagliate respinte, MS003). Vista 3D
  e `PezziTorre` guardati con Edge senza finestra su pagine temporanee. Non
  provati: l'editor intero nel browser, Supabase vero.
- Americane dal catalogo, tappa 1: `npm run prova:americane` (oltre 180
  controlli: pezzi scelti, attacchi entro 1 mm, sovrapposizioni, struttura
  girata di 30 e 90°, circa 750 strutture con modifiche a caso, i 7 disegni
  di prova prima e dopo). L'editor guardato con Chrome senza finestra e un
  database finto, 1366 e 390 px; `0016` su PGlite, con un dipendente respinto.
  Non provati: Supabase vero, un telefono vero, pezzi veri col metro.
- Americane dal catalogo, tappa 3: `npm run prova:americane` ora fa 343
  controlli (montanti, gabbia a 8 angoli, archi in alto, in basso, inclinati,
  cerchio in piedi, pendenze, torri e luci all'altezza del loro punto, agganci
  della vista di lato, 480 trascinamenti a caso). Gesti, scheda, 3D e PDF provati
  con Chrome senza finestra e un database finto, a 1366 px col mouse e a 390 px
  con tocchi simulati. Non provati: Supabase vero, un telefono vero, pezzi veri.
- Stanze e oggetti: 50 controlli in Node sulla geometria delle stanze,
  `0015` e `planimetrie_prova.sql` su PGlite (forme sbagliate respinte, app
  vecchia fermata con MS003). L'editor intero guardato con Edge senza
  finestra e un database finto, a 1366 px col mouse e a 390 px con tocchi
  simulati: stanze, muri, misure scritte, rientranze, transenne, sedie, mezzi,
  ostacoli, zone, quote, 3D, PNG e PDF. Non provati: Supabase vero, un
  telefono vero.
- Più elementi insieme: 20 controlli in Node (`gruppo.ts`) e Edge senza
  finestra a 1366 px (riquadro, tocchi, Maiusc, Canc, Esc, due livelli) e a
  390 px con tocchi simulati. Non provato: un telefono vero.
- Barra degli strumenti: Chrome senza finestra e un database finto, a 1366 px
  col mouse e a 390 px con tocchi simulati: tutti i passaggi da un pulsante
  all'altro nei due livelli (uno solo acceso, il pannello giusto), muro e
  americana lasciati a metà, «Annulla» mentre si disegna, porte, oggetti, 3D,
  PDF di più pagine, immagine sostituita e poi «Annulla», dipendente in sola
  lettura. Non provati: Supabase vero, un telefono vero.
- Planimetrie di prova (sala, giardino, dieci eventi, festival): su PGlite
  `aggiorna_planimetrie_prova.sql` dà gli stessi disegni dei file nuovi
  partendo da quelli vecchi, la seconda volta non cambia niente, non tocca le
  altre planimetrie e lascia stare i pezzi spostati a mano; controllo
  automatico di oggetti che si toccano o passano i muri; tutte le strutture
  tornano con i pezzi. Guardate in pianta e in 3D a 1366 px, quattro anche a
  390 px. Non provato: Supabase vero.
- Le animazioni (fogli, pagine) si provano con Chrome senza finestra
  pilotato dal protocollo DevTools (WebSocket da Node, tempo reale): con
  `--virtual-time-budget` GSAP rallenta (lag smoothing) e i risultati
  ingannano.
- Dallo step 8 le schermate nuove si guardano anche con Chrome senza
  finestra (`--headless --screenshot`), su una pagina temporanea che
  mostra la dashboard con dati finti, nei due temi. La pagina non resta nel
  progetto.
- La catena dello scanner (QR generato → letto da ZXing WebAssembly) è
  provata in Node con `qrcode` e `zxing-wasm` sui codici veri dell'app.
- I tipi in `src/types/database.ts` per ora sono scritti a mano (solo le
  colonne che l'app legge).
- Nelle query con tabelle collegate si indica sempre la relazione con
  `!nome_fkey` (es. `ubicazioni!articoli_ubicazione_id_fkey`): `pezzi`,
  `movimenti` e `manutenzioni` collegano più tabelle insieme e senza
  indicazione Supabase potrebbe rifiutare la query come ambigua.
