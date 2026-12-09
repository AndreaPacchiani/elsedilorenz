# Magazzino Service

Web app privata per gestire il magazzino del service audio, luci e video:
inventario, lavori, disponibilità per date, uscita/rientro con scansione QR,
sub-noleggi e manutenzione. Si installa sul telefono come un'app (PWA).

> **Stato:** prima versione completa (step 1–9): accesso, app installabile,
> inventario con foto, codici QR, scanner e consultazione offline; clienti e
> fornitori, lavori con il loro materiale, preventivi in PDF, statistiche,
> disponibilità per date, riparazioni, carico in uscita e controllo del
> rientro con la scansione, mancanti e verbali, sub-noleggi con il margine dei
> lavori, dashboard con le uscite e i rientri di oggi e domani e tutto ciò che
> va sistemato.

---

## Indice

- [Usare l'app (manuale breve)](#usare-lapp-manuale-breve)
1. [Cosa serve](#1-cosa-serve)
2. [Preparare il database (Supabase)](#2-preparare-il-database-supabase)
3. [Mettere l'app online (Netlify)](#3-mettere-lapp-online-netlify)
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

---

## 1. Cosa serve

Tre account gratuiti:

| Servizio | A cosa serve | Indirizzo |
|---|---|---|
| **GitHub** | Custodisce il codice | github.com |
| **Supabase** | Database, login e foto | supabase.com |
| **Netlify** | Mette l'app online | netlify.com |

Non serve installare nulla sul computer: l'app viene costruita direttamente da
Netlify. (Solo se vuoi provarla sul computer, vedi il punto 6.)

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
> `0008_dashboard.sql` (elenco nella sezione 7).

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

Poi rendi il tuo utente amministratore (servirà dalla fase 2, quando ci
saranno permessi diversi per i tecnici). Nel **SQL Editor** esegui,
sostituendo email e nome:

```sql
update public.profili
set ruolo = 'admin', nome = 'Andrea'
where id = (select id from auth.users where email = 'tua@email.it');
```

### 2.5 Copia i due valori di collegamento

Ti servono per Netlify (punto 3):

| Valore | Dove lo trovi |
|---|---|
| **Project URL** (tipo `https://abcd1234.supabase.co`) | **Project Settings → Data API** (oppure pulsante **Connect** in alto) |
| **Publishable key** (tipo `sb_publishable_…`) | **Project Settings → API Keys** |

> La *publishable key* (prima si chiamava *anon key*) è fatta per stare dentro
> l'app: i dati sono protetti dalle regole di sicurezza del database (Row Level
> Security). **Non usare mai** la *secret key* / *service_role key*.

### 2.6 (Facoltativo) Carica il magazzino di prova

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

---

## 3. Mettere l'app online (Netlify)

1. Entra su **netlify.com** → **Add new project** → **Import an existing project**.
2. Scegli **GitHub**, autorizza l'accesso e seleziona il repository **elsedilorenz**.
3. Le impostazioni di build si compilano da sole (le legge dal file `netlify.toml`):
   build command `npm run build`, publish directory `dist`.
4. **Prima di pubblicare**, apri **Add environment variables** (o, dopo, **Site
   configuration → Environment variables**) e aggiungi:

   | Key | Value |
   |---|---|
   | `VITE_SUPABASE_URL` | il Project URL del punto 2.5 |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | la Publishable key del punto 2.5 |

5. Clicca **Deploy**. Dopo 1–2 minuti l'app è online a un indirizzo tipo
   `https://nome-casuale.netlify.app`.
6. (Consigliato) **Site configuration → Change site name** per un indirizzo più
   comodo, es. `magazzino-tuonome.netlify.app`.

**Se aggiungi o cambi le variabili dopo il primo deploy:** vai su **Deploys →
Trigger deploy → Deploy site**, perché i valori vengono inseriti nell'app al
momento della costruzione.

**Se l'app mostra "Configurazione mancante"**: le due variabili non sono
impostate (o hanno un errore di battitura). Controllale e rifai il deploy.

Ogni volta che il codice su GitHub viene aggiornato, Netlify ripubblica l'app
da solo. Sui telefoni comparirà l'avviso *"È disponibile una nuova versione"*
con il pulsante **Aggiorna**.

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

**Aggiungere una persona:** come al punto 2.4 (Authentication → Users → Add
user → Create new user, con *Auto Confirm User*). Comunicale email e password
iniziale: potrà cambiarla da **Altro → Impostazioni → Password**.

**Bloccare subito una persona** (es. un collaboratore che non lavora più con
te): Supabase → **Table Editor** → tabella **profili** → nella sua riga metti
**attivo** = `false` → **Save**. Non vedrà più nessun dato, anche se ha l'app
aperta. Per riattivarla rimetti `true`.

> Meglio disattivare che eliminare: lo storico continua a mostrare chi ha fatto
> cosa.

**Password dimenticata:** il titolare può impostarne una nuova dal **SQL Editor**:

```sql
update auth.users
set encrypted_password = extensions.crypt('NuovaPassword123', extensions.gen_salt('bf'))
where email = 'persona@email.it';
```

Poi la persona entra con la nuova password e la cambia dalle Impostazioni.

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
   provarla usa l'app pubblicata su Netlify (o scrivi il codice a mano).

Altri comandi utili:

| Comando | Cosa fa |
|---|---|
| `npm run build` | Costruisce la versione da pubblicare (cartella `dist`) |
| `npm run preview` | Prova la versione costruita, con l'installazione PWA |
| `npm run lint` | Controlla il codice |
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

**Backup:** il piano gratuito di Supabase **non** fa backup automatici e mette
in pausa il progetto dopo 7 giorni senza attività (si riattiva con un clic
dalla dashboard di Supabase). Valuta il piano a pagamento quando l'app sarà in
uso quotidiano.

---

## 8. Come è fatto il progetto

**Tecnologie:** React + TypeScript + Vite, Tailwind CSS, vite-plugin-pwa,
Supabase (PostgreSQL, Auth, Storage), React Router, TanStack Query,
GSAP per le animazioni (grafica in stile Apple).
Hosting su Netlify.

```
├── public/                  icone, logo, robots.txt, schermate di avvio iOS
├── supabase/migrations/     script SQL del database, numerati
├── src/
│   ├── app/                 avvio, elenco delle pagine, pagina di errore
│   ├── components/
│   │   ├── layout/          barra in basso, intestazioni, avvisi offline/aggiornamento
│   │   └── ui/              pulsanti, campi, riquadri, badge di stato
│   ├── features/            una cartella per ogni sezione dell'app
│   │   ├── auth/            accesso, protezione delle pagine
│   │   ├── dashboard/  inventario/  scanner/
│   │   ├── lavori/  anagrafiche/  preventivi/  statistiche/  manutenzione/  uscite/  subnoleggi/
│   │   └── altro/  impostazioni/
│   ├── lib/                 collegamento Supabase, formati italiani, colori di stato, tema, animazioni
│   └── types/               tipi delle tabelle del database
├── netlify.toml             configurazione di Netlify (anche noindex e sicurezza)
└── .env.example             nomi delle variabili d'ambiente (senza valori)
```

**Sicurezza**
- Nessuna pagina è visibile senza login; non esiste la registrazione pubblica.
- Row Level Security attiva su tutte le tabelle: solo gli utenti autenticati e
  attivi leggono e scrivono.
- Stati e quantità del materiale cambiano solo tramite le azioni dell'app, che
  le registrano nello storico (chi, quando, cosa). Lo storico non è modificabile.
- Nessuna indicizzazione sui motori di ricerca (`robots.txt`, meta tag e
  intestazione `X-Robots-Tag`).
- Le chiavi stanno solo nelle variabili d'ambiente, mai nel codice.

Le scelte di progetto e il piano degli step sono descritti in
[`docs/PROGETTO.md`](docs/PROGETTO.md).
