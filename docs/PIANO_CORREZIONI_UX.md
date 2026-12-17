# Piano di correzione: problemi trovati usando l'app (americane, ring e resto)

> Controllo fatto il 17 dicembre 2026 sul branch `claude/zealous-hopper-mlvgzg`
> (ultimo commit `0ab5747`). Ogni problema ha: come si riproduce, perché
> succede (file e riga), cosa fare, gravità. In fondo il piano a fasi e cosa
> dire oggi a chi usa l'app.

---

## Come è stato fatto il controllo

- `npm run build` (TypeScript) e `npm run lint`: **nessun errore**.
- `npm run prova:americane`: **379 prove a posto, 0 no**. I conti dei pezzi,
  degli angoli e degli scontri sono solidi: i problemi sono quasi tutti in
  **cosa l'app lascia fare (o non fare) all'utente**, non nei conti.
- L'app vera aperta nel browser (Playwright) con un **finto Supabase** che
  risponde a login, lavoro, articoli d'americana e planimetrie: provato da
  computer (1400 × 900) e da telefono (390 × 844, tocco), su un disegno vuoto
  e sul «festival estremo» (480 elementi, 37 strutture).
- Script sulle funzioni (`prove/carica.mjs`): traversi, anelli, punti,
  tratti cortissimi, tempi di calcolo.

**Non verificato** (serve un telefono vero o il database vero):
- esportazione PDF grande su **iPhone** (memoria);
- carico e rientro con la fotocamera, offline reale, due persone sulla stessa
  planimetria con il database vero;
- dati veri del magazzino (oltre 1000 righe, foto).

---

## Riassunto: le cose più importanti

| # | Problema | Gravità |
|---|---|---|
| 1.1 | Un'americana disegnata partendo da un ring **non si unisce**: l'app la mette da sola 30 cm più in alto, con un avviso verde | Alta |
| 1.2 | **Non esiste «Unisci strutture»**: due ring affiancati restano due, con un lato doppio e i cubi sbagliati nel materiale | Alta |
| 1.3 | Non si può **continuare** un'americana da una punta né fare un **ramo** da un punto | Alta |
| 3.1 | Un **traverso non si toglie più** (solo con Annulla subito dopo) | Alta |
| 8.1 | **Americane curve**: le proposte «Ecco come si può fare» quasi mai tolgono l’avviso (ring, portali, americane attaccate); la soluzione vera (arco tangente) non viene mai proposta | Alta |
| 2.1 | Il wizard «Nuova struttura» tiene le misure della forma di prima (portale da 15 m su 2 torri) e **non avvisa della campata** prima di metterla | Media |
| 2.5 | Le lunghezze scritte o disegnate vengono **arrotondate in silenzio** ai pezzi (7,3 → 7,5 m) | Media |
| 4.2 | La **vista salta** da sola (zoom diverso) quando si apre o chiude una barra o un pannello | Media |
| 6.1 | PDF del festival: **38 pagine, 16 MB, 12 s** sul computer; immagini da 4000 px, a rischio su iPhone | Media |

---

## 1. Unire le strutture (il problema più grosso)

### 1.1 Americana che parte da un ring: va a 5,30 m invece di unirsi — Alta

**Come si riproduce**
1. Allestimento → Strutture → Nuova struttura → Ring 15 × 8 a 5 m → Metti.
2. «Disegna un'americana» con lo stesso tipo, primo tocco sull'angolo del ring
   (il punto si aggancia proprio all'angolo), secondo tocco 4,5 m più in là →
   Fine struttura.
3. Avviso **verde**: «Americana 1 messa: 4,5 m. Sta a 5,3 m da terra: a 5 m
   passava dentro Ring 1».
4. Riportarla a 5 m dal pannello: rifiutato («passerebbe dentro Ring 1»).

**Perché**: il disegno si aggancia all'angolo del ring (`aggancia`,
`src/features/planimetrie/Editor.tsx:819`) ma poi nasce sempre una struttura
**nuova** (`mettiStruttura`, `Editor.tsx:847`); il suo primo pezzo tocca il cubo
del ring, quindi `alPosto` (`Editor.tsx:836`, `quotaLibera` in
`americane/scontri.ts`) la sposta all'altezza libera più vicina. Il risultato è
un'americana sospesa sopra il ring, che non si può montare, e nel materiale
manca il giunto a T o il cubo a 3 vie dell'angolo.

**Cosa fare**
- Se il primo (o l'ultimo) punto del disegno cade su un **nodo o su un lato
  di un'altra struttura dello stesso tipo e alla stessa altezza**, il tratto
  nuovo diventa un **ramo di quella struttura** (vedi 1.3), non una struttura
  nuova. Sull'angolo il giunto si rifà da solo (cubo o T), come già succede
  con «Aggiungi traverso».
- Se il tipo o l'altezza sono diversi: **non alzarla in silenzio**. Chiedere
  con due pulsanti: «Collegala a Ring 1» / «Mettila a parte a 5,30 m».
- Un avviso che sposta qualcosa non deve mai essere verde (vedi 2.7).

### 1.2 Manca «Unisci strutture» (ring affiancati, lato in comune) — Alta

**Come si riproduce**
1. Ring 15 × 8 → Duplica → la copia nasce 1,72 m più in là.
2. Sceglierla e trascinarla contro il primo per avere un lato in comune:
   «Ring 1 (2) passerebbe dentro Ring 1. È rimasta dove c'era posto»; si
   ferma a **36 cm**.
3. Il materiale conta **due lati da 8,29 m e 8 cubi**, dove montando si
   usano un lato solo e 6 cubi (4 d'angolo + 2 a T). Allungando poi un ring
   verso l'altro l'operazione è rifiutata.

Nel festival di prova si vede lo stesso limite: «Galleria d'ingresso arco
1/2/3», «Conchiglia palco B arco 1/2/3», «Torre PA» sono strutture separate
anche se nella realtà sono unite.

**Perché**: nel codice non c'è nessuna funzione che fonda due strutture
(`montaggio.ts` ha `unisci()` a riga 253, ma serve ad altro: unisce pezzetti
dentro la stessa struttura). In «Scegli più» le azioni sono solo Elimina,
Scegli tutto, Nessuno, Anche l'allestimento (`Pannelli.tsx`, `BarraInsieme`).

**Cosa fare**: una funzione `unisciStrutture(doc, a, b)` in `montaggio.ts`,
solo conti, con le sue prove:
1. **Condizioni**: stesso tipo d'americana (o stessa serie), stessa altezza
   nei punti che si toccano, nessuna delle due bloccata.
2. Mettere nodi e lati di B dentro A (indici spostati), con i suoi sostegni.
3. **Fondere i nodi** che coincidono (entro mezzo cubo).
4. **Lati sovrapposti** sulla stessa linea (il lato in comune): tenerne uno,
   spezzarlo dove finisce l'altro (`spezzaLatoIn`, `allestimento.ts`) così
   nascono i cubi a T.
5. Rimontare (`monta`, `giunti`) e spostare apparecchi appesi e sostegni con
   la loro `MappaLati` (`trasforma`).
6. Nome e numeri dei sostegni di A; rinumerare quelli di B.

Dove si usa:
- in **Scegli più** con due strutture scelte: «Unisci in una struttura»;
- trascinando una struttura **a contatto** con un'altra: un pulsante «Unisci a
  Ring 1» invece del solo «È rimasta dove c'era posto»;
- l'inverso, **«Dividi qui»** su un lato o un nodo (per separare un pezzo
  della struttura).

### 1.3 Non si continua da una punta, non si fa un ramo — Alta

**Come si riproduce**: disegnata un'americana a L, ci si accorge che manca un
tratto in fondo o un braccio a metà. Non c'è un comando per aggiungerlo: si
può solo trascinare la punta (allunga l'ultimo lato, non ne aggiunge uno) o
rifare tutto. «Aggiungi traverso» funziona solo **dentro** la stessa struttura,
tra due suoi punti.

**Cosa fare**
- Nella scheda della struttura, con un punto scelto: **«Continua da qui»**
  (riapre il disegno partendo da quel nodo, i tratti nuovi entrano nella
  stessa struttura).
- Con lo strumento di disegno, partire da un nodo o un lato di una struttura
  esistente fa la stessa cosa (vedi 1.1).

---

## 2. Creare americane e ring

### 2.1 Il wizard tiene le misure di prima e non avvisa della campata — Media

**Come si riproduce**: Nuova struttura → Ring (15 × 8 m) → passare a
**Portale**: propone un portale da **15 m su due torri**, anche se le misure
pronte sono 4–10 m. Lo stesso con Ground 4 torri (15 × 8). La proposta non
dice niente; solo **dopo** averla messa compare «Tratto libero di 15,29 m tra i
sostegni: oltre la campata indicativa di 6 m».

**Perché**: lo stato del wizard è unico per tutte le forme e si ricorda
(`PannelloAllestimento.tsx:133`, `leggiStatoNuova`); le proposte
(`proposteStruttura`, `NuovaStruttura.tsx:246`) controllano i pezzi liberi ma
non gli avvisi di campata.

**Cosa fare**: cambiando forma, se le misure sono fuori dalle misure pronte di
quella forma, riportarle alla prima misura pronta; mostrare nella proposta gli
avvisi di `avvisiCampate` (in arancione, prima di «Metti sulla pianta»).

### 2.2 «Lascia stare» dopo «Metti sulla pianta» lascia un tipo orfano — Bassa

Ground 4 torri → Metti sulla pianta → Lascia stare: il tipo **T3 «Torre
Americana»** resta nella legenda senza niente sulla pianta (il tipo nasce
prima che si tocchi il punto). Cosa fare: creare il tipo solo quando la
struttura viene posata, o toglierlo se si annulla e non è usato.

### 2.3 Il tipo d'americana resta «Americana» — Bassa

Scegliendo «Global Truss F34» dal catalogo il nome resta «Americana». Con più
tipi la legenda diventa «T1 Americana», «T4 Americana»… Cosa fare: proporre il
nome della serie (si può sempre cambiare).

### 2.4 Due Annulla per una struttura del wizard — Bassa

La struttura del wizard con un tipo nuovo (motori, torri) si toglie con un
Annulla, il tipo con un secondo. Cosa fare: una sola voce nella storia.

### 2.5 Lunghezze arrotondate ai pezzi senza dirlo — Media

Disegnando con «Lunghezza» 7,3 → destra, 4,1 → giù… → Chiudi ad anello:
«Ring 1 messa: 7,79 × 4,29 m». L'app ha usato 7,5 m (3 + 3 + 1 + 0,5) e 4 m
(3 + 1): è giusto (i pezzi sono rigidi), ma chi ha scritto 7,3 non lo sa.
Cosa fare: nell'avviso «Hai scritto 7,3 m: uso 7,5 m (3 + 3 + 1 + 0,5)» e
mentre si scrive la lunghezza mostrare le due più vicine (7 m / 7,5 m) da
toccare.

### 2.6 Tratti cortissimi e tratti che tornano indietro — Media

Provato con gli script (`nuovaStruttura` + `monta`):
- un tratto di 0,2 m (o due tocchi a pochi cm) diventa un pezzo da **0,5 m**;
- un punto doppio in mezzo al disegno aggiunge un pezzo da 0,5 m e un
  «angolo da 0°» che manca;
- un tratto che torna indietro sulla stessa linea dà «Manca un angolo a 2 vie
  da 0°».

L'editor scarta solo i punti identici (`Editor.tsx:925`). Cosa fare: scartare i
tratti più corti di metà del pezzo più piccolo e quelli che tornano indietro,
con un avviso («Tratto troppo corto: il pezzo più piccolo è 0,5 m»).

### 2.7 Avvisi verdi anche quando c'è qualcosa che non va — Media

«Messa» in verde anche quando la struttura è stata alzata (1.1), ha giunti che
mancano (triangolo a 60° senza l'angolo in magazzino) o una campata troppo
lunga. Cosa fare: avviso arancione con il primo avviso della struttura quando
`dettaglioStruttura(...).avvisi` non è vuoto.

### 2.8 Testi piccoli

- Triangolo (o anello non rettangolare): «Il lato di fronte cambia uguale,
  così l'anello si chiude» (`LatiStruttura.tsx:205`) non ha senso: mostrarlo
  solo per i rettangoli.
- Duplica: «copiata con 0 apparecchi appesi» (`ProprietaStruttura.tsx:246`):
  senza appesi dire solo «copiata».
- Con «Lunghezza» si va solo nelle 4 direzioni: aggiungere i gradi (45°, 60°,
  120°…) per chi non vuole toccare la pianta.

### 2.9 Eliminare un tipo elimina tutte le sue strutture — Bassa

«Eliminare il tipo T1 e i 2 elementi sulla pianta?» (`PannelloAllestimento.tsx:217`)
cancella ring e americane (`eliminaVoce`, `allestimento.ts:187`); gli apparecchi
appesi restano dove erano, sospesi. Cosa fare: proporre «Sostituisci con…»
(un altro tipo) prima di «Elimina tutto».

---

## 3. Modificare una struttura

### 3.1 Un traverso non si toglie — Alta

Ring → Aggiungi traverso: funziona bene (nascono i cubi a T, l'anello si
allunga uguale dai due lati). Ma poi:
- «Togli punto» sui due punti del traverso è **spento** senza spiegazione
  (`togliNodo` restituisce null con tre lati su un nodo, `allestimento.ts:859`;
  pulsante in `ProprietaStruttura.tsx:172`);
- non esiste «Togli lato» o «Togli traverso»;
- si torna indietro solo con **Annulla**, se non si è fatto altro nel frattempo.

Cosa fare: **«Togli questo lato»** nella scheda del lato (toglie il lato,
fonde i nodi rimasti con due lati, rimonta e rimette i cubi come prima, come
già fa `togliSostegni` per le torri). Quando un pulsante è spento, scrivere
perché.

### 3.2 «Apri l'anello» apre sempre l'ultimo lato — Media

`apriAnello` (`allestimento.ts:909`) toglie sempre `lati[lati.length - 1]`: nel
ring del wizard è il lato sinistro, in quello disegnato è quello di chiusura.
Non si sceglie quale aprire (per fare una U dal lato giusto), e su un ring con
traverso il comando sparisce. Cosa fare: «Apri qui» nella scheda del lato
scelto, valido anche con traversi.

### 3.3 Traversi storti accettati — Media

Un traverso da angolo ad angolo (diagonale) o tra due punti non di fronte
viene messo lo stesso, con un avviso giallo, e la struttura resta con **«2
giunti mancano»** e «non si chiude» (`posaTraverso`, `Editor.tsx:873`; provato
con `mettiTraverso`). Cosa fare: mostrarlo in anteprima rossa e chiedere, o
proporre il punto dritto di fronte più vicino.

---

## 4. Editor: vista, scritte, telefono

### 4.1 Due «Allestimento» uno accanto all'altro — Media

In alto c'è il selettore **Ambiente / Allestimento** (il livello) e a destra il
pulsante **Allestimento** (il pannello). Toccando il secondo da Ambiente si
apre il pannello che dice «Passa ad «Allestimento»», mentre la barra in basso
resta quella dei muri. Cosa fare: chiamare il pannello «Legenda e materiale»
(o «Progetto»), oppure aprirlo passando anche al livello Allestimento.

### 4.2 La vista salta da sola — Media

Dopo l'apertura o «Vedi tutto», ogni volta che compare o sparisce la barra di
disegno o un pannello la vista si **riadatta con uno zoom diverso**
(provato: da «1 quadretto = 1 m» a «0,5 m» premendo Esc dopo un disegno). È
l'effetto in `Editor.tsx:646` (si rifà `vistaAdatta` se `tuttoInVista`, anche
quando cambia solo l'altezza del foglio). Una volta, dopo Annulla, la vista si è
spostata di ~800 px (da riprodurre). Cosa fare: riadattare solo quando si apre
o chiude il pannello laterale, non quando cambia l'altezza per la barra in
basso; mai durante un disegno.

### 4.3 Cose sopra al disegno — Bassa

Il selettore del livello e «Un quadretto = …» coprono il nome della struttura
in alto; i pulsanti dello zoom coprono le sigle in basso a sinistra; gli
avvisi coprono il centro in alto. «Vedi tutto» non tiene conto di questi
ingombri. Cosa fare: margini in `vistaAdatta` per le barre in alto e in basso.

### 4.4 Scritte sovrapposte — Media

Da lontano sigle dei motori (T2.2, T2.11, T2.20 una sopra l'altra) e nomi
delle strutture si accavallano, sulla pianta e nella **prima pagina del PDF**
(festival: illeggibile). Cosa fare: nascondere le sigle sotto una certa scala e
spostare i nomi che si toccano.

### 4.5 Telefono — Media

- La barra in basso ha 8–9 strumenti: l'ultimo («Oggetti») è tagliato, e non si
  capisce che scorre.
- Nel foglio in basso la terza scheda è «Plani…».
- Gli angoli della struttura scelta (cerchi bianchi) stanno sopra i motori:
  difficile toccare quello giusto.

### 4.6 Mancano scorciatoie comuni — Bassa

Niente copia/incolla (Ctrl+C / Ctrl+V / Ctrl+D), niente frecce per spostare di
poco, in «Scegli più» non si può duplicare né allineare.

### 4.7 Vista di lato — Bassa

Un portale alto 5 m si apre con il righello fino a 22 m: la struttura è un
filo in basso. Cosa fare: aprire inquadrando la struttura.

### 4.8 Conferme del browser — Bassa

29 `window.confirm` in tutta l'app (planimetrie, rientro, carico, preventivi,
dipendenti…). Su iPhone mostrano l'indirizzo del sito come titolo e non si
possono rendere chiare. Cosa fare: un foglio di conferma dell'app (c'è già
`components/ui/Foglio.tsx`), con il pulsante pericoloso in rosso.

---

## 5. Salvataggio e lavoro in più persone

### 5.1 Conflitto: o la mia o la sua — Media

Il conflitto funziona (barra rossa «Un altro dispositivo ha salvato…», «Tieni
la mia» / «Carica l'altra»), ma è su **tutta** la planimetria: con «Tieni la
mia» si perde tutto quello che ha fatto l'altro (es. uno fa le luci, l'altro le
americane). Cosa fare, in ordine di fatica:
1. terza scelta **«Salva la mia come copia»** (usa `useDuplicaPlanimetria`);
2. dire chi ha salvato e quando;
3. avvisare in tempo reale che qualcun altro ha la planimetria aperta
   (Realtime, come già nel rientro).

---

## 6. Esportazione

### 6.1 PDF pesante — Media

Festival estremo, PDF A4: **38 pagine, 16,4 MB, 11,7 s** sul computer (sul
telefono molto di più). Ogni pagina è fatta di immagini JPEG da 4000 × 4000 px
(`creaFile.tsx:305-310`): è già pensato per liberare la memoria, ma su iPhone
4000 × 4000 è vicino al limite delle tele (16,7 milioni di pixel). Cosa fare:
- provarlo su un iPhone vero con il festival;
- una barra di avanzamento («pagina 12 di 38»);
- scelta «PDF leggero» (meno pixel per metro) per WhatsApp ed email;
- scritte e cartiglio come testo del PDF, non nell'immagine.

---

## 7. Resto dell'app

Aperte senza errori (con dati vuoti): Dashboard, Lavori, scheda lavoro,
Inventario, Altro, Calendario, Nuova planimetria, Scansiona, Carico, Rientro.
Date in ora locale (`lib/date.ts`) e numeri con la virgola (`lib/numeri.ts`)
sono gestiti bene. Con dati veri restano da provare: carico e rientro con la
fotocamera e più telefoni, preventivi in PDF, statistiche con più di 1000
righe. Da fare in una sessione con i dati di prova (`supabase/dati_prova/`) su
un progetto Supabase di prova.

---

## 8. Americane curve (aggiunto dopo la segnalazione: «confuse, l'avviso resta»)

Controllato con script sulle funzioni vere (`inAltezza.ts`: `proposteArco`,
`usaProposta`, `arcoEsatto`), su catalogo Global Truss F34 completo e archi
che sporgono verso l'esterno. Ogni proposta è stata applicata come fa il
pulsante e poi ricontrollata.

### 8.1 Le proposte «Ecco come si può fare» non tolgono l'avviso — Alta

Dopo aver toccato una proposta, nella grande maggioranza dei casi il lato
resta «Così com'è non si fa con i pezzi veri», spesso con un angolo mancante
in più. Risultati:

| Struttura | Proposte con i curvi che diventano esatte |
|---|---|
| Arco da solo (non attaccato a niente) | 3 su 3 ✔ |
| Ring 8 × 4 con un lato corto curvo (freccia 0,8 / 1,5 / 2,5 m) | 0 su 9 |
| Ring a stadio (due lati curvi) | 0 su 3 |
| Ring con il lato lungo curvo | 0 su 3 |
| Portale con arco in alto sui montanti | 0 su 3 |
| Americana a 3 tratti con quello in mezzo curvo | 1 su 3 (e restano 2 angoli da 149,6° che non esistono) |

Le prove automatiche (`prove/americane.mjs`, «raggio che non esiste») provano
solo l'arco da solo: per questo sono tutte verdi.

**Perché**
1. **In un anello la corda non può cambiare**: `conCorda` (`inAltezza.ts`)
   restituisce null quando il lato è in un anello; allora la proposta piega
   l'arco con il raggio del curvo ma sulla stessa corda, e i gradi che vengono
   (es. 116°) non sono una somma di pezzi (45°, 90°…). Il titolo dice
   «2 × F34R25-45» ma la struttura non è fatta con quei pezzi.
2. **Agli estremi dell'arco serve un angolo che non esiste**: dove l'arco
   incontra un lato dritto non è tangente, e il giunto diventa un angolo da
   148°, 133°, 126,6°… Le proposte lo sanno (`quantiMancano`) ma vengono
   mostrate lo stesso, e «Cambia:» lo dice solo se i giunti mancanti
   **aumentano**.
3. Nei pezzi con giunti ai capi il conto fa al massimo **2 giri**
   (`for (let giro = 0; giro < 2; giro++)`) e, se non torna, la proposta
   passa comunque se la struttura «si chiude» (`r.chiude`): non si
   controlla `arcoEsatto` sul risultato.
4. **Proposte doppie**: «2 × F34R25-45» e «3 × F34R25-45» danno la stessa
   identica struttura (la corda è ferma, conta solo il raggio).
5. **Raggio sotto metà corda**: con un curvo R15 o R20 (raggio 1,36 / 1,86 m)
   su una corda di 4 m, `frecciaDa` fa un mezzo cerchio da 2 m di raggio: il
   titolo promette «F34R20-90» e poi compare «Nessun pezzo curvo di raggio 2 m
   nel tipo».

### 8.2 «Curvo in piano» su un ring parte già sbagliato — Alta

Ring 8 × 4 → lato corto → Forma «Curvo in piano»: l'app sceglie il raggio
del curvo più piccolo adatto (`frecciaIniziale`) ma tiene la corda di 4 m →
arco non esatto e 2 angoli mancanti **subito**. Ogni curva su un ring nasce
con l'avviso arancione.

### 8.3 La soluzione giusta esiste ma l'app non la propone — Alta

Un ring «a D» montato davvero (mezzo cerchio **tangente** ai lati dritti,
larghezza = 2 × raggio, es. 3,71 m con 2 × F34R20-90) è calcolato
**perfettamente** dall'app: arco esatto, nessun giunto in mezzo, niente
avvisi. Ma non c'è modo di arrivarci: né «Curvo in piano», né le proposte
cambiano la larghezza del ring per far combaciare l'arco.

### 8.4 Disegnare le curve è macchinoso — Media

- Lo strumento di disegno fa solo tratti dritti: per una curva si disegna
  dritto, si sceglie il lato, poi «Forma» e i numeri (raggio, freccia, gradi).
- In pianta l'arco **non si trascina** (si può solo nella vista di lato, dove
  si ferma sui raggi veri: `tiraArco`, `raggiCurvi`).
- Non c'è «Arrotonda questo angolo» (un angolo a 90° che diventa un curvo da
  90°), che è il caso più comune.
- La scheda dice «non si fa» ma non dice **perché** (i gradi non tornano?
  manca l'angolo agli estremi?).

### Cosa fare

1. **Mai una proposta che lascia l'avviso** (piccolo, subito): in
   `proposteArco` tenere solo le proposte dopo le quali `arcoEsatto` è vero e
   i giunti mancanti non aumentano; togliere quelle doppie (stessa struttura);
   niente raggi sotto metà corda se la corda non può cambiare. Meglio nessuna
   proposta, con la spiegazione, che una che non funziona.
2. **Proposta «tangente» per prima**: arco che parte e arriva in linea con i
   lati vicini (gradi = quanto gira la struttura in quel punto: 180° per la
   punta di una D, 90° per un angolo arrotondato), con il raggio vero più
   vicino; la corda diventa 2·R·sen(gradi/2) e la struttura si adatta.
3. **Negli anelli cambiare la larghezza**: per far tornare la corda spostare
   insieme i nodi da quella parte e allungare o accorciare i lati vicini,
   come già fa `lungoLato` per i ring rettangolari («il lato di fronte cambia
   uguale»). Dire nella proposta cosa cambia («il ring diventa largo 3,71 m»).
4. **«Curvo in piano» su un ring** = proposta tangente già applicata (con le
   misure che cambiano scritte nell'avviso), non un arco qualsiasi.
5. **Scheda del lato**: dire il motivo («i gradi vengono 116°: con curvi da
   45° servono 90° o 135°» / «all'estremo serve un angolo da 148°: non c'è»).
6. **«Arrotonda angolo»** nella scheda di un punto a 90° (e 45°…), e una
   maniglia per trascinare l'arco anche in pianta, che si ferma sui raggi veri.
7. **Prove nuove** (gruppo «Curve in strutture vere» in `prove/americane.mjs`):
   per ring con lato corto curvo, stadio, lato lungo curvo, portale con arco,
   americana con tratto curvo → ogni proposta applicata con `usaProposta`
   deve dare `arcoEsatto` vero e nessun giunto mancante in più; ring 8 × 4 →
   «Curvo in piano» → nessun avviso; un ring a D tangente viene proposto.

---

## Piano di lavoro a fasi

Ogni fase si chiude con `npm run build`, `npm run lint`,
`npm run prova:americane` (con le prove nuove) e il README aggiornato.

**Fase 1 — Trappole e piccoli bug (1–2 giorni)**
- 1.1 niente alzata in silenzio: domanda «Collega / Metti a parte»;
- 2.6 tratti cortissimi e all'indietro; 2.7 avvisi arancioni; 2.8 testi;
- 2.2 tipo orfano; 2.4 un solo Annulla; 3.3 traversi storti;
- 4.1 nome del pannello.
- Prove nuove: «tratto di 0,2 m rifiutato», «traverso diagonale non messo».

**Fase 2 — Unire, continuare, dividere (3–5 giorni)** — la più importante
- `unisciStrutture` (1.2), «Continua da qui» e rami dal disegno (1.3, 1.1),
  «Togli questo lato» (3.1), «Apri qui» (3.2), «Dividi qui».
- Prove nuove in `prove/americane.mjs`, gruppo «Unire due strutture»: due ring
  con un lato in comune → 1 lato e 6 cubi (4 + 2 a T); americana dall'angolo
  di un ring → cubo a 3 vie, stessa altezza; unire e poi dividere → si torna
  com'era; appesi e sostegni seguono; tipo diverso o altezza diversa → rifiuto
  con spiegazione.

**Fase 2b — Americane curve (3–4 giorni)**
- Subito il punto 1 di «Cosa fare» in 8 (nessuna proposta che lascia
  l’avviso, niente doppioni): si può fare anche insieme alla fase 1.
- Poi proposta tangente, anelli che cambiano larghezza, «Curvo in piano» che
  nasce giusto, motivo scritto nella scheda, «Arrotonda angolo», arco
  trascinabile in pianta; prove del gruppo «Curve in strutture vere».

**Fase 3 — Editor più tranquillo (2–3 giorni)**
- 4.2 vista che non salta; 4.3 ingombri; 4.4 scritte; 4.5 telefono;
  4.7 vista di lato; 2.1 wizard; 2.5 arrotondamenti; 2.3 nome del tipo;
  2.9 sostituisci tipo; 4.6 scorciatoie.

**Fase 4 — Salvataggio ed export (2 giorni)**
- 5.1 «Salva la mia come copia» e chi ha salvato; 6.1 avanzamento e PDF
  leggero; 4.8 conferme dell'app.

**Fase 5 — Verifica sul campo**
- Un iPhone e un Android veri: festival in PDF, disegno di un ring con le dita,
  due telefoni sulla stessa planimetria.
- Tenere nel progetto le prove nel browser usate per questo controllo (finto
  Supabase + Playwright, in `prove/`), per ripeterle a ogni modifica
  dell'editor.

---

## Cosa dire oggi a chi usa l'app

- **Due ring con un lato in comune**: usare «Nuova struttura → Ring con
  traverso» (una struttura sola), non due ring affiancati.
- **Un'americana attaccata a un ring**: disegnarla come traverso del ring
  («Aggiungi traverso») se sta dentro; se esce fuori, per ora non si può
  collegare: controllare a mano cubi e giunti nel materiale.
- **Forme a L, U, zig-zag**: disegnarle tutte in una volta, punto dopo punto,
  senza staccare.
- **Ring con un lato curvo**: per ora farlo largo 2 volte il raggio del curvo
  (es. 3,71 m con i curvi R20 da 90°), così l’arco è un mezzo cerchio che
  combacia con i lati dritti; non fidarsi delle proposte finché l’avviso
  resta.
- **Traverso messo per sbaglio**: Annulla subito, prima di fare altro.
- **Misure**: le lunghezze diventano sempre una somma dei pezzi del tipo (con
  il mezzo metro: multipli di 0,5 m). Leggere le misure nell'avviso dopo aver
  messo la struttura.
