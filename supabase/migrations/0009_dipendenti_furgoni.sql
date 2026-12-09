-- =====================================================================
--  STEP 10 · DIPENDENTI, SQUADRE, COMPENSI E FURGONI
--  File: supabase/migrations/0009_dipendenti_furgoni.sql
--
--  Da eseguire una volta nel SQL Editor di Supabase, dopo lo 0008.
--
--  Due ruoli:
--    - RESPONSABILE (ruolo "admin"): vede e gestisce tutto, come prima;
--    - DIPENDENTE (ruolo "tecnico"): vede SOLO i lavori a cui è assegnato
--      (date, luogo, materiale, carico e rientro), l'inventario e lo
--      scanner. Non crea né modifica lavori, non vede clienti, preventivi,
--      prezzi, sub-noleggi né i compensi degli altri.
--
--  ATTENZIONE: se nessuno è ancora "admin", chi esiste già quando lanci
--  questo script diventa RESPONSABILE (prima tutti potevano fare tutto).
--  Se ti eri già messo "admin" (README, punto 2.4), gli altri utenti
--  restano DIPENDENTI: se serve, li cambi dall'app (Altro › Dipendenti).
--  I dipendenti nuovi si creano dall'app e nascono "dipendente".
--
--  Cosa fa:
--    1. profili: nome utente (per il login dei dipendenti) e telefono;
--       almeno un responsabile attivo deve sempre restare;
--    2. assegnazioni: chi lavora a quale lavoro, mansione e compenso;
--    3. furgoni (con scadenze) e furgoni assegnati ai lavori, con autista;
--    4. i prezzi degli articoli (valore e noleggio al giorno) passano in
--       una tabella a parte, articoli_prezzi, leggibile solo dai
--       responsabili: così un dipendente non li vede nemmeno interrogando
--       il database direttamente;
--    5. regole di accesso riscritte per ruolo;
--    6. le azioni di carico/rientro controllano che chi le fa sia
--       assegnato al lavoro (o responsabile); le azioni "da responsabile"
--       (cambiare stato, aggiungere materiale, dare per perso, rettifiche,
--       dismissioni, chiusura riparazioni) sono solo per i responsabili.
-- =====================================================================

begin;

-- =====================================================================
-- 1. PROFILI: nome utente, telefono, ruoli
-- =====================================================================
alter table public.profili
  add column username text check (username ~ '^[a-z0-9][a-z0-9._-]{2,29}$'),
  add column telefono text;
create unique index profili_username_unico on public.profili (username);
comment on column public.profili.username is 'Nome utente per il login dei dipendenti (l''email interna è nomeutente@dipendenti.local).';

-- Prima di questo step tutti potevano fare tutto: chi c'è già diventa
-- responsabile (poi, se serve, lo si cambia dall'app).
update public.profili set ruolo = 'admin'
where not exists (select 1 from public.profili where ruolo = 'admin');

-- Chi fa la richiesta è un responsabile attivo?
create function public.e_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profili p
    where p.id = auth.uid() and p.attivo and p.ruolo = 'admin'
  );
$$;

-- Il nuovo utente creato con nomeutente@dipendenti.local prende il nome
-- utente dall'email. Il ruolo NON si legge mai dai metadati: è
-- "dipendente", tranne per il primo utente di un'installazione nuova
-- (nessun responsabile attivo), che diventa responsabile.
create or replace function public.trg_crea_profilo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user text := lower(split_part(coalesce(new.email, ''), '@', 1));
begin
  insert into public.profili (id, nome, username, ruolo)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'nome', ''), split_part(new.email, '@', 1), ''),
    case when lower(coalesce(new.email, '')) like '%@dipendenti.local'
          and v_user ~ '^[a-z0-9][a-z0-9._-]{2,29}$'
          and not exists (select 1 from public.profili where username = v_user)
         then v_user end,
    case when exists (select 1 from public.profili where ruolo = 'admin' and attivo)
         then 'tecnico' else 'admin' end::public.ruolo_utente
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Ruolo e attivazione li cambia solo un responsabile (o il server).
-- Ognuno può cambiare il proprio nome e telefono.
create function public.trg_profili_controlli()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null and not public.e_admin()
     and (new.ruolo is distinct from old.ruolo or new.attivo is distinct from old.attivo) then
    raise exception 'Solo un responsabile può cambiare ruolo o accesso' using errcode = '42501';
  end if;
  new.username := old.username;   -- il nome utente è legato al login: non si cambia da qui
  return new;
end;
$$;
create trigger controlli before update on public.profili
  for each row execute function public.trg_profili_controlli();

-- Deve sempre restare almeno un responsabile attivo
create function public.trg_profili_un_responsabile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.ruolo = 'admin' and old.attivo
     and not exists (select 1 from public.profili where ruolo = 'admin' and attivo) then
    raise exception 'Deve restare almeno un responsabile attivo';
  end if;
  return null;
end;
$$;
create trigger un_responsabile after update or delete on public.profili
  for each row execute function public.trg_profili_un_responsabile();

drop policy "modifica del proprio profilo" on public.profili;
create policy "modifica del proprio profilo" on public.profili
  for update to authenticated
  using (id = (select auth.uid()) and (select public.utente_attivo()))
  with check (id = (select auth.uid()));
create policy "responsabili" on public.profili
  for update to authenticated
  using ((select public.e_admin()))
  with check ((select public.e_admin()));
revoke update on public.profili from authenticated;
grant update (nome, telefono, ruolo, attivo) on public.profili to authenticated;


-- =====================================================================
-- 2. ASSEGNAZIONI: la squadra di ogni lavoro, con compenso
-- =====================================================================
create table public.assegnazioni (
  id            uuid primary key default gen_random_uuid(),
  lavoro_id     uuid not null references public.lavori (id) on delete cascade,
  -- restrict: un dipendente con lavori in archivio si disattiva, non si elimina
  profilo_id    uuid not null references public.profili (id) on delete restrict,
  mansione      text,                                   -- es. "Fonico", "Facchino", "Autista"
  compenso_eur  numeric(10,2) check (compenso_eur >= 0), -- cifra fissa per questo lavoro
  pagato_at     timestamptz,                             -- null = ancora da pagare
  note          text,                                    -- visibili al dipendente
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid default auth.uid() references public.profili (id) on delete set null,
  constraint assegnazioni_unica unique (lavoro_id, profilo_id)
);
create index assegnazioni_profilo_idx on public.assegnazioni (profilo_id);
create trigger audit before insert or update on public.assegnazioni
  for each row execute function public.trg_audit();
comment on table public.assegnazioni is 'Chi lavora a quale lavoro (la squadra), con mansione e compenso. Il dipendente vede solo le proprie.';

-- I lavori a cui è assegnato chi fa la richiesta (per le regole di accesso)
create function public.miei_lavori()
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(a.lavoro_id), '{}')
  from public.assegnazioni a
  where a.profilo_id = auth.uid() and public.utente_attivo();
$$;

create function public.assegnato(p_lavoro_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.utente_attivo() and exists (
    select 1 from public.assegnazioni a
    where a.lavoro_id = p_lavoro_id and a.profilo_id = auth.uid()
  );
$$;

-- La squadra di un lavoro (nomi e mansioni, SENZA compensi):
-- per i dipendenti, che non leggono le assegnazioni dei colleghi
create function public.squadra_lavoro(p_lavoro_id uuid)
returns table (profilo_id uuid, nome text, telefono text, mansione text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.nome, p.telefono, a.mansione
  from public.assegnazioni a
  join public.profili p on p.id = a.profilo_id
  where a.lavoro_id = p_lavoro_id
    and (public.e_admin() or public.assegnato(p_lavoro_id))
  order by p.nome;
$$;

-- Quanti pezzi di ogni articolo arrivano da sub-noleggi collegati al
-- lavoro (non si caricano dal magazzino). I dipendenti non leggono i
-- sub-noleggi (costi, fornitori): qui vedono solo le quantità.
create function public.subnoleggiati_lavoro(p_lavoro_id uuid)
returns table (articolo_id uuid, quantita integer)
language sql
stable
security definer
set search_path = ''
as $$
  select sr.articolo_id, sum(sr.quantita)::integer
  from public.subnoleggio_righe sr
  join public.subnoleggi s on s.id = sr.subnoleggio_id
  where s.lavoro_id = p_lavoro_id
    and s.stato <> 'annullato'
    and sr.articolo_id is not null
    and (public.e_admin() or public.assegnato(p_lavoro_id))
  group by sr.articolo_id;
$$;


-- =====================================================================
-- 3. FURGONI
-- =====================================================================
create table public.furgoni (
  id                      uuid primary key default gen_random_uuid(),
  nome                    text not null,          -- es. "Ducato grande"
  targa                   text unique,
  note                    text,
  scadenza_assicurazione  date,
  scadenza_revisione      date,
  scadenza_bollo          date,
  archiviato_at           timestamptz,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  created_by              uuid default auth.uid() references public.profili (id) on delete set null
);
create trigger audit before insert or update on public.furgoni
  for each row execute function public.trg_audit();
comment on table public.furgoni is 'Mezzi del service, con le scadenze (assicurazione, revisione, bollo).';

create table public.lavoro_furgoni (
  id          uuid primary key default gen_random_uuid(),
  lavoro_id   uuid not null references public.lavori (id) on delete cascade,
  furgone_id  uuid not null references public.furgoni (id) on delete restrict,
  autista_id  uuid references public.profili (id) on delete set null,
  note        text,
  created_at  timestamptz not null default now(),
  constraint lavoro_furgoni_unico unique (lavoro_id, furgone_id)
);
create index lavoro_furgoni_furgone_idx on public.lavoro_furgoni (furgone_id);
create index lavoro_furgoni_autista_idx on public.lavoro_furgoni (autista_id);
comment on table public.lavoro_furgoni is 'Furgoni usati da un lavoro, con l''autista.';


-- =====================================================================
-- 4. PREZZI DEGLI ARTICOLI: tabella a parte, solo per i responsabili
-- =====================================================================
create table public.articoli_prezzi (
  articolo_id        uuid primary key references public.articoli (id) on delete cascade,
  valore_eur         numeric(10,2) check (valore_eur >= 0),         -- valore unitario
  prezzo_giorno_eur  numeric(10,2) check (prezzo_giorno_eur >= 0),  -- noleggio al giorno
  updated_at         timestamptz not null default now()
);
comment on table public.articoli_prezzi is 'Valore e prezzo di noleggio degli articoli. Solo i responsabili li leggono.';

insert into public.articoli_prezzi (articolo_id, valore_eur, prezzo_giorno_eur)
select id, valore_eur, prezzo_giorno_eur
from public.articoli
where valore_eur is not null or prezzo_giorno_eur is not null;

alter table public.articoli drop column valore_eur, drop column prezzo_giorno_eur;

create function public.trg_articoli_prezzi_data()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger data before insert or update on public.articoli_prezzi
  for each row execute function public.trg_articoli_prezzi_data();


-- =====================================================================
-- 5. REGOLE DI ACCESSO PER RUOLO
-- =====================================================================
do $$
declare
  t text;
begin
  -- via le vecchie regole "tutti gli utenti attivi fanno tutto"
  foreach t in array array[
    'categorie', 'ubicazioni', 'anagrafiche', 'articoli', 'pezzi',
    'lavori', 'lavoro_righe', 'lavoro_pezzi', 'subnoleggi',
    'subnoleggio_righe', 'manutenzioni', 'impostazioni', 'preventivi', 'preventivo_righe'
  ] loop
    execute format('drop policy "utenti attivi" on public.%I', t);
  end loop;
  execute 'drop policy "utenti attivi - lettura" on public.controlli_rientro';
  execute 'drop policy "utenti attivi - lettura" on public.movimenti';

  foreach t in array array['assegnazioni', 'furgoni', 'lavoro_furgoni', 'articoli_prezzi'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('revoke truncate, references, trigger on public.%I from authenticated', t);
  end loop;

  -- I responsabili fanno tutto su ogni tabella
  foreach t in array array[
    'categorie', 'ubicazioni', 'anagrafiche', 'articoli', 'articoli_prezzi', 'pezzi',
    'lavori', 'lavoro_righe', 'lavoro_pezzi', 'subnoleggi', 'subnoleggio_righe',
    'manutenzioni', 'impostazioni', 'preventivi', 'preventivo_righe',
    'assegnazioni', 'furgoni', 'lavoro_furgoni'
  ] loop
    execute format(
      'create policy "responsabili" on public.%I
         for all to authenticated
         using ((select public.e_admin()))
         with check ((select public.e_admin()))', t);
  end loop;

  -- Magazzino e furgoni: tutti gli utenti attivi li vedono
  foreach t in array array['categorie', 'ubicazioni', 'articoli', 'pezzi', 'manutenzioni', 'furgoni'] loop
    execute format(
      'create policy "lettura" on public.%I
         for select to authenticated
         using ((select public.utente_attivo()))', t);
  end loop;

  -- Lavori e ciò che ne dipende: il dipendente vede solo i suoi
  foreach t in array array['lavoro_righe', 'lavoro_pezzi', 'controlli_rientro', 'lavoro_furgoni'] loop
    execute format(
      'create policy "lavori assegnati" on public.%I
         for select to authenticated
         using (lavoro_id = any ((select public.miei_lavori())::uuid[]))', t);
  end loop;
end;
$$;

create policy "lavori assegnati" on public.lavori
  for select to authenticated
  using (id = any ((select public.miei_lavori())::uuid[]));

-- I verbali di rientro li scrive solo chiudi_rientro: lettura per i responsabili
create policy "responsabili - lettura" on public.controlli_rientro
  for select to authenticated
  using ((select public.e_admin()));

-- Storico: i responsabili tutto, i dipendenti i movimenti senza lavoro
-- (manutenzioni, rettifiche) e quelli dei propri lavori
create policy "lettura" on public.movimenti
  for select to authenticated
  using (
    (select public.e_admin())
    or ((select public.utente_attivo())
        and (lavoro_id is null or lavoro_id = any ((select public.miei_lavori())::uuid[])))
  );

-- Assegnazioni: ognuno vede le proprie (con il proprio compenso)
create policy "le mie assegnazioni" on public.assegnazioni
  for select to authenticated
  using (profilo_id = (select auth.uid()) and (select public.utente_attivo()));

-- Foto: tutti le vedono, solo i responsabili le cambiano
drop policy "foto - caricamento"   on storage.objects;
drop policy "foto - modifica"      on storage.objects;
drop policy "foto - eliminazione"  on storage.objects;
create policy "foto - caricamento" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'foto' and (select public.e_admin()));
create policy "foto - modifica" on storage.objects
  for update to authenticated
  using (bucket_id = 'foto' and (select public.e_admin()));
create policy "foto - eliminazione" on storage.objects
  for delete to authenticated
  using (bucket_id = 'foto' and (select public.e_admin()));


-- =====================================================================
-- 6. AZIONI: chi può fare cosa
-- =====================================================================

-- Tutte le azioni di carico, uscita e rientro passano da qui: ora
-- controlla anche che chi le fa sia assegnato al lavoro (o responsabile)
create or replace function public._blocca_lavoro(p_lavoro_id uuid, p_stati public.stato_lavoro[], p_azione text)
returns public.lavori
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.lavori%rowtype;
begin
  if not public.utente_attivo() then
    raise exception 'Utente non autorizzato' using errcode = '42501';
  end if;
  if not public.e_admin() and not public.assegnato(p_lavoro_id) then
    raise exception 'Non sei nella squadra di questo lavoro' using errcode = '42501';
  end if;
  select * into v from public.lavori where id = p_lavoro_id for update;
  if not found then
    raise exception 'Lavoro non trovato';
  end if;
  if not (v.stato = any (p_stati)) then
    raise exception 'Il lavoro #% è "%": % non si può fare', v.numero, v.stato, p_azione;
  end if;
  return v;
end;
$$;

-- Blocca chi non è responsabile (interna)
create function public._solo_admin(p_azione text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.e_admin() then
    raise exception 'Solo un responsabile può %', p_azione using errcode = '42501';
  end if;
end;
$$;

-- Le funzioni esistenti restano com'erano (rinominate in _..._base, non
-- chiamabili dall'app); al loro posto, con lo stesso nome e gli stessi
-- parametri, una funzione che prima controlla il ruolo.
alter function public.carica_pezzo(uuid, uuid, boolean)                                  rename to _carica_pezzo_base;
alter function public.carica_quantita(uuid, uuid, integer, boolean)                      rename to _carica_quantita_base;
alter function public.chiudi_rientro(uuid, boolean)                                      rename to _chiudi_rientro_base;
alter function public.risolvi_mancante(uuid, text, uuid, uuid, integer)                  rename to _risolvi_mancante_base;
alter function public.cambia_stato_lavoro(uuid, public.stato_lavoro)                     rename to _cambia_stato_lavoro_base;
alter function public.cambia_stato_subnoleggio(uuid, public.stato_subnoleggio)           rename to _cambia_stato_subnoleggio_base;
alter function public.rettifica_quantita(uuid, integer, text)                            rename to _rettifica_quantita_base;
alter function public.dismetti_pezzo(uuid, text)                                         rename to _dismetti_pezzo_base;
alter function public.ripristina_pezzo(uuid, text)                                       rename to _ripristina_pezzo_base;
alter function public.segna_in_riparazione(uuid, boolean)                                rename to _segna_in_riparazione_base;
alter function public.chiudi_manutenzione(uuid, public.esito_manutenzione, numeric, text) rename to _chiudi_manutenzione_base;

-- Carico: il dipendente carica quello che è in lista; aggiungere al
-- lavoro materiale non previsto lo decide un responsabile
create function public.carica_pezzo(p_lavoro_id uuid, p_pezzo_id uuid, p_aggiungi boolean default false)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(p_aggiungi, false) then
    perform public._solo_admin('aggiungere al lavoro materiale non in lista');
  end if;
  return public._carica_pezzo_base(p_lavoro_id, p_pezzo_id, p_aggiungi);
end;
$$;

create function public.carica_quantita(
  p_lavoro_id uuid, p_articolo_id uuid, p_delta integer, p_aggiungi boolean default false
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(p_aggiungi, false) then
    perform public._solo_admin('aggiungere al lavoro materiale non in lista');
  end if;
  return public._carica_quantita_base(p_lavoro_id, p_articolo_id, p_delta, p_aggiungi);
end;
$$;

-- Chiusura del rientro: dare per persi i mancanti lo decide un responsabile
create function public.chiudi_rientro(p_lavoro_id uuid, p_persi boolean default false)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(p_persi, false) then
    perform public._solo_admin('dare per perso il materiale');
  end if;
  return public._chiudi_rientro_base(p_lavoro_id, p_persi);
end;
$$;

create function public.risolvi_mancante(
  p_lavoro_id uuid, p_esito text, p_pezzo_id uuid default null,
  p_articolo_id uuid default null, p_quantita integer default 1
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_esito is distinct from 'ritrovato' then
    perform public._solo_admin('dare per perso il materiale');
  end if;
  perform public._risolvi_mancante_base(p_lavoro_id, p_esito, p_pezzo_id, p_articolo_id, p_quantita);
end;
$$;

-- Solo responsabili
create function public.cambia_stato_lavoro(p_lavoro_id uuid, p_stato public.stato_lavoro)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._solo_admin('cambiare lo stato di un lavoro');
  perform public._cambia_stato_lavoro_base(p_lavoro_id, p_stato);
end;
$$;

create function public.cambia_stato_subnoleggio(p_id uuid, p_stato public.stato_subnoleggio)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._solo_admin('gestire i sub-noleggi');
  perform public._cambia_stato_subnoleggio_base(p_id, p_stato);
end;
$$;

create function public.rettifica_quantita(p_articolo_id uuid, p_nuova_quantita integer, p_nota text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._solo_admin('correggere le quantità');
  perform public._rettifica_quantita_base(p_articolo_id, p_nuova_quantita, p_nota);
end;
$$;

create function public.dismetti_pezzo(p_pezzo_id uuid, p_nota text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._solo_admin('dismettere un pezzo');
  perform public._dismetti_pezzo_base(p_pezzo_id, p_nota);
end;
$$;

create function public.ripristina_pezzo(p_pezzo_id uuid, p_nota text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._solo_admin('ripristinare un pezzo');
  perform public._ripristina_pezzo_base(p_pezzo_id, p_nota);
end;
$$;

-- Riparazioni: segnalare un guasto (apri_manutenzione) resta per tutti;
-- seguire e chiudere la riparazione è da responsabile
create function public.segna_in_riparazione(p_manutenzione_id uuid, p_in_riparazione boolean default true)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._solo_admin('gestire le riparazioni');
  perform public._segna_in_riparazione_base(p_manutenzione_id, p_in_riparazione);
end;
$$;

create function public.chiudi_manutenzione(
  p_manutenzione_id uuid, p_esito public.esito_manutenzione,
  p_costo_eur numeric default null, p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._solo_admin('chiudere una riparazione');
  perform public._chiudi_manutenzione_base(p_manutenzione_id, p_esito, p_costo_eur, p_note);
end;
$$;


-- =====================================================================
-- 7. PERMESSI SULLE FUNZIONI
-- =====================================================================
do $$
declare
  f text;
begin
  -- interne: nessuno le chiama dall'app
  foreach f in array array[
    'public._solo_admin(text)',
    'public._carica_pezzo_base(uuid, uuid, boolean)',
    'public._carica_quantita_base(uuid, uuid, integer, boolean)',
    'public._chiudi_rientro_base(uuid, boolean)',
    'public._risolvi_mancante_base(uuid, text, uuid, uuid, integer)',
    'public._cambia_stato_lavoro_base(uuid, public.stato_lavoro)',
    'public._cambia_stato_subnoleggio_base(uuid, public.stato_subnoleggio)',
    'public._rettifica_quantita_base(uuid, integer, text)',
    'public._dismetti_pezzo_base(uuid, text)',
    'public._ripristina_pezzo_base(uuid, text)',
    'public._segna_in_riparazione_base(uuid, boolean)',
    'public._chiudi_manutenzione_base(uuid, public.esito_manutenzione, numeric, text)',
    'public.trg_profili_controlli()',
    'public.trg_profili_un_responsabile()',
    'public.trg_articoli_prezzi_data()'
  ] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;

  -- per gli utenti dell'app
  foreach f in array array[
    'public.e_admin()',
    'public.miei_lavori()',
    'public.assegnato(uuid)',
    'public.squadra_lavoro(uuid)',
    'public.subnoleggiati_lavoro(uuid)',
    'public.carica_pezzo(uuid, uuid, boolean)',
    'public.carica_quantita(uuid, uuid, integer, boolean)',
    'public.chiudi_rientro(uuid, boolean)',
    'public.risolvi_mancante(uuid, text, uuid, uuid, integer)',
    'public.cambia_stato_lavoro(uuid, public.stato_lavoro)',
    'public.cambia_stato_subnoleggio(uuid, public.stato_subnoleggio)',
    'public.rettifica_quantita(uuid, integer, text)',
    'public.dismetti_pezzo(uuid, text)',
    'public.ripristina_pezzo(uuid, text)',
    'public.segna_in_riparazione(uuid, boolean)',
    'public.chiudi_manutenzione(uuid, public.esito_manutenzione, numeric, text)'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end;
$$;

commit;
