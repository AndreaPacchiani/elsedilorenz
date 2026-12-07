# Magazzino Service

Web app privata per gestire il magazzino del service audio, luci e video:
inventario, lavori, disponibilità per date, uscita/rientro con scansione QR,
sub-noleggi e manutenzione. Si installa sul telefono come un'app (PWA).

> **Stato:** step 1 di 9 completato: accesso, navigazione, tema scuro/chiaro,
> app installabile. Le sezioni Inventario, Lavori ecc. arrivano negli step
> successivi (l'avanzamento è visibile nella Dashboard dell'app).

---

## Indice

1. [Cosa serve](#1-cosa-serve)
2. [Preparare il database (Supabase)](#2-preparare-il-database-supabase)
3. [Mettere l'app online (Netlify)](#3-mettere-lapp-online-netlify)
4. [Installare l'app su iPhone e Android](#4-installare-lapp-su-iphone-e-android)
5. [Gestire gli utenti](#5-gestire-gli-utenti)
6. [Provare l'app sul computer (facoltativo)](#6-provare-lapp-sul-computer-facoltativo)
7. [Aggiornamenti del database](#7-aggiornamenti-del-database)
8. [Come è fatto il progetto](#8-come-è-fatto-il-progetto)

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

> Lo script va eseguito **una sola volta**. Gli step successivi porteranno
> nuovi file (`0002_…`, `0003_…`) da eseguire allo stesso modo, in ordine.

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

**Backup:** il piano gratuito di Supabase **non** fa backup automatici e mette
in pausa il progetto dopo 7 giorni senza attività (si riattiva con un clic
dalla dashboard di Supabase). Valuta il piano a pagamento quando l'app sarà in
uso quotidiano.

---

## 8. Come è fatto il progetto

**Tecnologie:** React + TypeScript + Vite, Tailwind CSS, vite-plugin-pwa,
Supabase (PostgreSQL, Auth, Storage), React Router, TanStack Query.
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
│   │   ├── dashboard/  inventario/  lavori/  scanner/
│   │   └── altro/  impostazioni/
│   ├── lib/                 collegamento Supabase, formati italiani, colori di stato, tema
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
