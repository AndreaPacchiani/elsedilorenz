-- =====================================================================
--  MAGAZZINO SERVICE — Schema del database (MVP)
--  File: supabase/migrations/0001_schema_iniziale.sql
--
--  COME SI USA
--  Supabase → SQL Editor → "New query" → incolla TUTTO il file → "Run".
--  Va eseguito UNA SOLA VOLTA, su un progetto nuovo.
--  È racchiuso in una transazione: se qualcosa va storto non viene
--  salvato nulla e lo si può rilanciare dopo aver corretto.
--
--  CONTENUTO
--    1. Tipi (elenchi di valori fissi)
--    2. Tabelle e relazioni
--    3. Funzioni e trigger di servizio (codici automatici, date di
--       modifica, storico, protezioni)
--    4. Sicurezza: Row Level Security e permessi per colonna
--    5. Bucket privato per le foto
--    6. Dati iniziali (categorie)
--
--  Le funzioni di logica (calcolo disponibilità, uscita/rientro,
--  guasti e riparazioni, cambio stato dei lavori...) arriveranno nei
--  file successivi (0002, 0003...), insieme allo step in cui servono.
-- =====================================================================

begin;

-- =====================================================================
-- 1. TIPI
-- =====================================================================

-- Ruolo utente: in MVP tutti gli utenti attivi possono fare tutto.
-- Il ruolo è già salvato per la fase 2 (admin / tecnico con meno permessi).
create type public.ruolo_utente as enum ('admin', 'tecnico');

-- serializzato = ogni pezzo tracciato singolarmente (mixer, testa mobile...)
-- quantita     = si gestisce solo il numero (cavi, clamp...)
create type public.tipo_articolo as enum ('serializzato', 'quantita');

-- Stato FISICO del singolo pezzo.
-- "Impegnato" NON è salvato qui: è calcolato dall'app (pezzo in
-- magazzino ma già assegnato a un lavoro confermato).
create type public.stato_pezzo as enum (
  'disponibile', 'fuori', 'manutenzione', 'perso', 'dismesso'
);

create type public.stato_lavoro as enum (
  'opzione', 'confermato', 'fuori', 'rientrato', 'chiuso', 'annullato'
);

-- Avanzamento di un singolo pezzo all'interno di un lavoro
create type public.stato_pezzo_lavoro as enum (
  'da_caricare',            -- assegnato al lavoro, ancora in magazzino
  'caricato',               -- uscito con il lavoro
  'rientrato_ok',
  'rientrato_danneggiato',  -- rientrato e mandato in manutenzione
  'mancante',               -- non rientrato, da risolvere
  'ritrovato',              -- era mancante, poi è tornato
  'perso'                   -- era mancante, dato per perso
);

create type public.stato_subnoleggio as enum (
  'prenotato', 'ritirato', 'riconsegnato', 'annullato'
);

create type public.stato_manutenzione as enum ('aperta', 'in_riparazione', 'chiusa');
create type public.esito_manutenzione as enum ('riparato', 'non_riparabile', 'nessun_guasto');
create type public.tipo_riparatore    as enum ('interno', 'esterno');

-- Tipi di voce dello storico movimenti
create type public.tipo_movimento as enum (
  'carico',               -- materiale nuovo entrato in inventario
  'uscita',               -- caricato per un lavoro
  'annullo_uscita',       -- scansione sbagliata in uscita, tolto dal carico
  'rientro_ok',
  'rientro_danneggiato',
  'mancante',
  'ritrovato',
  'perso',
  'guasto',               -- segnalato guasto (anche fuori da un lavoro)
  'riparato',             -- chiusura di una manutenzione
  'dismesso',
  'rettifica'             -- correzione manuale di stato o quantità
);


-- =====================================================================
-- 2. TABELLE
-- =====================================================================

-- ---------------------------------------------------------------------
-- Profili utente (uno per ogni utente creato in Authentication)
-- ---------------------------------------------------------------------
create table public.profili (
  id          uuid primary key references auth.users (id) on delete cascade,
  nome        text not null default '',
  ruolo       public.ruolo_utente not null default 'tecnico',
  attivo      boolean not null default true,   -- false = accesso bloccato subito
  created_at  timestamptz not null default now()
);
comment on table public.profili is 'Utenti dell''app. Per bloccare qualcuno: attivo = false.';

-- ---------------------------------------------------------------------
-- Categorie (Audio, Luci, ...) — modificabili dall'app
-- ---------------------------------------------------------------------
create table public.categorie (
  id               uuid primary key default gen_random_uuid(),
  nome             text not null unique,
  prefisso         text not null unique check (prefisso ~ '^[A-Z]{2,4}$'),  -- per i codici: AUD-0001
  prossimo_numero  integer not null default 1,   -- contatore interno per i codici articolo
  ordine           smallint not null default 0,
  archiviato_at    timestamptz
);
comment on table public.categorie is 'Categorie di materiale. Il prefisso serve a generare i codici articolo.';

-- ---------------------------------------------------------------------
-- Ubicazioni in magazzino (scaffale / zona)
-- ---------------------------------------------------------------------
create table public.ubicazioni (
  id             uuid primary key default gen_random_uuid(),
  nome           text not null unique,     -- es. "Scaffale A3", "Zona truss"
  note           text,
  ordine         smallint not null default 0,
  archiviato_at  timestamptz
);

-- ---------------------------------------------------------------------
-- Anagrafiche: clienti E fornitori nella stessa tabella
-- (tra service capita spesso che un collega sia entrambe le cose)
-- ---------------------------------------------------------------------
create table public.anagrafiche (
  id               uuid primary key default gen_random_uuid(),
  ragione_sociale  text not null,            -- nome e cognome o ragione sociale
  is_cliente       boolean not null default true,
  is_fornitore     boolean not null default false,
  referente        text,
  telefono         text,
  email            text,
  partita_iva      text,
  codice_fiscale   text,
  indirizzo        text,                     -- servirà per bolle e preventivi (fase 2)
  note             text,
  archiviato_at    timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  created_by       uuid default auth.uid() references public.profili (id) on delete set null,
  constraint anagrafica_cliente_o_fornitore check (is_cliente or is_fornitore)
);
comment on table public.anagrafiche is 'Clienti e fornitori (anche laboratori di riparazione e service da cui si sub-noleggia).';

-- ---------------------------------------------------------------------
-- Articoli: l'anagrafica del materiale
-- ---------------------------------------------------------------------
create table public.articoli (
  id                 uuid primary key default gen_random_uuid(),
  tipo               public.tipo_articolo not null,    -- non modificabile dopo la creazione
  nome               text not null,
  categoria_id       uuid not null references public.categorie (id),
  marca              text,
  modello            text,
  codice_interno     text not null unique,  -- se lasciato vuoto viene generato (es. AUD-0012)
  ubicazione_id      uuid references public.ubicazioni (id) on delete set null,
  peso_kg            numeric(8,2)  check (peso_kg >= 0),
  valore_eur         numeric(10,2) check (valore_eur >= 0),         -- valore unitario
  prezzo_giorno_eur  numeric(10,2) check (prezzo_giorno_eur >= 0),  -- noleggio, opzionale
  quantita_totale    integer not null default 0 check (quantita_totale >= 0),  -- solo articoli A QUANTITÀ
  foto_path          text,                  -- percorso del file nel bucket "foto"
  note               text,
  prossimo_n_pezzo   integer not null default 1,   -- contatore interno per i codici dei pezzi
  archiviato_at      timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  created_by         uuid default auth.uid() references public.profili (id) on delete set null,
  constraint quantita_solo_per_articoli_a_quantita
    check (tipo = 'quantita' or quantita_totale = 0)
);
create index articoli_categoria_idx  on public.articoli (categoria_id);
create index articoli_ubicazione_idx on public.articoli (ubicazione_id);
comment on table public.articoli is 'Anagrafica del materiale. Per i serializzati i singoli pezzi sono nella tabella pezzi.';

-- ---------------------------------------------------------------------
-- Pezzi: le singole unità degli articoli SERIALIZZATI
-- ---------------------------------------------------------------------
create table public.pezzi (
  id              uuid primary key default gen_random_uuid(),
  articolo_id     uuid not null references public.articoli (id) on delete restrict,
  codice          text not null unique,   -- contenuto del QR (generato: AUD-0012-03)
  numero_serie    text,
  data_acquisto   date,
  stato           public.stato_pezzo not null default 'disponibile',
  ubicazione_id   uuid references public.ubicazioni (id) on delete set null,  -- solo se diversa da quella dell'articolo
  note            text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  created_by      uuid default auth.uid() references public.profili (id) on delete set null,
  constraint pezzi_id_articolo_unico unique (id, articolo_id)   -- serve ai vincoli di coerenza
);
create unique index pezzi_seriale_unico on public.pezzi (articolo_id, numero_serie)
  where numero_serie is not null;
create index pezzi_articolo_idx on public.pezzi (articolo_id);
create index pezzi_stato_idx    on public.pezzi (stato);
comment on table public.pezzi is 'Singoli pezzi degli articoli serializzati. Lo stato cambia solo tramite le azioni dell''app (che lo registrano nello storico).';

-- ---------------------------------------------------------------------
-- Lavori / noleggi
-- ---------------------------------------------------------------------
create table public.lavori (
  id                     uuid primary key default gen_random_uuid(),
  numero                 integer generated always as identity unique,  -- numero leggibile (#123)
  nome                   text not null,
  cliente_id             uuid references public.anagrafiche (id) on delete restrict,
  luogo                  text,
  referente              text,              -- referente sul posto
  referente_telefono     text,
  data_uscita            timestamptz not null,   -- data e ora di uscita dal magazzino
  data_evento            date,
  data_evento_fine       date,                   -- solo per eventi su più giorni
  data_rientro_prevista  timestamptz not null,
  stato                  public.stato_lavoro not null default 'opzione',
  note                   text,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  created_by             uuid default auth.uid() references public.profili (id) on delete set null,
  constraint lavori_date_coerenti  check (data_rientro_prevista > data_uscita),
  constraint lavori_evento_coerente check (data_evento_fine is null or data_evento_fine >= data_evento)
);
create index lavori_stato_idx   on public.lavori (stato);
create index lavori_uscita_idx  on public.lavori (data_uscita);
create index lavori_rientro_idx on public.lavori (data_rientro_prevista);
create index lavori_cliente_idx on public.lavori (cliente_id);
comment on table public.lavori is 'Eventi e noleggi. Il periodo di impegno del materiale va da data_uscita a data_rientro_prevista.';

-- ---------------------------------------------------------------------
-- Righe materiale di un lavoro (una riga per articolo)
-- ---------------------------------------------------------------------
create table public.lavoro_righe (
  id                uuid primary key default gen_random_uuid(),
  lavoro_id         uuid not null references public.lavori (id) on delete cascade,
  articolo_id       uuid not null references public.articoli (id) on delete restrict,
  quantita          integer not null check (quantita > 0),
  -- Avanzamento per gli articoli A QUANTITÀ
  -- (per i serializzati fa fede la tabella lavoro_pezzi)
  qta_caricata      integer not null default 0 check (qta_caricata >= 0),
  qta_rientrata_ok  integer not null default 0 check (qta_rientrata_ok >= 0),
  qta_danneggiata   integer not null default 0 check (qta_danneggiata >= 0),
  qta_mancante      integer not null default 0 check (qta_mancante >= 0),  -- mancanti ANCORA da risolvere
  qta_ritrovata     integer not null default 0 check (qta_ritrovata >= 0),
  qta_persa         integer not null default 0 check (qta_persa >= 0),
  -- true = sovrapprenotazione accettata consapevolmente ("forza aggiunta")
  forzata           boolean not null default false,
  note              text,
  ordine            integer not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  created_by        uuid default auth.uid() references public.profili (id) on delete set null,
  constraint lavoro_righe_articolo_unico unique (lavoro_id, articolo_id),
  constraint lavoro_righe_chiave_coerenza unique (id, lavoro_id, articolo_id),
  constraint lavoro_righe_caricata_max check (qta_caricata <= quantita),
  constraint lavoro_righe_rientri_max check (
    qta_rientrata_ok + qta_danneggiata + qta_mancante + qta_ritrovata + qta_persa <= qta_caricata
  )
);
create index lavoro_righe_articolo_idx on public.lavoro_righe (articolo_id);
comment on table public.lavoro_righe is 'Materiale richiesto da un lavoro, con quantità e avanzamento di uscita/rientro.';

-- ---------------------------------------------------------------------
-- Pezzi specifici assegnati a un lavoro (solo articoli serializzati)
-- ---------------------------------------------------------------------
create table public.lavoro_pezzi (
  id             uuid primary key default gen_random_uuid(),
  lavoro_id      uuid not null,
  riga_id        uuid not null,
  articolo_id    uuid not null,
  pezzo_id       uuid not null,
  stato          public.stato_pezzo_lavoro not null default 'da_caricare',
  caricato_at    timestamptz,
  caricato_da    uuid references public.profili (id) on delete set null,
  rientrato_at   timestamptz,
  rientrato_da   uuid references public.profili (id) on delete set null,
  note           text,
  -- Coerenza: la riga appartiene a quel lavoro e a quell'articolo,
  -- e il pezzo è proprio un pezzo di quell'articolo.
  constraint lavoro_pezzi_riga_fk foreign key (riga_id, lavoro_id, articolo_id)
    references public.lavoro_righe (id, lavoro_id, articolo_id) on delete cascade,
  constraint lavoro_pezzi_pezzo_fk foreign key (pezzo_id, articolo_id)
    references public.pezzi (id, articolo_id) on delete restrict,
  constraint lavoro_pezzi_unico unique (lavoro_id, pezzo_id)
);
create index lavoro_pezzi_pezzo_idx on public.lavoro_pezzi (pezzo_id);
create index lavoro_pezzi_riga_idx  on public.lavoro_pezzi (riga_id);
comment on table public.lavoro_pezzi is 'Quali pezzi serializzati vanno/sono andati a un lavoro e con quale esito.';

-- ---------------------------------------------------------------------
-- Sub-noleggi: materiale preso in affitto da altri service
-- ---------------------------------------------------------------------
create table public.subnoleggi (
  id                uuid primary key default gen_random_uuid(),
  fornitore_id      uuid not null references public.anagrafiche (id) on delete restrict,
  lavoro_id         uuid references public.lavori (id) on delete set null,  -- lavoro che lo usa
  data_ritiro       timestamptz not null,
  data_riconsegna   timestamptz not null,
  stato             public.stato_subnoleggio not null default 'prenotato',
  costo_eur         numeric(10,2) check (costo_eur >= 0),
  ritirato_at       timestamptz,
  riconsegnato_at   timestamptz,
  note              text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  created_by        uuid default auth.uid() references public.profili (id) on delete set null,
  constraint subnoleggi_date_coerenti check (data_riconsegna > data_ritiro)
);
create index subnoleggi_lavoro_idx      on public.subnoleggi (lavoro_id);
create index subnoleggi_riconsegna_idx  on public.subnoleggi (data_riconsegna);

create table public.subnoleggio_righe (
  id              uuid primary key default gen_random_uuid(),
  subnoleggio_id  uuid not null references public.subnoleggi (id) on delete cascade,
  -- Se è un articolo che abbiamo anche noi a catalogo, collegarlo fa sì
  -- che conti come disponibile nel periodo del sub-noleggio.
  articolo_id     uuid references public.articoli (id) on delete restrict,
  descrizione     text,      -- obbligatoria se il materiale non è a catalogo (es. "Ledwall 4x3")
  quantita        integer not null check (quantita > 0),
  note            text,
  constraint subnoleggio_righe_cosa check (articolo_id is not null or nullif(btrim(descrizione), '') is not null)
);
create index subnoleggio_righe_sub_idx      on public.subnoleggio_righe (subnoleggio_id);
create index subnoleggio_righe_articolo_idx on public.subnoleggio_righe (articolo_id);
comment on table public.subnoleggi is 'Materiale preso a noleggio da terzi: conta come disponibile solo tra data_ritiro e data_riconsegna.';

-- ---------------------------------------------------------------------
-- Manutenzioni: guasti e riparazioni
-- ---------------------------------------------------------------------
create table public.manutenzioni (
  id               uuid primary key default gen_random_uuid(),
  articolo_id      uuid not null references public.articoli (id) on delete restrict,
  pezzo_id         uuid,                 -- valorizzato per gli articoli serializzati
  quantita         integer not null default 1 check (quantita > 0),   -- per gli articoli a quantità (es. 3 cavi)
  lavoro_id        uuid references public.lavori (id) on delete set null,  -- lavoro da cui è rientrato danneggiato
  problema         text not null,
  segnalato_at     timestamptz not null default now(),
  segnalato_da     uuid default auth.uid() references public.profili (id) on delete set null,
  stato            public.stato_manutenzione not null default 'aperta',
  riparatore_tipo  public.tipo_riparatore,
  riparatore_nome  text,                 -- tecnico interno o nome del laboratorio
  laboratorio_id   uuid references public.anagrafiche (id) on delete set null,  -- se il laboratorio è in anagrafica
  costo_eur        numeric(10,2) check (costo_eur >= 0),
  esito            public.esito_manutenzione,
  chiuso_at        timestamptz,
  note             text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  created_by       uuid default auth.uid() references public.profili (id) on delete set null,
  constraint manutenzioni_pezzo_fk foreign key (pezzo_id, articolo_id)
    references public.pezzi (id, articolo_id) on delete restrict,
  constraint manutenzioni_pezzo_singolo check (pezzo_id is null or quantita = 1),
  constraint manutenzioni_chiusura_coerente
    check ((stato = 'chiusa') = (esito is not null and chiuso_at is not null))
);
create index manutenzioni_aperte_idx   on public.manutenzioni (stato) where stato <> 'chiusa';
create index manutenzioni_pezzo_idx    on public.manutenzioni (pezzo_id);
create index manutenzioni_articolo_idx on public.manutenzioni (articolo_id);
comment on table public.manutenzioni is 'Registro guasti e riparazioni. Le righe non chiuse formano la lista "Da riparare".';

-- ---------------------------------------------------------------------
-- Movimenti: lo storico. Scritto SOLO dalle funzioni del database,
-- non modificabile né cancellabile dall'app.
-- ---------------------------------------------------------------------
create table public.movimenti (
  id               bigint generated always as identity primary key,
  tipo             public.tipo_movimento not null,
  articolo_id      uuid not null references public.articoli (id) on delete cascade,
  pezzo_id         uuid references public.pezzi (id) on delete cascade,
  quantita         integer not null default 1 check (quantita > 0),
  lavoro_id        uuid references public.lavori (id) on delete set null,
  manutenzione_id  uuid references public.manutenzioni (id) on delete set null,
  note             text,
  utente_id        uuid default auth.uid() references public.profili (id) on delete set null,
  created_at       timestamptz not null default now()
);
create index movimenti_pezzo_idx    on public.movimenti (pezzo_id, created_at desc);
create index movimenti_articolo_idx on public.movimenti (articolo_id, created_at desc);
create index movimenti_lavoro_idx   on public.movimenti (lavoro_id);
comment on table public.movimenti is 'Storico di ogni movimento: chi, quando, cosa. Sola lettura per l''app.';


-- =====================================================================
-- 3. FUNZIONI E TRIGGER DI SERVIZIO
-- =====================================================================

-- L'utente che sta facendo la richiesta è loggato e attivo?
-- (usata da tutte le regole di sicurezza)
create function public.utente_attivo()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profili p
    where p.id = auth.uid() and p.attivo
  );
$$;

-- Crea il profilo quando aggiungi un utente da Authentication
create function public.trg_crea_profilo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profili (id, nome)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'nome', ''), split_part(new.email, '@', 1), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger crea_profilo_nuovo_utente
  after insert on auth.users
  for each row execute function public.trg_crea_profilo();

-- Profili per eventuali utenti creati PRIMA di lanciare questo script
insert into public.profili (id, nome)
select u.id, coalesce(split_part(u.email, '@', 1), '')
from auth.users u
on conflict (id) do nothing;

-- Date di creazione/modifica e autore, impostate dal database
-- (non falsificabili dall'app)
create function public.trg_audit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.updated_at := now();
    new.created_by := coalesce(auth.uid(), new.created_by);
  else
    new.created_at := old.created_at;
    new.created_by := old.created_by;
    new.updated_at := now();
  end if;
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'anagrafiche', 'articoli', 'pezzi', 'lavori', 'lavoro_righe', 'subnoleggi', 'manutenzioni'
  ] loop
    execute format(
      'create trigger audit before insert or update on public.%I
         for each row execute function public.trg_audit()', t);
  end loop;
end;
$$;

-- Riempie con zeri a sinistra SENZA mai troncare (lpad tronca!)
create function public.zeri(n integer, cifre integer)
returns text
language sql
immutable
set search_path = ''
as $$
  select lpad(n::text, greatest(cifre, length(n::text)), '0');
$$;

-- Codice articolo: se vuoto viene generato dal prefisso della
-- categoria (AUD-0001, AUD-0002, LUC-0001...). Sempre maiuscolo.
create function public.trg_articoli_codice()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prefisso text;
  v_numero   integer;
begin
  if new.codice_interno is null or btrim(new.codice_interno) = '' then
    loop
      update public.categorie
         set prossimo_numero = prossimo_numero + 1
       where id = new.categoria_id
      returning prefisso, prossimo_numero - 1 into v_prefisso, v_numero;

      if not found then
        raise exception 'Categoria non trovata';
      end if;

      new.codice_interno := v_prefisso || '-' || public.zeri(v_numero, 4);
      -- salta i numeri già usati a mano
      exit when not exists (
        select 1 from public.articoli a
        where a.codice_interno = new.codice_interno and a.id <> new.id
      );
    end loop;
  else
    new.codice_interno := upper(btrim(new.codice_interno));
  end if;
  return new;
end;
$$;

create trigger codice
  before insert or update of codice_interno on public.articoli
  for each row execute function public.trg_articoli_codice();

-- Codice pezzo: se vuoto viene generato dal codice dell'articolo
-- (AUD-0012-01, AUD-0012-02...). Controlla anche che l'articolo
-- sia serializzato.
create function public.trg_pezzi_codice()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tipo    public.tipo_articolo;
  v_base    text;
  v_numero  integer;
begin
  if tg_op = 'INSERT' then
    select a.tipo into v_tipo from public.articoli a where a.id = new.articolo_id;
    if v_tipo is distinct from 'serializzato' then
      raise exception 'I pezzi singoli si possono aggiungere solo agli articoli serializzati';
    end if;
  end if;

  if new.codice is null or btrim(new.codice) = '' then
    loop
      update public.articoli
         set prossimo_n_pezzo = prossimo_n_pezzo + 1
       where id = new.articolo_id
      returning codice_interno, prossimo_n_pezzo - 1 into v_base, v_numero;

      new.codice := v_base || '-' || public.zeri(v_numero, 2);
      exit when not exists (
        select 1 from public.pezzi p
        where p.codice = new.codice and p.id <> new.id
      );
    end loop;
  else
    new.codice := upper(btrim(new.codice));
  end if;
  return new;
end;
$$;

create trigger codice
  before insert or update of codice on public.pezzi
  for each row execute function public.trg_pezzi_codice();

-- Storico: registra il "carico" di materiale nuovo
create function public.trg_storico_carico()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'pezzi' then
    insert into public.movimenti (tipo, articolo_id, pezzo_id, quantita, note)
    values ('carico', new.articolo_id, new.id, 1, 'Nuovo pezzo in inventario');
  elsif new.tipo = 'quantita' and new.quantita_totale > 0 then
    insert into public.movimenti (tipo, articolo_id, quantita, note)
    values ('carico', new.id, new.quantita_totale, 'Quantità iniziale');
  end if;
  return null;
end;
$$;

create trigger storico_carico
  after insert on public.pezzi
  for each row execute function public.trg_storico_carico();

create trigger storico_carico
  after insert on public.articoli
  for each row execute function public.trg_storico_carico();

-- Protezione: non si può togliere da un lavoro materiale già caricato
-- (vale anche per l'eliminazione dell'intero lavoro)
create function public.trg_lavoro_righe_blocca_eliminazione()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.qta_caricata > 0 or exists (
    select 1 from public.lavoro_pezzi lp
    where lp.riga_id = old.id and lp.stato <> 'da_caricare'
  ) then
    raise exception 'Non si può eliminare: parte di questo materiale è già stata caricata. Annulla prima il carico.';
  end if;
  return old;
end;
$$;

create trigger blocca_eliminazione
  before delete on public.lavoro_righe
  for each row execute function public.trg_lavoro_righe_blocca_eliminazione();


-- =====================================================================
-- 4. SICUREZZA
-- =====================================================================

-- 4.1 Chi NON ha fatto login (ruolo "anon") non vede e non fa nulla.
--     (La RLS lo bloccherebbe comunque: questa è una seconda barriera.)
revoke all     on all tables    in schema public from anon;
revoke all     on all sequences in schema public from anon;
revoke execute on all functions in schema public from public, anon;
alter default privileges in schema public revoke all     on tables    from anon;
alter default privileges in schema public revoke all     on sequences from anon;
alter default privileges in schema public revoke execute on functions from public, anon;

grant execute on function public.utente_attivo() to authenticated;
revoke truncate, references, trigger on all tables in schema public from authenticated;

-- 4.2 Row Level Security: ogni utente autenticato E attivo ha accesso
--     ai dati (in MVP non ci sono differenze tra utenti).
do $$
declare
  t text;
begin
  foreach t in array array[
    'categorie', 'ubicazioni', 'anagrafiche', 'articoli', 'pezzi',
    'lavori', 'lavoro_righe', 'lavoro_pezzi', 'subnoleggi',
    'subnoleggio_righe', 'manutenzioni'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "utenti attivi" on public.%I
         for all to authenticated
         using ((select public.utente_attivo()))
         with check ((select public.utente_attivo()))', t);
  end loop;
end;
$$;

-- Un lavoro nuovo può nascere solo come Opzione o Confermato
-- (gli altri stati li impostano le azioni di uscita/rientro)
create policy "stato iniziale lavoro" on public.lavori
  as restrictive for insert to authenticated
  with check (stato in ('opzione', 'confermato'));

-- Storico: sola lettura
alter table public.movimenti enable row level security;
create policy "utenti attivi - lettura" on public.movimenti
  for select to authenticated
  using ((select public.utente_attivo()));

-- Profili: tutti vedono i nomi dei colleghi, ognuno modifica solo il proprio nome
alter table public.profili enable row level security;
create policy "utenti attivi - lettura" on public.profili
  for select to authenticated
  using ((select public.utente_attivo()));
create policy "modifica del proprio profilo" on public.profili
  for update to authenticated
  using (id = (select auth.uid()) and (select public.utente_attivo()))
  with check (id = (select auth.uid()));

-- 4.3 Permessi per colonna.
--     Stati, quantità e contatori cambiano SOLO tramite le funzioni
--     del database, che registrano ogni cambiamento nello storico.

-- profili: si può cambiare solo il proprio nome (non ruolo né attivo)
revoke insert, update, delete on public.profili from authenticated;
grant update (nome) on public.profili to authenticated;

-- categorie: il contatore dei codici non si tocca
revoke insert, update on public.categorie from authenticated;
grant insert (nome, prefisso, ordine)                on public.categorie to authenticated;
grant update (nome, prefisso, ordine, archiviato_at) on public.categorie to authenticated;

-- articoli: tipo e quantità iniziale si scelgono alla creazione;
-- dopo, la quantità si corregge con un'azione registrata (rettifica)
revoke insert, update on public.articoli from authenticated;
grant insert (tipo, nome, categoria_id, marca, modello, codice_interno, ubicazione_id,
              peso_kg, valore_eur, prezzo_giorno_eur, quantita_totale, foto_path, note)
  on public.articoli to authenticated;
grant update (nome, categoria_id, marca, modello, codice_interno, ubicazione_id,
              peso_kg, valore_eur, prezzo_giorno_eur, foto_path, note, archiviato_at)
  on public.articoli to authenticated;

-- pezzi: lo stato non si modifica direttamente
revoke insert, update on public.pezzi from authenticated;
grant insert (articolo_id, codice, numero_serie, data_acquisto, ubicazione_id, note)
  on public.pezzi to authenticated;
grant update (codice, numero_serie, data_acquisto, ubicazione_id, note)
  on public.pezzi to authenticated;

-- lavori: lo stato si cambia con l'azione dedicata (con i controlli)
revoke insert, update on public.lavori from authenticated;
grant insert (nome, cliente_id, luogo, referente, referente_telefono, data_uscita,
              data_evento, data_evento_fine, data_rientro_prevista, stato, note)
  on public.lavori to authenticated;
grant update (nome, cliente_id, luogo, referente, referente_telefono, data_uscita,
              data_evento, data_evento_fine, data_rientro_prevista, note)
  on public.lavori to authenticated;

-- righe del lavoro: i contatori di uscita/rientro li aggiornano le funzioni
revoke insert, update on public.lavoro_righe from authenticated;
grant insert (lavoro_id, articolo_id, quantita, forzata, note, ordine)
  on public.lavoro_righe to authenticated;
grant update (quantita, forzata, note, ordine)
  on public.lavoro_righe to authenticated;

-- pezzi del lavoro: solo tramite funzioni (assegnazione, uscita, rientro)
revoke insert, update, delete on public.lavoro_pezzi from authenticated;

-- manutenzioni: apertura e chiusura tramite funzioni (cambiano lo stato
-- del pezzo); i dettagli si possono completare liberamente
revoke insert, update, delete on public.manutenzioni from authenticated;
grant update (problema, riparatore_tipo, riparatore_nome, laboratorio_id, costo_eur, note)
  on public.manutenzioni to authenticated;

-- storico: sola lettura
revoke insert, update, delete on public.movimenti from authenticated;


-- =====================================================================
-- 5. FOTO (Supabase Storage, bucket PRIVATO)
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('foto', 'foto', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "foto - lettura" on storage.objects
  for select to authenticated
  using (bucket_id = 'foto' and (select public.utente_attivo()));
create policy "foto - caricamento" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'foto' and (select public.utente_attivo()));
create policy "foto - modifica" on storage.objects
  for update to authenticated
  using (bucket_id = 'foto' and (select public.utente_attivo()));
create policy "foto - eliminazione" on storage.objects
  for delete to authenticated
  using (bucket_id = 'foto' and (select public.utente_attivo()));


-- =====================================================================
-- 6. DATI INIZIALI
-- =====================================================================
insert into public.categorie (nome, prefisso, ordine) values
  ('Audio',                  'AUD', 1),
  ('Luci',                   'LUC', 2),
  ('Video',                  'VID', 3),
  ('Strutture/Truss',        'STR', 4),
  ('Rigging',                'RIG', 5),
  ('Cavi',                   'CAV', 6),
  ('Distribuzione corrente', 'COR', 7),
  ('Flight case',            'FC',  8),
  ('Varie',                  'VAR', 9);

commit;
