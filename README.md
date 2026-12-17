# Magazzino Service

Web app privata per gestire il magazzino del service audio, luci e video:
inventario, lavori, disponibilità per date, uscita/rientro con scansione QR,
sub-noleggi e manutenzione. Si installa sul telefono come un'app (PWA).

> **Stato:** step 1–10: accesso, app installabile,
> inventario con foto, codici QR, scanner e consultazione offline; clienti e
> fornitori, lavori con il loro materiale, preventivi in PDF, statistiche,
> disponibilità per date, riparazioni, carico in uscita e controllo del
> rientro con la scansione, mancanti e verbali, sub-noleggi con il margine dei
> lavori, dashboard con le uscite e i rientri di oggi e domani e tutto ciò che
> va sistemato. Dallo step 10: **dipendenti** con il loro accesso, squadre e
> compensi per lavoro, calendario, **furgoni** con autista e scadenze.
> **Planimetrie** dei lavori (fase 1): disegno a mano o ricalcato su foto,
> mappa o PDF della location, scala da una misura nota, muri, porte, uscite,
> colonne e ostacoli, esportazione in PDF in scala o in immagine.
> **Allestimento** (fase 2): americane con torri, luci, audio, ledwall e
> video sulla pianta, tipi con sigla, simbolo e colore nella legenda, lista
> del materiale caricata nel lavoro con un tocco, vista 3D. Poi le
> **strutture** (americane, ring, portali, anche curve) come oggetti con
> nome, misure e pezzi, torri ground support, torri elevatrici e motori
> messi sotto la struttura, con avvisi indicativi su campate e sbalzi.

---

## Indice

- [Usare l'app (manuale breve)](#usare-lapp-manuale-breve)
1. [Cosa serve](#1-cosa-serve)
2. [Preparare il database (Supabase)](#2-preparare-il-database-supabase)
3. [Mettere l'app online (Vercel o Netlify)](#3-mettere-lapp-online-vercel-o-netlify)
4. [Installare l'app su iPhone e Android](#4-installare-lapp-su-iphone-e-android)
5. [Gestire gli utenti](#5-gestire-gli-utenti)
6. [Provare l'app sul computer (facoltativo)](#6-provare-lapp-sul-computer-facoltativo)
7. [Aggiornamenti del database](#7-aggiornamenti-del-database)
8. [Come è fatto il progetto](#8-come-è-fatto-il-progetto)

---

## Usare l'app (manuale breve)

Quattro schede in basso, più **Scansiona** al centro (sempre sotto il pollice).

**Dashboard: cosa c'è da fare.** In alto le uscite e i rientri di **oggi** e
**domani**, con l'ora; in rosso quello che è in ritardo. Il pulsante sulla
riga porta dritto al carico o al rientro. Sotto, un riquadro per ogni cosa da
tenere d'occhio (ritardi, mancanti, conflitti, materiale fuori, da riparare,
opzioni da decidere, preventivi senza risposta, sub-noleggi): toccalo per
vedere la lista. In fondo il grafico dei prossimi 14 giorni.

**Un lavoro, dall'inizio alla fine**
1. **Lavori → +**: nome, cliente, date di uscita e di rientro, luogo. Nasce
   come **opzione** (tratteggiata): blocca il materiale solo «in arancione».
2. **Materiale**: dalla scheda del lavoro scegli gli articoli e le quantità.
   Se qualcosa non basta in quelle date, l'app lo dice subito: **rosso** =
   non basta, **arancione** = basta solo se salta un'opzione. Con «Manca
   materiale? Sub-noleggia» prepari il sub-noleggio già compilato.
3. **Preventivo**: «Crea preventivo» copia il materiale con i prezzi di
   listino. Puoi cambiare giorni, coefficiente, sconto o scrivere il tuo
   prezzo finale; poi «Salva e apri il PDF» e lo mandi al cliente. Segnalo
   **inviato**, poi **accettato** o **rifiutato**.
4. **Conferma** il lavoro quando il cliente dice sì.
5. **Carico** (il giorno dell'uscita): «Prepara carico». Inquadra i codici
   QR dei pezzi uno dopo l'altro; per i cavi e il materiale a quantità usa il
   contatore. Senza fotocamera: «A mano», poi spunta le righe col dito (o
   «Carica tutto»). Un pezzo non previsto o di troppo: l'app chiede se
   aggiungerlo. Alla fine **Conferma uscita**: il lavoro diventa «fuori».
6. **Rientro**: «Controllo rientro» e scansiona quello che torna; la lista si
   spunta da sola (verde = ok, giallo = già letto, rosso = non è di questo
   lavoro). Un pezzo rotto: **Segnala danno**, va in «Da riparare». Puoi
   interrompere con «Continua più tardi», anche da più telefoni insieme.
   **Chiudi rientro**: se manca qualcosa scegli se resta **da cercare**
   (rimane in rosso sul lavoro e in dashboard finché non lo ritrovi) o se è
   **perso**. Il verbale si condivide come testo.
7. **Chiudi lavoro** quando è tutto a posto.

**Altre cose utili**
- **Scansiona** un codice qualsiasi: apre la scheda del pezzo. Se il pezzo
  è fuori con un lavoro, puoi segnarlo rientrato da lì.
- **Inventario**: cerca, filtra, apri la scheda di un articolo (foto, pezzi,
  codici QR da stampare, storico, lavori in cui è uscito).
- **Riparazioni** (Altro → Da riparare): «Segnala guasto», poi «in
  riparazione» e chiusura con esito e costo.
- **Sub-noleggi** (Altro → Sub-noleggi): materiale preso da un altro
  service. Prenotato → ritirato → riconsegnato, con il costo: nelle
  statistiche diventa il **margine** del lavoro (mai nel preventivo).
- **Statistiche** (Altro): fatturato, margine, articoli più noleggiati,
  clienti e fornitori, per periodo.
- **Senza rete** si consulta quello che è già stato aperto (inventario,
  lavori, rubrica); carico, rientro e modifiche vogliono la rete.

**Squadra e furgoni (responsabile)**
- **Dipendenti** (Altro → Squadra e mezzi → Dipendenti e compensi → **+**):
  nome, nome utente (proposto dal nome), password (generata, la puoi
  cambiare), telefono. Alla fine «Condividi» manda nome utente e password
  alla persona su WhatsApp. Dalla sua scheda: modifica, nuova password,
  disattiva, e i suoi compensi.
- **Squadra del lavoro**: nella scheda del lavoro, card **Squadra** → «Aggiungi».
  Scegli la persona (l'app avvisa se in quelle date è già su un altro
  lavoro), la mansione e il **compenso** per quel lavoro.
- **Compensi**: quando paghi, «Segna pagato» (sulla squadra del lavoro o
  nella scheda della persona, anche «Tutti pagati»). Altro mostra quanto
  devi ancora in tutto.
- **Furgoni** (Altro → Furgoni): nome, targa e le scadenze di assicurazione,
  revisione e bollo. Sul lavoro, card **Furgoni** → «Aggiungi»: scegli il
  furgone (avviso se è già fuori in quelle date) e l'autista. Le scadenze
  entro 30 giorni compaiono in dashboard.
- **Calendario** (icona in alto in Lavori, o Altro): il mese con tutti i
  lavori; con «Di chi» vedi le date di una persona.

**Planimetrie del lavoro (responsabile)**
- Nella scheda del lavoro, card **Planimetrie** → «Nuova planimetria».
  Scegli da dove partire:
  - **Disegno a mano**: una stanza rettangolare con le sue misure
    (larghezza, lunghezza, spessore dei muri) o un foglio vuoto;
  - **Foto del sopralluogo**, **Immagine satellitare** (una schermata della
    mappa con la barra della scala: il link apre la mappa sul luogo del
    lavoro) o **Planimetria esistente** (immagine o PDF, di cui scegli la
    pagina). L'immagine resta sotto il disegno e ci ricalchi sopra.
- **La scala prima di tutto.** Su un'immagine le misure non valgono finché
  non imposti la scala: in alto resta «Scala non verificata» e le misure
  hanno «≈». Strumento **Scala**: tocca l'inizio e la fine di qualcosa di cui
  sai la misura (un muro, una porta, la barra della mappa) e scrivi quanto
  misura davvero. «Solo l'immagine» adatta l'immagine al disegno, «Immagine e
  disegno» ridimensiona tutto.
- **Fare una stanza**: strumento **Stanza**, scegli la forma (rettangolo, a L,
  a U, tonda) e trascina da un angolo all'altro. Poi:
  - per **allargarla o stringerla** prendi un muro e spingilo;
  - per la **misura esatta** tocca il numero blu e scrivila;
  - per **spostarla** trascina la maniglia al centro;
  - tocca un muro per metterci una porta o una finestra, fare una
    **rientranza** o una **sporgenza**, aggiungere un angolo o togliere il muro.
- **Ostacoli, palco e zone** funzionano uguale: li disegni trascinando, li
  allarghi tirando un bordo (quello opposto resta fermo) o scrivendo la misura.
- **Oggetti da evento** (strumento **Oggetti**, anche in Allestimento):
  transenne, auto, furgoni, camion, ambulanza, sedie in fila, tavoli, gazebo,
  bagni, generatore, estintori, alberi e altro, ognuno con la sua figura.
  Ci sono anche **persone** (uomo, donna, bambino, pubblico, carrozzina,
  tecnico, sicurezza, cameriere), **musicisti** già in posa (cantante,
  chitarrista, bassista, batterista, tastierista, DJ, violino, sax) e
  **strumenti** da soli (batteria, chitarre, amplificatori, tastiera,
  pianoforti, contrabbasso, microfono, leggio…). In cima al catalogo i pulsanti
  portano al gruppo. Il **pubblico** si trascina: riempie lo spazio e guarda
  verso l'alto del foglio, dove di solito c'è il palco.
  Tocchi dove metterlo; le **transenne** le trascini e si mettono in fila da
  sole; le **sedie** riempiono il rettangolo che disegni. «Ruota 90°» (o il
  tasto R) li gira. Si vedono anche nel 3D e nei file esportati, ma non vanno
  nella lista del materiale.
- **Spostare o togliere più cose insieme**: strumento **Scegli più**. Tocca gli
  elementi uno a uno, oppure trascina un riquadro per prenderli tutti (quelli
  scelti diventano blu; un altro tocco ne lascia fuori uno). Poi trascina uno
  di quelli blu, o la maniglia con le quattro frecce, per spostarli insieme, o
  premi **Elimina tutti**. «Scegli tutto» prende tutto; «Anche l'allestimento»
  prende insieme sala, americane e luci. Stanze, palco e americane portano con
  sé porte, quello che hanno sopra e le luci appese. Le strutture bloccate
  restano ferme. Al computer anche Maiusc + clic, Ctrl+A e Canc.
- **Cambiare strumento**: tocca quello che ti serve nella barra in basso, senza
  chiudere prima quello di adesso. È acceso sempre e solo quello in uso;
  toccandolo di nuovo torni a **Seleziona**. Un muro, una zona o un'americana
  lasciati a metà non si perdono: resta quello che hai già disegnato (bastano
  2 punti, 3 per una zona). Mentre disegni, «Annulla» toglie l'ultimo punto.
- **Linee dritte**: muri, zone, quote e americane si raddrizzano da soli se sei
  entro una dozzina di gradi dall'asse, e si fermano in linea con gli altri
  muri. Se una linea è inclinata, accanto alla misura vedi di quanti gradi. Per
  farla inclinata di poco: al computer tieni premuto **Maiusc**, sul telefono
  spegni «Aggancio alla griglia» dal menu. Un muro già storto: sceglilo e premi
  **Raddrizza**, oppure trascina un suo estremo e torna in linea da solo.
- Altri strumenti in basso: **Seleziona** (tocca un elemento per spostarlo e
  cambiarlo), **Muri** (un tocco per ogni angolo, oppure scrivi la lunghezza e
  scegli la direzione con le frecce), **Porte** (scegli tra porta, finestra,
  uscita di sicurezza e accesso: si agganciano al muro più vicino), **Zona** (area, area
  riservata, zona tecnica, passaggio), **Quota**, **Testo** e, se c'è
  un'immagine, **Scala**. Con due dita sposti e ingrandisci la vista;
  sul computer rotella per ingrandire, tasto destro per spostare, «Vedi
  tutto» per tornare al disegno intero, Ctrl+Z / Ctrl+Y e Canc.
- **Si salva da solo** (in alto «Salvato»). Senza rete le modifiche restano
  sul telefono e partono quando la rete torna; se nel frattempo qualcuno ha
  salvato da un altro dispositivo, l'app chiede quale versione tenere.
- Menu **⋯**: **Esporta** in PDF A4 o A3 (in scala 1:50, 1:100… con la barra
  della scala, se la scala è verificata) o in immagine PNG, da scaricare o
  condividere; immagine di riferimento (mostra, trasparenza, allinea,
  sostituisci, rimuovi); Rinomina, **Duplica** (per provare un'altra
  disposizione) ed Elimina.

**Allestimento: strutture, luci, audio, video (responsabile)**
- Sopra il disegno scegli il livello: **Ambiente** (muri, porte, palco…) o
  **Allestimento** (strutture e apparecchi). L'altro livello resta visibile
  ma non si tocca; dal menu **⋯** → «Mostra l'allestimento» lo nascondi.
- In **Allestimento** gli strumenti in basso sono **Strutture**, **Luci**,
  **Audio**, **Video**, **Altro**, **Legenda** e **Materiale**. Toccando una
  famiglia si aprono i suoi **tipi** (es. «L1 Testa mobile wash»): scegline uno
  da mettere sulla pianta o crea un **Nuovo tipo**. Di ogni tipo scegli
  l'articolo del magazzino (nome, simbolo e misure si propongono da soli), la
  sigla, il simbolo e il colore: sigla, simbolo e colore lo distinguono sulla
  pianta, nella legenda, nei file e nel 3D. I tipi sono liberi: ne crei quanti
  vuoi (anche senza articolo, es. un ledwall a noleggio: resta «da scegliere»).
  Cambiando l'articolo di un tipo cambiano anche simbolo, misure e nome (se il
  nome parlava dell'articolo di prima, es. da «Subwoofer» a «Line array»); se
  il nuovo articolo non dice cos'è, il simbolo torna quello base della
  famiglia e lo scegli tu.
- **Strutture** (americane, ring, portali): il pulsante apre l'elenco delle
  strutture della pianta (nome, sigla, misure, altezza, sostegni, apparecchi
  appesi; ⚠ se c'è qualcosa da verificare). Toccandone una la selezioni e la
  vista ci va; l'occhio la **nasconde** (solo nel disegno e nel 3D: materiale e
  PDF la contano sempre), il lucchetto la **blocca** (non si sposta né si
  cancella per sbaglio). Sotto ci sono i tipi: «Disegna un'americana» e «Metti
  torri e motori», più **Nuovo tipo**.
- **Tipi di struttura**: in «Cos'è» scegli americana, torre in americana
  (ground support), torre elevatrice o motore.
  - *Americana*: la sezione, i pezzi del magazzino con lunghezza e raggio
    (0 = diritto; scegliendo un pezzo diritto arrivano anche gli altri della
    stessa americana: 3 m, 2 m, 1 m…), dove gira (con **cubi** o con **angoli
    a 2 vie**: si possono avere tutti e due, conta quello scelto), il cubo,
    l'angolo con il suo braccio e la campata indicativa. Meglio ancora:
    scegli una serie **dal catalogo** (Global Truss F34 e F33 complete,
    Prolyte S36R solo i dritti). L'app conosce le misure vere degli angoli e
    ti propone a quali articoli del magazzino corrispondono: confermi tu.
    Un dritto o un curvo da noleggiare si aggiunge con «Usa anche se non ce
    l'ho»: finisce tra i pezzi da collegare, non nel materiale del lavoro.
  - *Giunti*: su ogni punto l'app mette il pezzo che ci va davvero (45°, 60°,
    90°, 120°, 135°, a T, a croce, con una torre sotto). Se nessuno va bene il
    punto è **rosso**, c'è scritto cosa manca e i gradi più vicini, e nella
    lista non entra niente di sbagliato. Dalla scheda della struttura tocca un
    giunto per sceglierne un altro. Per le triangolari scegli da che parte
    guarda l'apice.
  - *Disegni di prima*: restano uguali. Un giunto contato male è **arancione**;
    «Correggi i giunti» mostra cosa cambia prima di farlo.
  - *Torre*: i pezzi verticali, la base e gli articoli in più. Arriva
    all'altezza scritta e in cima ha il cubo dell'americana, che le unisce:
    a 5 m è 3 + 2 + cubo.
  - *Torre elevatrice*: altezza minima e massima, portata, ingombro.
  - *Motore*: portata e gli accessori per ogni punto (fasce, grilli, cavo di
    sicurezza…), contati nel materiale.
- **Disegnare una struttura**: si disegna come i muri, un tocco per angolo,
  poi «Chiudi ad anello» o «Fine struttura». Nella barra c'è l'altezza da
  terra e «Su ogni angolo» (niente, una torre o un motore già scelti).
  Mentre disegni vedi i pezzi di ogni tratto (7 m → 3 + 3 + 1): restano
  quelli, e i cubi si aggiungono (7 × 4 m diventa 7,29 × 4,29). L'app mette
  da sola i **cubi** (dove si incontrano tre tratti o c'è una torre) o gli
  angoli, le basi, i motori con i loro accessori.
- **Torri e motori**: scegli il tipo e tocca la struttura. Una torre va su un
  angolo, su una punta o **tra due pezzi** (i punti gialli): lì il suo cubo si
  mette da solo e la struttura **si allunga di 29 cm**. I pezzi non si
  accorciano mai: un 3 m resta 3 m. In un anello anche il lato di fronte
  prende un cubo, altrimenti non si chiuderebbe. Togliendo la torre torna
  tutto com'era. I motori vanno dove vuoi e non cambiano le misure. Ogni
  sostegno ha il suo numero (T2.1, T2.2…).
- **Pezzi, lato per lato** (nella scheda della struttura): ogni lato è una fila
  di pezzi e cubi. Tocca un pezzo per metterci dopo una torre, cambiarlo,
  toglierlo o aggiungerne uno; tocca un cubo per mettere o togliere la torre.
- **Vista di lato** («Lato» in alto, accanto a Pianta e 3D): una struttura alla
  volta, davanti o di fianco, con il righello delle altezze da terra. È qui che si
  fanno portali, pendenze e archi, che dall'alto sono solo una riga:
  - *trascina un punto* per alzarlo: l'americana s'inclina con gli stessi pezzi e
    si ferma da sola a piombo, in piano e sugli angoli che esistono (es. 120°). Un
    portale resta a squadra. Con Maiusc si muove libero;
  - *il «+»* a metà lato aggiunge un punto: tirato in su fa un tetto a due falde;
  - *tocca un lato* e nella scheda scegli la forma: dritto, curvo in piano, arco
    in alto, in basso o inclinato; poi scrivi il raggio, l'altezza dell'arco o i
    gradi. Il **rombo** sull'arco lo tira con il dito;
  - se l'arco **non si fa con i pezzi veri** l'app lo dice e propone i curvi più
    vicini o pezzi dritti con angoli, scrivendo cosa cambia («larghezza da 8 a
    8,05 m»): tocchi quella che vuoi;
  - *trascina un lato dritto* per spostare o alzare tutta la struttura.
- **Altezze e pendenza scritte**: nella scheda, tocca un punto per la sua
  altezza; in «Pendenza e altre azioni» inclini tutta la struttura di tot gradi o
  la rimetti in piano. Motori, torri e apparecchi appesi seguono l'altezza vera
  del punto in cui stanno.
- Se apri un disegno vecchio con misure che non tornano, la scheda lo dice:
  **«Monta con i pezzi veri»** lo sistema.
- **Struttura selezionata**: misure (es. 9,29 × 4,29 m), altezza, apparecchi
  appesi, pezzi e un riquadro **«Da verificare»** con gli avvisi: tratti
  liberi oltre la campata indicativa (6 m per le americane da 29 cm, 8 m da
  35 cm in su), sbalzi oltre 1 m, tratti senza sostegni, quota fuori
  dall'altezza della torre elevatrice, pezzi curvi mancanti. Sono indicazioni
  prudenti, **non un calcolo strutturale**: valgono le tabelle del
  costruttore. Qui cambi nome e altezza; tocchi un punto e poi
  uno dei suoi lati per cambiarne lunghezza, altezza e forma (dritto o ad arco),
  togliere il punto o mettere lì una torre; «T2 su ogni angolo», Ruota 90°,
  Chiudi ad anello / Apri l'anello, Duplica (con gli appesi), Blocca,
  Nascondi, Cambia tipo, Elimina. Sul disegno: trascini gli
  angoli e il lato cambia di un pezzo alla volta, la maniglia in alto ruota.
- **Apparecchi**: tocca dove metterli, uno dopo l'altro. Vicino a
  un'americana si **appendono** sotto di lei. Ogni tipo ha la sua numerazione
  (L1.1, L1.2…). Nel pannello dell'apparecchio: numero, altezza da terra,
  quantità (es. le casse di un cluster line array), moduli del ledwall in
  larghezza e altezza, rotazione, «Ruota 90°», «Appendi all'americana»,
  «Duplica», **«Cambia tipo»** (es. da sub a line array: prende simbolo,
  misure e numero del tipo nuovo; se era appeso resta appeso). Spostando,
  ruotando o allungando una struttura si portano dietro gli apparecchi
  appesi; alzandola salgono anche loro. Due cose nello stesso punto (es. un
  sub sotto il line array appeso): tocca di nuovo per prendere quella sotto.
- **Legenda**: i tipi in ordine (strutture, luci, audio, video, altro) con
  le quantità sulla pianta; da qui li modifichi, ne crei di nuovi e
  «Rinumera» (da sinistra a destra, dall'alto in basso).
- **Materiale**: gli articoli che servono (apparecchi, moduli del ledwall,
  pezzi d'americana con cubi e angoli, torri con la base, motori con
  i loro accessori), quanti ce ne sono già nel lavoro e
  quanti sono liberi nelle date. **«Carica nel lavoro»** aggiunge solo quello
  che manca: le quantità già nel lavoro non vengono mai ridotte. Se nelle date
  non bastano, chiede conferma e li aggiunge come «aggiunti comunque» (il
  lavoro resta in rosso finché non trovi il materiale). Solo per i lavori in
  opzione o confermati.
- **Vista 3D** (icona del cubo in alto, anche per i dipendenti): muri con
  porte e finestre, palco, americane con i loro tubi veri (quadrate,
  triangolari, rettangolari: correnti, diagonali, angoli che si raccordano,
  cubi aperti, curvi; rosso dove manca il pezzo, arancione dove un disegno di
  prima va corretto), torri, torri elevatrici e motori con la catena, apparecchi colorati come
  nella legenda con i fasci di luce e le sigle. «Dal pubblico», «Dall'alto»,
  «Di lato» (il passaggio è animato), Fasci, Sigle, Muri pieni, «Salva
  immagine». Un dito ruota, due dita avvicinano (verso il punto tra le dita)
  e spostano; lasciando il dito la vista scorre ancora un attimo e rallenta,
  come su iPhone; doppio tocco su un punto per avvicinarsi lì, sul vuoto per
  tornare alla vista dal pubblico. La prima volta scarica la grafica 3D (serve la
  rete), poi si apre anche offline. Le altezze dei muri e degli oggetti si
  cambiano nel loro pannello.
- **Esporta**: con l'allestimento il PDF ha la legenda accanto al disegno e,
  nelle pagine dopo, le strutture che salgono **viste di lato** in scala (con
  altezze, misure e pezzi) e il materiale (con i tipi da scegliere); il PNG ha la
  legenda a destra. Si può esportare anche senza allestimento.

**Per i dipendenti** (cosa vede chi entra con il nome utente)
- Entra con **nome utente e password** (senza email). La password si cambia
  da Altro → Profilo, password e aspetto, scrivendo prima quella attuale; se
  l'ha dimenticata, il responsabile gliene imposta una nuova dalla sua scheda.
- **Oggi**: i lavori di oggi e domani con il pulsante per il **carico** e il
  **rientro**, il materiale ancora fuori, i pezzi da ritrovare, i prossimi
  lavori con la mansione.
- **Calendario**: solo le sue date. **I miei compensi** (Altro): da ricevere,
  in programma, già pagati.
- Sul lavoro vede date, luogo, materiale, colleghi (con il telefono),
  furgoni e le planimetrie con legenda, materiale e vista 3D (da guardare ed esportare, non da modificare). Non vede prezzi, clienti, preventivi, sub-noleggi né i compensi
  degli altri, e non crea né modifica lavori.
- Carico e rientro funzionano come per il responsabile, tranne: aggiungere
  al lavoro un pezzo non previsto e dare qualcosa **per perso** (lo decide
  il responsabile; il dipendente lo lascia «da cercare»).

---

## 1. Cosa serve

Tre account gratuiti:

| Servizio | A cosa serve | Indirizzo |
|---|---|---|
| **GitHub** | Custodisce il codice | github.com |
| **Supabase** | Database, login e foto | supabase.com |
| **Vercel** o **Netlify** | Mette l'app online | vercel.com / netlify.com |

Non serve installare nulla sul computer: l'app viene costruita direttamente da
Vercel o Netlify. (Solo se vuoi provarla sul computer, vedi il punto 6.)

---

## 2. Preparare il database (Supabase)

### 2.1 Crea il progetto

1. Entra su **supabase.com** → **New project**.
2. **Name**: ad esempio `magazzino`.
3. **Database password**: generane una e **salvala** in un posto sicuro.
4. **Region**: scegli **Central EU (Frankfurt)** (dati in Europa, più veloce dall'Italia).
5. Clicca **Create new project** e aspetta un paio di minuti.

### 2.2 Crea le tabelle

1. Nel menu a sinistra apri **SQL Editor** → **New query**.
2. Apri il file [`supabase/migrations/0001_schema_iniziale.sql`](supabase/migrations/0001_schema_iniziale.sql)
   di questo repository (su GitHub: clic sul file → pulsante **Copy raw file**).
3. Incolla **tutto** il contenuto nell'editor e clicca **Run**.
4. Deve comparire *"Success. No rows returned"*. Se compare un errore, non
   riprovare: copia il messaggio e mandalo allo sviluppatore.

> Lo script va eseguito **una sola volta**. Poi esegui allo stesso modo, in
> ordine e una volta sola, gli altri file della cartella: `0002_…` fino a
> `0016_americane_catalogo.sql` (elenco nella sezione 7).

### 2.3 Blocca le registrazioni pubbliche

Nessuno deve potersi creare un account da solo.

1. Menu **Authentication** → **Sign In / Providers**
   (in alcune versioni: *Authentication → Settings*).
2. Disattiva **Allow new users to sign up**.
3. Clicca **Save**.

### 2.4 Crea il tuo utente

1. Menu **Authentication** → **Users** → **Add user** → **Create new user**.
2. Inserisci email e password, lascia spuntato **Auto Confirm User**.
3. Clicca **Create user**.

Poi rendi il tuo utente **responsabile** (ruolo `admin`: vede e gestisce
tutto; gli altri saranno dipendenti). Nel **SQL Editor** esegui,
sostituendo email e nome:

```sql
update public.profili
set ruolo = 'admin', nome = 'Andrea'
where id = (select id from auth.users where email = 'tua@email.it');
```

> Con `0009_dipendenti_furgoni.sql` già eseguito non serve: il primo utente
> diventa responsabile da solo. Il nome lo cambi da Altro → Impostazioni.

### 2.5 Copia i due valori di collegamento

Ti servono per Vercel o Netlify (punto 3):

| Valore | Dove lo trovi |
|---|---|
| **Project URL** (tipo `https://abcd1234.supabase.co`) | **Project Settings → Data API** (oppure pulsante **Connect** in alto) |
| **Publishable key** (tipo `sb_publishable_…`) | **Project Settings → API Keys** |

> La *publishable key* (prima si chiamava *anon key*) è fatta per stare dentro
> l'app: i dati sono protetti dalle regole di sicurezza del database (Row Level
> Security). **Non usare mai** la *secret key* / *service_role key*.

### 2.6 Pubblica la funzione «dipendenti»

Serve per creare gli accessi dei dipendenti dall'app (step 10). Le password
invece le cambia il database, dopo `0010_password.sql`: per quelle la
funzione non serve. Creare un accesso vuole la *secret key*, che non deve mai
stare nell'app: per questo lo fa una piccola funzione che gira su Supabase e
che la legge da sola. Si fa una volta sola, dopo `0009_dipendenti_furgoni.sql`.

1. Menu **Edge Functions** → **Deploy a new function** → **Via Editor**.
2. Apri il file [`supabase/functions/dipendenti/index.ts`](supabase/functions/dipendenti/index.ts)
   (su GitHub: **Copy raw file**), cancella il codice d'esempio nell'editor e
   incolla tutto.
3. In basso, come nome della funzione scrivi esattamente `dipendenti`.
4. Clicca **Deploy function** e aspetta la conferma.
5. Apri la funzione → **Details** (o **Settings**) e **disattiva**
   **Verify JWT** (*Enforce JWT verification* / *Verify JWT with legacy
   secret*, secondo la versione) → **Save**. La funzione controlla da sola che
   chi la chiama sia un responsabile attivo; lasciandolo attivo potrebbe
   rifiutare anche le richieste giuste.

Non c'è nessuna chiave da copiare: Supabase la dà alla funzione da solo.
Se l'app dice che la funzione «dipendenti» non c'è o non si raggiunge, manca questo punto
(o il nome non è esattamente `dipendenti`). Se cambi il file in futuro, si
rifà allo stesso modo dalla scheda della funzione (**Code** → incolla →
**Deploy**).

### 2.7 (Facoltativo) Carica il magazzino di prova

Per provare l'app senza inserire subito il materiale vero c'è un magazzino
fittizio ma realistico: teste mobili, PAR, line array, microfoni, video,
americane, paranchi, cavi DMX/XLR/TRUE1, CEE, quadri e flight case
(100 articoli, circa 200 pezzi con il proprio codice e 1.150 tra cavi, clamp
e americane gestiti a quantità, più le ubicazioni del magazzino). Ogni
articolo ha già la foto del prodotto, presa dal web.

1. **SQL Editor** → **New query**.
2. Incolla tutto il file [`supabase/dati_prova/magazzino_prova.sql`](supabase/dati_prova/magazzino_prova.sql) e clicca **Run**.
3. In fondo compare una tabella riassuntiva con quanti articoli sono stati creati per categoria.

Gli articoli di prova hanno la nota *"Articolo di prova"*. Quando vuoi
toglierli esegui allo stesso modo
[`supabase/dati_prova/rimuovi_magazzino_prova.sql`](supabase/dati_prova/rimuovi_magazzino_prova.sql):
elimina solo quelli, non il materiale inserito a mano.

> Se avevi già caricato una versione precedente del magazzino di prova,
> esegui prima lo script di rimozione e poi di nuovo `magazzino_prova.sql`.

**Lavori e preventivi di prova** (servono per vedere le statistiche): dopo il
magazzino di prova e dopo `0003_lavori_preventivi.sql`, esegui allo stesso modo
[`supabase/dati_prova/lavori_prova.sql`](supabase/dati_prova/lavori_prova.sql).
Crea 17 clienti e fornitori inventati e circa 90 lavori dagli ultimi 14 mesi
ai prossimi 2, con più eventi d'estate e a dicembre, ognuno con il suo
materiale e quasi sempre un preventivo (accettato, rifiutato o in attesa).
Per toglierli: [`rimuovi_lavori_prova.sql`](supabase/dati_prova/rimuovi_lavori_prova.sql)
(anche `rimuovi_magazzino_prova.sql` li toglie, prima del materiale).

Per vedere gli avvisi di disponibilità (step 4), dopo `0004_disponibilita.sql`
esegui [`conflitti_prova.sql`](supabase/dati_prova/conflitti_prova.sql): aggiunge
un lavoro confermato e un'opzione sovrapposti al prossimo lavoro di prova, che
così avrà un articolo in rosso e uno in arancione. Si tolgono con
`rimuovi_lavori_prova.sql`.

Il magazzino di prova ha già 2 pezzi in manutenzione. Per avere una lista
«Da riparare» più ricca (step 5), dopo `0005_manutenzione.sql` esegui
[`manutenzioni_prova.sql`](supabase/dati_prova/manutenzioni_prova.sql): aggiunge
3 cavi XLR guasti rientrati da un lavoro, un radiomicrofono dal laboratorio
esterno e qualche riparazione chiusa negli ultimi mesi, con i costi. Si tolgono
con `rimuovi_magazzino_prova.sql` (insieme al materiale di prova).

Per provare uscita e rientro (step 6), dopo `0006_uscita_rientro.sql` (e dopo
magazzino e lavori di prova) esegui
[`uscite_prova.sql`](supabase/dati_prova/uscite_prova.sql): crea tre lavori di
prova, uno fuori con tutto il materiale caricato, uno in ritardo con il rientro
a metà (un monitor danneggiato) e uno chiuso con un microfono e due cavi
mancanti. Si tolgono con `rimuovi_lavori_prova.sql`, che prima rimette in
magazzino il materiale uscito o perso con i lavori di prova.

Per provare i sub-noleggi (step 7), dopo `0007_subnoleggi.sql` (e dopo
magazzino e lavori di prova) esegui
[`subnoleggi_prova.sql`](supabase/dati_prova/subnoleggi_prova.sql): crea 18
sub-noleggi dai fornitori di prova: 12 già riconsegnati su lavori passati, con
il costo (così le statistiche mostrano margine e spesa per fornitore), uno
ritirato e in ritardo, uno in corso senza lavoro, due prenotati per i prossimi
lavori confermati, uno prenotato senza lavoro e uno annullato. Si tolgono con
`rimuovi_lavori_prova.sql` (o `rimuovi_magazzino_prova.sql`).

La dashboard (step 8, dopo `0008_dashboard.sql`) non ha dati di prova suoi:
si riempie con quelli sopra. Con lavori, conflitti, uscite e sub-noleggi di
prova mostra rientri in ritardo, mancanti, un conflitto, materiale fuori,
opzioni da decidere e preventivi in attesa.

Per provare squadre, compensi e furgoni (step 10), dopo
`0009_dipendenti_furgoni.sql` (e dopo magazzino e lavori di prova) esegui
[`squadre_prova.sql`](supabase/dati_prova/squadre_prova.sql). Crea 4 furgoni
di prova (uno con l'assicurazione scaduta, uno con la revisione tra 12 giorni,
uno non più in uso) e li mette sui lavori fuori e su quelli dei prossimi 30
giorni. Se hai già creato **2–3 dipendenti** dall'app (meglio farlo prima),
forma anche le squadre dei lavori degli ultimi 60 giorni e dei prossimi 30,
con mansione e compenso; quelli rientrati da più di 20 giorni risultano
pagati, e l'autista di ogni furgone è uno della squadra. Se crei i dipendenti
dopo, rilancia lo stesso file: aggiunge solo le squadre. Per toglierli:
[`rimuovi_squadre_prova.sql`](supabase/dati_prova/rimuovi_squadre_prova.sql)
(i dipendenti restano: sono accessi veri, si disattivano dall'app).
`rimuovi_lavori_prova.sql` toglie con i lavori anche le loro squadre.

Per provare le planimetrie, dopo `0015_planimetrie_oggetti.sql` (e dopo
magazzino e lavori di prova) esegui
[`planimetrie_prova.sql`](supabase/dati_prova/planimetrie_prova.sql): mette
una «Sala ricevimento (prova)» di 24 × 14 m (palco, pilastri, porte, finestre,
uscite di sicurezza, regia e catering) sui due lavori di prova più vicini e un
«Giardino (prova)» di 40 × 25 m sul primo, già con mezzi, transenne, sedie,
gazebo e bagni. In tutte e due c'è anche la gente: la band sul palco, i
tecnici, il pubblico, i camerieri. Sono disegnate a mano, senza
immagine, con la scala già verificata. La sala ha anche l'**allestimento**:
il «Ring palco» di 9,29 × 4,29 m a 5 m con 4 torri ground support (3 + 2 m,
cubi e basi) e teste mobili e blinder appesi, l'«Americana pista» di 8 m a
4,5 m su 2 paranchi da 500 kg (con fasce, grilli e cavi di sicurezza) con 4
PAR, PAR a terra, line array e sub ai lati, monitor, mixer e console luci in
regia e un ledwall 6 × 3,5 m, con i tipi collegati agli articoli del magazzino
di prova (il ledwall no: si vede come appare un tipo «da scegliere»). Da
«Materiale» → «Carica nel lavoro» si prova il caricamento nel lavoro. Per toglierle:
[`rimuovi_planimetrie_prova.sql`](supabase/dati_prova/rimuovi_planimetrie_prova.sql)
(le planimetrie dei lavori veri restano); `rimuovi_lavori_prova.sql` le toglie
insieme ai lavori.

Altre planimetrie di prova, più grandi:
[`planimetrie_eventi_prova.sql`](supabase/dati_prova/planimetrie_eventi_prova.sql)
(dieci eventi diversi, dopo `eventi_prova.sql`) e
[`festival_prova.sql`](supabase/dati_prova/festival_prova.sql) (un festival di
200 × 130 m).

Il lavoro più difficile di tutti è
[`festival_estremo_prova.sql`](supabase/dati_prova/festival_estremo_prova.sql):
tre palchi con americane storte, inclinate e ad arco, più materiale, preventivo e
sub-noleggi. Funziona anche senza il magazzino di prova; si toglie con
[`rimuovi_festival_estremo_prova.sql`](supabase/dati_prova/rimuovi_festival_estremo_prova.sql).

Se le planimetrie di prova sono **già nel database** non serve toglierle:
[`aggiorna_planimetrie_prova.sql`](supabase/dati_prova/aggiorna_planimetrie_prova.sql)
le porta alle novità (gente, strumenti, oggetti veri, americane a misura di
pezzi) senza toccare le planimetrie vere e senza cambiare i pezzi spostati a
mano. Va eseguito **dopo** aver pubblicato l'app nuova e fatto la migrazione
0015: con l'app di prima quei disegni si potrebbero solo guardare.

---

## 3. Mettere l'app online (Vercel o Netlify)

L'app si pubblica su **Vercel** o su **Netlify**: basta uno dei due. Le
impostazioni sono già nel progetto (`vercel.json` e `netlify.toml`, con le
stesse regole: pagina singola, nessuna indicizzazione, aggiornamenti del
service worker).

> **Attenzione al piano gratuito di Vercel.** Il piano *Hobby* è solo per uso
> personale e non commerciale: per l'app di un'azienda Vercel chiede il piano
> *Pro* (a pagamento). Il piano gratuito di Netlify non ha questo limite.

### 3.1 Con Vercel

1. Entra su **vercel.com** (accedi con **Continue with GitHub**) →
   **Add New… → Project**.
2. In **Import Git Repository** scegli **elsedilorenz** → **Import** (se non
   compare: **Adjust GitHub App Permissions** e dai l'accesso al repository).
3. Le impostazioni di build si compilano da sole (le legge da `vercel.json`):
   Framework *Vite*, build `npm run build`, output `dist`. Non toccarle.
4. **Prima di pubblicare**, apri **Environment Variables** e aggiungi:

   | Key | Value |
   |---|---|
   | `VITE_SUPABASE_URL` | il Project URL del punto 2.5 |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | la Publishable key del punto 2.5 |

5. Clicca **Deploy**. Dopo 1–2 minuti l'app è online a un indirizzo tipo
   `https://elsedilorenz.vercel.app` (lo trovi in **Domains**). L'indirizzo si
   cambia da **Settings → Domains** (es. `magazzino-tuonome.vercel.app`).

**Se aggiungi o cambi le variabili dopo il primo deploy:** **Settings →
Environment Variables**, poi **Deployments** → sui tre puntini dell'ultimo
deploy → **Redeploy**: i valori entrano nell'app al momento della costruzione.

> Usa sempre l'indirizzo di **produzione** (quello in Domains). Gli indirizzi
> lunghi dei singoli deploy di prova chiedono l'accesso a Vercel.

### 3.2 Con Netlify

1. Entra su **netlify.com** → **Add new project** → **Import an existing project**.
2. Scegli **GitHub**, autorizza l'accesso e seleziona il repository **elsedilorenz**.
3. Le impostazioni di build si compilano da sole (le legge dal file `netlify.toml`):
   build command `npm run build`, publish directory `dist`.
4. **Prima di pubblicare**, apri **Add environment variables** (o, dopo, **Site
   configuration → Environment variables**) e aggiungi le stesse due variabili
   della tabella sopra.
5. Clicca **Deploy**. Dopo 1–2 minuti l'app è online a un indirizzo tipo
   `https://nome-casuale.netlify.app`.
6. (Consigliato) **Site configuration → Change site name** per un indirizzo più
   comodo, es. `magazzino-tuonome.netlify.app`.

**Se aggiungi o cambi le variabili dopo il primo deploy:** vai su **Deploys →
Trigger deploy → Deploy site**, perché i valori vengono inseriti nell'app al
momento della costruzione.

### 3.3 Dopo la pubblicazione

**Se l'app mostra "Configurazione mancante"**: le due variabili non sono
impostate (o hanno un errore di battitura). Controllale e rifai il deploy.

Ogni volta che il codice su GitHub viene aggiornato, Vercel (o Netlify)
ripubblica l'app da solo. Sui telefoni comparirà l'avviso *"È disponibile una
nuova versione"* con il pulsante **Aggiorna**.

**Passare da Netlify a Vercel:** chi ha già installato l'app sul telefono
dall'indirizzo Netlify deve installarla di nuovo dal nuovo indirizzo (l'app
installata resta legata al suo indirizzo; i dati sono su Supabase e non si
perdono). Quando non serve più, su Netlify **Site configuration → Delete
this site**, così non restano due copie che si aggiornano.

---

## 4. Installare l'app su iPhone e Android

### iPhone / iPad

1. Apri l'indirizzo dell'app con **Safari**.
2. Tocca il pulsante **Condividi** (il quadrato con la freccia verso l'alto).
3. Scorri e tocca **Aggiungi alla schermata Home** → **Aggiungi**.
4. Apri l'app dall'icona sulla Home e fai l'accesso: da lì in poi si apre a
   schermo intero, come un'app normale.

> Su iPhone l'app installata ha una memoria separata da Safari: l'accesso
> va fatto dentro l'app, anche se l'avevi già fatto in Safari.

### Android

1. Apri l'indirizzo dell'app con **Chrome**.
2. Tocca il menu **⋮** in alto a destra → **Installa app** (oppure **Aggiungi a
   schermata Home**). A volte Chrome lo propone da solo con un avviso in basso.
3. Conferma con **Installa**.

### Computer

Con Chrome o Edge compare un'icona di installazione nella barra dell'indirizzo.
Altrimenti si usa normalmente dal browser.

---

## 5. Gestire gli utenti

Dallo step 10 si fa tutto dall'app, in **Altro → Dipendenti e compensi**
(per creare gli accessi serve la funzione del punto 2.6, per le password lo
script `0010_password.sql`). Due ruoli:

| Ruolo | Cosa può fare |
|---|---|
| **Responsabile** | Tutto: lavori, preventivi, clienti, prezzi, statistiche, dipendenti, furgoni |
| **Dipendente** | Solo i lavori a cui è assegnato: date, materiale, colleghi, furgoni, carico e rientro; inventario e scanner; i propri compensi |

**Aggiungere una persona:** **+** → nome, nome utente, password, telefono,
ruolo → **Crea accesso** → **Condividi** per mandarle le credenziali. Entra
con il **nome utente** (non serve un'email).

**Cambiare la propria password** (chiunque, anche tu): **Altro → Profilo,
password e aspetto** → password attuale, nuova, ripeti → **Cambia password**.

**Password dimenticata:** dalla scheda della persona → **Nuova password**
(ne propone una facile da dettare, la puoi riscrivere) → **Cambia password**
→ **Condividi**. Quella vecchia smette subito di funzionare. Vale anche per
un altro responsabile.

**Cambiare ruolo** (es. un secondo responsabile): scheda della persona →
**Modifica** → Ruolo. Deve sempre restare almeno un responsabile attivo.

**Bloccare subito una persona** (es. un collaboratore che non lavora più con
te): scheda della persona → **Disattiva accesso**. Non vedrà più nessun dato,
anche se ha l'app aperta. Si riattiva dallo stesso pulsante.

> Meglio disattivare che eliminare: lo storico e i compensi continuano a
> mostrare chi ha fatto cosa.

**Senza la funzione** (o per un responsabile con la sua email): Supabase →
**Authentication → Users → Add user → Create new user**, con *Auto Confirm
User*. Nasce dipendente: il ruolo lo cambi poi dall'app.

**Se non riesci a entrare nemmeno tu** (password del responsabile
dimenticata): **SQL Editor**, sostituendo password ed email (per un
dipendente l'email è `nomeutente@dipendenti.local`):

```sql
update auth.users
set encrypted_password = extensions.crypt('NuovaPassword123', extensions.gen_salt('bf', 10))
where email = 'persona@email.it';
```

---

## 6. Provare l'app sul computer (facoltativo)

Serve solo per vedere le modifiche prima di pubblicarle.

1. Installa **Node.js 22** (o più recente) da nodejs.org.
2. Scarica il codice e installa le librerie:

   ```bash
   git clone https://github.com/AndreaPacchiani/elsedilorenz.git
   ```

   ```bash
   cd elsedilorenz
   ```

   ```bash
   npm install
   ```

3. Copia il file `.env.example` con il nome `.env` e inserisci i due valori del
   punto 2.5. Il file `.env` non va mai caricato su GitHub (è già escluso).
4. Avvia l'app:

   ```bash
   npm run dev
   ```

   Apri l'indirizzo che compare (di solito `http://localhost:5173`).

   Per provarla dal telefono sulla stessa rete Wi-Fi: `npm run dev -- --host` e
   apri l'indirizzo "Network" che compare. Da lì funziona tutto tranne la
   **fotocamera dello scanner**, che il browser concede solo su https: per
   provarla usa l'app pubblicata online (o scrivi il codice a mano).

Altri comandi utili:

| Comando | Cosa fa |
|---|---|
| `npm run build` | Costruisce la versione da pubblicare (cartella `dist`) |
| `npm run preview` | Prova la versione costruita, con l'installazione PWA |
| `npm run lint` | Controlla il codice |
| `npm run prova:americane` | Prova angoli, misure e materiale delle americane (non tocca il database) |
| `npm run icone` | Rigenera icone e schermate di avvio da `public/logo.svg` |

---

## 7. Aggiornamenti del database

Le modifiche al database stanno in `supabase/migrations/`, numerate in ordine.
Ogni step che ne aggiunge una lo indica chiaramente: si esegue il nuovo file
nel **SQL Editor** di Supabase, una volta sola, prima di usare la nuova
versione dell'app.

| File | Step | Contenuto |
|---|---|---|
| `0001_schema_iniziale.sql` | 1 | Tutte le tabelle, sicurezza, bucket foto, categorie |
| `0002_inventario.sql` | 2 | Correzione quantità, dismissione e ripristino dei pezzi |
| `0003_lavori_preventivi.sql` | 3 | Dati azienda e coefficienti, preventivi numerati per anno, cambio di stato dei lavori |
| `0004_disponibilita.sql` | 4 | Calcolo dei pezzi liberi per date (lavori, opzioni, sub-noleggi) |
| `0005_manutenzione.sql` | 5 | Apertura, avanzamento e chiusura delle riparazioni, con lo storico |
| `0006_uscita_rientro.sql` | 6 | Carico, uscita, rientro, danni, mancanti, verbali e aggiornamento in tempo reale |
| `0007_subnoleggi.sql` | 7 | Sub-noleggi: stati, controlli e materiale sub-noleggiato nella disponibilità e nel carico |
| `0008_dashboard.sql` | 8 | Dashboard: conflitti dei lavori confermati e materiale fuori, in una sola richiesta |
| `0009_dipendenti_furgoni.sql` | 10 | Ruoli responsabile/dipendente, squadre e compensi, furgoni con scadenze, prezzi visibili solo ai responsabili. **Se nessuno è ancora `admin`, chi esiste già diventa responsabile.** Dopo: punto 2.6 (funzione «dipendenti») |
| `0010_password.sql` | 10 | Cambio della propria password (con quella attuale) e nuova password impostata dal responsabile, senza conferme via email |
| `0011_crea_articolo.sql` | AI 0 | Nuovo articolo con i suoi pezzi in una sola operazione; riconoscimento degli articoli già presenti (base dell'assistente AI). Attiva l'estensione `pg_trgm` |
| `0012_planimetrie.sql` | Planimetrie 1 | Planimetrie dei lavori: disegno (in metri), immagine di riferimento nel bucket `foto` (cartella `planimetrie/`), revisione per non sovrascrivere il lavoro di un altro dispositivo. Le modifica il responsabile; i dipendenti vedono quelle dei loro lavori |
| `0013_planimetrie_allestimento.sql` | Planimetrie 2 | Allestimento nel disegno (versione 2 con la legenda): il database rifiuta i salvataggi che abbassano la versione, così un'app vecchia rimasta su un telefono non cancella americane e apparecchi (le chiede di aggiornarsi). Nessun dato da convertire. **Dopo averlo eseguito, aggiorna l'app su tutti i telefoni** |
| `0014_planimetrie_torri.sql` | Torri a pezzi | Torri in americana fatte di pezzi (disegno in versione 5): controlla la forma dei due campi nuovi. Non converte niente |
| `0015_planimetrie_oggetti.sql` | Stanze e oggetti | Oggetti da evento sulla planimetria: mezzi, transenne, sedie, gazebo, bagni… (disegno in versione 6): controlla il campo nuovo. Non converte niente. **Dopo averlo eseguito, aggiorna l'app su tutti i telefoni** |
| `0016_americane_catalogo.sql` | Americane, catalogo | Ricorda a quale articolo del magazzino corrisponde ogni pezzo del catalogo (disegno in versione 7). Senza, l'app funziona lo stesso ma i collegamenti restano nella singola planimetria. Non converte niente |

Le **strutture** (seconda parte dell'allestimento) non hanno una migrazione: il disegno passa
alla versione 3 dentro lo stesso campo, l'app converte da sola quelli in
versione 1 e 2 quando li apre, e lo `0013` impedisce già a un'app vecchia di
salvarci sopra. Anche qui, aggiorna l'app su tutti i telefoni.

**Backup:** il piano gratuito di Supabase **non** fa backup automatici e mette
in pausa il progetto dopo 7 giorni senza attività (si riattiva con un clic
dalla dashboard di Supabase). Valuta il piano a pagamento quando l'app sarà in
uso quotidiano.

---

## 8. Come è fatto il progetto

**Tecnologie:** React + TypeScript + Vite, Tailwind CSS, vite-plugin-pwa,
Supabase (PostgreSQL, Auth, Storage), React Router, TanStack Query,
GSAP per le animazioni (grafica in stile Apple), pdf-lib per i PDF,
pdf.js per leggere le planimetrie in PDF e three.js per la vista 3D (scaricati
solo quando servono).
Hosting su Vercel o Netlify.

```
├── public/                  icone, logo, robots.txt, schermate di avvio iOS
├── supabase/migrations/     script SQL del database, numerati
├── supabase/functions/      funzione «dipendenti» (crea gli accessi, gira su Supabase)
├── supabase/dati_prova/     dati fittizi per provare l'app, con gli script per toglierli
├── src/
│   ├── app/                 avvio, elenco delle pagine, pagina di errore
│   ├── components/
│   │   ├── layout/          barra in basso, intestazioni, avvisi offline/aggiornamento
│   │   └── ui/              pulsanti, campi, riquadri, badge di stato
│   ├── features/            una cartella per ogni sezione dell'app
│   │   ├── auth/            accesso, protezione delle pagine
│   │   ├── dashboard/  inventario/  scanner/
│   │   ├── lavori/  anagrafiche/  preventivi/  statistiche/  manutenzione/  uscite/  subnoleggi/
│   │   ├── dipendenti/  furgoni/  calendario/
│   │   ├── planimetrie/     editor delle planimetrie e dell'allestimento, vista 3D, importazione di foto e PDF, esportazione
│   │   └── altro/  impostazioni/
│   ├── lib/                 collegamento Supabase, formati italiani, colori di stato, tema, animazioni
│   └── types/               tipi delle tabelle del database
├── vercel.json              configurazione di Vercel (anche noindex e sicurezza)
├── netlify.toml             la stessa per Netlify
└── .env.example             nomi delle variabili d'ambiente (senza valori)
```

**Sicurezza**
- Nessuna pagina è visibile senza login; non esiste la registrazione pubblica.
- Row Level Security attiva su tutte le tabelle: solo gli utenti autenticati e
  attivi leggono; i dipendenti vedono solo i propri lavori e mai prezzi,
  clienti, preventivi, sub-noleggi o compensi altrui (il blocco è nel
  database, non solo nell'app).
- Gli accessi dei dipendenti li crea la funzione «dipendenti» su Supabase,
  che controlla che chi la chiama sia un responsabile: la *secret key* resta
  su Supabase e non entra mai nell'app.
- Stati e quantità del materiale cambiano solo tramite le azioni dell'app, che
  le registrano nello storico (chi, quando, cosa). Lo storico non è modificabile.
- Nessuna indicizzazione sui motori di ricerca (`robots.txt`, meta tag e
  intestazione `X-Robots-Tag`).
- Le chiavi stanno solo nelle variabili d'ambiente, mai nel codice.

Le scelte di progetto e il piano degli step sono descritti in
[`docs/PROGETTO.md`](docs/PROGETTO.md).
