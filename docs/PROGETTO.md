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
| AI 1 | Assistente AI, fase 1: motore e chat nel gestionale (testo), catalogo iniziale, bozza, importazione | da fare |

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
4. Nome definitivo dell'app e logo (ora: "Magazzino", logo provvisorio in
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
  è provata in locale.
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
