-- =====================================================================
--  MAGAZZINO SERVICE — Step 6: uscita, rientro e controllo con scansione
--  File: supabase/migrations/0006_uscita_rientro.sql
--
--  COME SI USA
--  Supabase → SQL Editor → "New query" → incolla TUTTO il file → "Run".
--  Va eseguito UNA SOLA VOLTA, dopo 0005_manutenzione.sql.
--
--  CONTENUTO
--  Carico e rientro non si scrivono mai direttamente: ogni passaggio è una
--  funzione che aggiorna lavoro_pezzi (pezzi) o i contatori qta_* delle
--  righe (articoli a quantità), cambia lo stato del materiale e scrive lo
--  storico (movimenti). Ogni funzione blocca la riga del lavoro: due
--  telefoni che scansionano insieme non si pestano i piedi.
--
--    CARICO      carica_pezzo, scarica_pezzo, carica_quantita, carica_tutto,
--                conferma_uscita (→ fuori), annulla_uscita (→ confermato)
--    RIENTRO     rientra_pezzo, annulla_rientro_pezzo, rientra_quantita,
--                rientra_tutto, segnala_danno_rientro
--    CHIUSURA    chiudi_rientro (→ rientrato, con il verbale)
--    MANCANTI    risolvi_mancante (ritrovato / perso)
--    RICERCA     dove_e_pezzo (in quale lavoro è un pezzo)
--
--  Inoltre:
--    - controlli_rientro: i verbali dei controlli (sola lettura per l'app)
--    - impegni_nel_periodo: i lavori fuori contano solo ciò che non è
--      ancora rientrato; i mancanti restano impegnati finché non si risolvono
--    - cambia_stato_lavoro: un lavoro con materiale caricato non si annulla
--    - Realtime: le modifiche a lavori, righe e pezzi arrivano agli altri
--      telefoni aperti sullo stesso lavoro
--
--  Errori con codice per l'app (oltre al messaggio):
--    MS001 = l'articolo non è nel materiale del lavoro
--    MS002 = sono già caricati tutti i pezzi richiesti
--    (in entrambi i casi l'app può riprovare con p_aggiungi = true)
-- =====================================================================

begin;

-- =====================================================================
-- 1. VERBALI DEL CONTROLLO RIENTRO
-- =====================================================================
create table public.controlli_rientro (
  id           uuid primary key default gen_random_uuid(),
  lavoro_id    uuid not null references public.lavori (id) on delete cascade,
  chiuso_at    timestamptz not null default now(),
  chiuso_da    uuid default auth.uid() references public.profili (id) on delete set null,
  -- completo = tutto rientrato; mancanti = da cercare; persi = dati per persi
  esito        text not null check (esito in ('completo', 'mancanti', 'persi')),
  rientrati    integer not null default 0,
  usciti       integer not null default 0,
  mancanti     jsonb not null default '[]',   -- [{articolo, codice, quantita}]
  danni        jsonb not null default '[]',   -- [{articolo, codice, quantita, problema, manutenzione_id}]
  controllori  text[] not null default '{}'   -- chi ha fatto le scansioni di rientro
);
create index controlli_rientro_lavoro_idx on public.controlli_rientro (lavoro_id, chiuso_at desc);
comment on table public.controlli_rientro is 'Verbale di ogni chiusura del rientro: chi, quando, esito, mancanti e danni. Scritto da chiudi_rientro.';

alter table public.controlli_rientro enable row level security;
create policy "utenti attivi - lettura" on public.controlli_rientro
  for select to authenticated
  using ((select public.utente_attivo()));
revoke all on public.controlli_rientro from anon;
revoke insert, update, delete, truncate, references, trigger on public.controlli_rientro from authenticated;

create index if not exists lavoro_pezzi_stato_idx on public.lavoro_pezzi (stato) where stato in ('caricato', 'mancante');


-- =====================================================================
-- 2. FUNZIONI DI SERVIZIO (interne, non chiamabili dall'app)
-- =====================================================================

-- Blocca il lavoro (le scansioni sullo stesso lavoro vanno in fila) e
-- controlla che sia in uno degli stati ammessi
create function public._blocca_lavoro(p_lavoro_id uuid, p_stati public.stato_lavoro[], p_azione text)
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

-- Quanti pezzi di una riga sono già rientrati in qualche modo (o persi)
create function public._rientrati_riga(r public.lavoro_righe)
returns integer
language sql
stable
set search_path = ''
as $$
  select r.qta_rientrata_ok + r.qta_danneggiata + r.qta_mancante + r.qta_ritrovata + r.qta_persa
$$;


-- =====================================================================
-- 3. CARICO (USCITA)
-- =====================================================================

-- Un pezzo scansionato al carico: lo assegna al lavoro e lo carica.
-- Restituisce 'caricato' oppure 'gia' (era già caricato: nessun doppio).
create function public.carica_pezzo(p_lavoro_id uuid, p_pezzo_id uuid, p_aggiungi boolean default false)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lavoro  public.lavori%rowtype;
  v_pezzo   public.pezzi%rowtype;
  v_riga    public.lavoro_righe%rowtype;
  v_lp      public.lavoro_pezzi%rowtype;
  v_altro   record;
  v_carichi integer;
begin
  v_lavoro := public._blocca_lavoro(p_lavoro_id, array['confermato', 'fuori']::public.stato_lavoro[], 'il carico');

  select * into v_pezzo from public.pezzi where id = p_pezzo_id for update;
  if not found then
    raise exception 'Pezzo non trovato';
  end if;

  select * into v_lp from public.lavoro_pezzi where lavoro_id = p_lavoro_id and pezzo_id = p_pezzo_id;
  if found and v_lp.stato = 'caricato' then
    return 'gia';
  elsif found and v_lp.stato <> 'da_caricare' then
    raise exception 'Il pezzo % è già rientrato da questo lavoro', v_pezzo.codice;
  end if;

  if v_pezzo.stato = 'fuori' then
    select l.numero, l.nome into v_altro
    from public.lavoro_pezzi lp join public.lavori l on l.id = lp.lavoro_id
    where lp.pezzo_id = p_pezzo_id and lp.stato in ('caricato', 'mancante')
    limit 1;
    raise exception 'Il pezzo % è fuori con #% %', v_pezzo.codice, v_altro.numero, v_altro.nome;
  elsif v_pezzo.stato <> 'disponibile' then
    raise exception 'Il pezzo % è %', v_pezzo.codice,
      case v_pezzo.stato when 'manutenzione' then 'in manutenzione' else v_pezzo.stato::text end;
  end if;

  select * into v_riga from public.lavoro_righe
  where lavoro_id = p_lavoro_id and articolo_id = v_pezzo.articolo_id
  for update;
  if not found then
    if not p_aggiungi then
      raise exception 'Questo articolo non è nel materiale del lavoro' using errcode = 'MS001';
    end if;
    insert into public.lavoro_righe (lavoro_id, articolo_id, quantita, note)
    values (p_lavoro_id, v_pezzo.articolo_id, 1, 'Aggiunto al carico')
    returning * into v_riga;
  else
    select count(*) into v_carichi from public.lavoro_pezzi
    where riga_id = v_riga.id and stato <> 'da_caricare';
    if v_carichi >= v_riga.quantita then
      if not p_aggiungi then
        raise exception 'Ne sono già caricati % su %', v_carichi, v_riga.quantita using errcode = 'MS002';
      end if;
      update public.lavoro_righe set quantita = v_carichi + 1 where id = v_riga.id;
    end if;
  end if;

  if v_lp.id is not null then
    update public.lavoro_pezzi
       set stato = 'caricato', caricato_at = now(), caricato_da = auth.uid()
     where id = v_lp.id;
  else
    insert into public.lavoro_pezzi (lavoro_id, riga_id, articolo_id, pezzo_id, stato, caricato_at, caricato_da)
    values (p_lavoro_id, v_riga.id, v_pezzo.articolo_id, p_pezzo_id, 'caricato', now(), auth.uid());
  end if;

  update public.pezzi set stato = 'fuori' where id = p_pezzo_id;
  insert into public.movimenti (tipo, articolo_id, pezzo_id, lavoro_id)
  values ('uscita', v_pezzo.articolo_id, p_pezzo_id, p_lavoro_id);
  return 'caricato';
end;
$$;

-- Annulla il carico di un pezzo (scansione sbagliata): torna in magazzino
create function public.scarica_pezzo(p_lavoro_id uuid, p_pezzo_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lp public.lavoro_pezzi%rowtype;
begin
  perform public._blocca_lavoro(p_lavoro_id, array['confermato', 'fuori']::public.stato_lavoro[], 'togliere dal carico');

  select * into v_lp from public.lavoro_pezzi
  where lavoro_id = p_lavoro_id and pezzo_id = p_pezzo_id
  for update;
  if not found or v_lp.stato <> 'caricato' then
    raise exception 'Il pezzo non risulta caricato su questo lavoro';
  end if;

  delete from public.lavoro_pezzi where id = v_lp.id;
  update public.pezzi set stato = 'disponibile' where id = p_pezzo_id and stato = 'fuori';
  insert into public.movimenti (tipo, articolo_id, pezzo_id, lavoro_id, note)
  values ('annullo_uscita', v_lp.articolo_id, p_pezzo_id, p_lavoro_id, 'Tolto dal carico');
end;
$$;

-- Articoli a quantità: +N (o −N) al carico. Restituisce la nuova quantità caricata.
create function public.carica_quantita(
  p_lavoro_id uuid, p_articolo_id uuid, p_delta integer, p_aggiungi boolean default false
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tipo  public.tipo_articolo;
  v_riga  public.lavoro_righe%rowtype;
  v_nuova integer;
begin
  perform public._blocca_lavoro(p_lavoro_id, array['confermato', 'fuori']::public.stato_lavoro[], 'il carico');
  if p_delta is null or p_delta = 0 then
    raise exception 'Quantità non valida';
  end if;

  select tipo into v_tipo from public.articoli where id = p_articolo_id;
  if not found then
    raise exception 'Articolo non trovato';
  end if;
  if v_tipo <> 'quantita' then
    raise exception 'Questo articolo si carica pezzo per pezzo: scansiona il QR del singolo pezzo';
  end if;

  select * into v_riga from public.lavoro_righe
  where lavoro_id = p_lavoro_id and articolo_id = p_articolo_id
  for update;
  if not found then
    if p_delta < 0 then
      raise exception 'Questo articolo non è nel materiale del lavoro';
    end if;
    if not p_aggiungi then
      raise exception 'Questo articolo non è nel materiale del lavoro' using errcode = 'MS001';
    end if;
    insert into public.lavoro_righe (lavoro_id, articolo_id, quantita, note)
    values (p_lavoro_id, p_articolo_id, p_delta, 'Aggiunto al carico')
    returning * into v_riga;
  end if;

  v_nuova := v_riga.qta_caricata + p_delta;
  if v_nuova < 0 then
    v_nuova := 0;
  end if;
  if v_nuova < public._rientrati_riga(v_riga) then
    raise exception 'Ne sono già rientrati %: il carico non può scendere sotto', public._rientrati_riga(v_riga);
  end if;
  if v_nuova > v_riga.quantita then
    if not p_aggiungi then
      raise exception 'Ne sono già caricati % su %', v_riga.qta_caricata, v_riga.quantita using errcode = 'MS002';
    end if;
    update public.lavoro_righe set quantita = v_nuova where id = v_riga.id;
  end if;
  if v_nuova = v_riga.qta_caricata then
    return v_nuova;
  end if;

  update public.lavoro_righe set qta_caricata = v_nuova where id = v_riga.id;
  insert into public.movimenti (tipo, articolo_id, quantita, lavoro_id, note)
  values (
    case when v_nuova > v_riga.qta_caricata then 'uscita' else 'annullo_uscita' end::public.tipo_movimento,
    p_articolo_id, abs(v_nuova - v_riga.qta_caricata), p_lavoro_id,
    case when v_nuova < v_riga.qta_caricata then 'Tolti dal carico' end
  );
  return v_nuova;
end;
$$;

-- Carica tutto senza scansionare: per ogni pezzo richiesto sceglie i primi
-- pezzi disponibili in magazzino; gli articoli a quantità vanno al totale.
-- Restituisce quanti pezzi NON si sono trovati disponibili.
create function public.carica_tutto(p_lavoro_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  r          record;
  v_pezzo    record;
  v_mancano  integer := 0;
  v_servono  integer;
  v_presi    integer;
begin
  perform public._blocca_lavoro(p_lavoro_id, array['confermato', 'fuori']::public.stato_lavoro[], 'il carico');

  for r in
    select lr.*, a.tipo from public.lavoro_righe lr
    join public.articoli a on a.id = lr.articolo_id
    where lr.lavoro_id = p_lavoro_id
    for update of lr
  loop
    if r.tipo = 'quantita' then
      if r.qta_caricata < r.quantita then
        update public.lavoro_righe set qta_caricata = r.quantita where id = r.id;
        insert into public.movimenti (tipo, articolo_id, quantita, lavoro_id)
        values ('uscita', r.articolo_id, r.quantita - r.qta_caricata, p_lavoro_id);
      end if;
    else
      select r.quantita - count(*) into v_servono from public.lavoro_pezzi
      where riga_id = r.id and stato <> 'da_caricare';
      v_presi := 0;
      for v_pezzo in
        select p.id from public.pezzi p
        where p.articolo_id = r.articolo_id and p.stato = 'disponibile'
          and not exists (select 1 from public.lavoro_pezzi lp
                          where lp.lavoro_id = p_lavoro_id and lp.pezzo_id = p.id and lp.stato <> 'da_caricare')
        order by p.codice
        limit greatest(v_servono, 0)
        for update of p skip locked
      loop
        insert into public.lavoro_pezzi (lavoro_id, riga_id, articolo_id, pezzo_id, stato, caricato_at, caricato_da)
        values (p_lavoro_id, r.id, r.articolo_id, v_pezzo.id, 'caricato', now(), auth.uid())
        on conflict (lavoro_id, pezzo_id) do update
          set stato = 'caricato', caricato_at = now(), caricato_da = auth.uid();
        update public.pezzi set stato = 'fuori' where id = v_pezzo.id;
        insert into public.movimenti (tipo, articolo_id, pezzo_id, lavoro_id)
        values ('uscita', r.articolo_id, v_pezzo.id, p_lavoro_id);
        v_presi := v_presi + 1;
      end loop;
      v_mancano := v_mancano + greatest(v_servono - v_presi, 0);
    end if;
  end loop;
  return v_mancano;
end;
$$;

-- Conferma dell'uscita: il lavoro passa a "fuori"
create function public.conferma_uscita(p_lavoro_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lavoro public.lavori%rowtype;
begin
  v_lavoro := public._blocca_lavoro(p_lavoro_id, array['confermato', 'fuori']::public.stato_lavoro[], 'l''uscita');
  if v_lavoro.stato = 'fuori' then
    return;
  end if;
  if not exists (select 1 from public.lavoro_pezzi where lavoro_id = p_lavoro_id and stato = 'caricato')
     and not exists (select 1 from public.lavoro_righe where lavoro_id = p_lavoro_id and qta_caricata > 0) then
    raise exception 'Non c''è niente di caricato';
  end if;
  update public.lavori set stato = 'fuori' where id = p_lavoro_id;
end;
$$;

-- Annulla l'intera uscita (es. evento saltato): tutto torna in magazzino e
-- il lavoro torna "confermato". Solo se non è ancora rientrato niente.
create function public.annulla_uscita(p_lavoro_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_r record;
begin
  perform public._blocca_lavoro(p_lavoro_id, array['confermato', 'fuori']::public.stato_lavoro[], 'annullare l''uscita');

  if exists (select 1 from public.lavoro_pezzi
             where lavoro_id = p_lavoro_id and stato not in ('da_caricare', 'caricato'))
     or exists (select 1 from public.lavoro_righe lr
                where lr.lavoro_id = p_lavoro_id and public._rientrati_riga(lr) > 0) then
    raise exception 'Parte del materiale è già rientrata: completa il rientro invece di annullare l''uscita';
  end if;

  for v_r in select * from public.lavoro_pezzi where lavoro_id = p_lavoro_id and stato = 'caricato' loop
    update public.pezzi set stato = 'disponibile' where id = v_r.pezzo_id and stato = 'fuori';
    insert into public.movimenti (tipo, articolo_id, pezzo_id, lavoro_id, note)
    values ('annullo_uscita', v_r.articolo_id, v_r.pezzo_id, p_lavoro_id, 'Uscita annullata');
  end loop;
  delete from public.lavoro_pezzi where lavoro_id = p_lavoro_id;

  for v_r in select * from public.lavoro_righe where lavoro_id = p_lavoro_id and qta_caricata > 0 for update loop
    insert into public.movimenti (tipo, articolo_id, quantita, lavoro_id, note)
    values ('annullo_uscita', v_r.articolo_id, v_r.qta_caricata, p_lavoro_id, 'Uscita annullata');
  end loop;
  update public.lavoro_righe set qta_caricata = 0 where lavoro_id = p_lavoro_id and qta_caricata > 0;

  update public.lavori set stato = 'confermato' where id = p_lavoro_id and stato = 'fuori';
end;
$$;


-- =====================================================================
-- 4. RIENTRO
-- =====================================================================

-- Un pezzo scansionato al rientro. Restituisce:
--   'rientrato' | 'ritrovato' (era mancante o perso) | 'gia' (già spuntato)
create function public.rientra_pezzo(p_lavoro_id uuid, p_pezzo_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lp     public.lavoro_pezzi%rowtype;
  v_altro  record;
  v_codice text;
begin
  perform public._blocca_lavoro(p_lavoro_id, array['fuori', 'rientrato', 'chiuso']::public.stato_lavoro[], 'il rientro');

  select * into v_lp from public.lavoro_pezzi
  where lavoro_id = p_lavoro_id and pezzo_id = p_pezzo_id
  for update;
  if not found or v_lp.stato = 'da_caricare' then
    select codice into v_codice from public.pezzi where id = p_pezzo_id;
    select l.numero, l.nome into v_altro
    from public.lavoro_pezzi lp join public.lavori l on l.id = lp.lavoro_id
    where lp.pezzo_id = p_pezzo_id and lp.stato in ('caricato', 'mancante')
    limit 1;
    if v_altro.numero is not null then
      raise exception 'Il pezzo % appartiene a #% %', v_codice, v_altro.numero, v_altro.nome;
    end if;
    raise exception 'Il pezzo % non era uscito con questo lavoro', v_codice;
  end if;

  if v_lp.stato in ('rientrato_ok', 'rientrato_danneggiato', 'ritrovato') then
    return 'gia';
  end if;

  if v_lp.stato = 'caricato' then
    update public.lavoro_pezzi set stato = 'rientrato_ok', rientrato_at = now(), rientrato_da = auth.uid() where id = v_lp.id;
    update public.pezzi set stato = 'disponibile' where id = p_pezzo_id and stato = 'fuori';
    insert into public.movimenti (tipo, articolo_id, pezzo_id, lavoro_id)
    values ('rientro_ok', v_lp.articolo_id, p_pezzo_id, p_lavoro_id);
    return 'rientrato';
  end if;

  -- mancante o perso: è tornato
  update public.lavoro_pezzi set stato = 'ritrovato', rientrato_at = now(), rientrato_da = auth.uid() where id = v_lp.id;
  update public.pezzi set stato = 'disponibile' where id = p_pezzo_id and stato in ('fuori', 'perso');
  insert into public.movimenti (tipo, articolo_id, pezzo_id, lavoro_id, note)
  values ('ritrovato', v_lp.articolo_id, p_pezzo_id, p_lavoro_id,
          case when v_lp.stato = 'perso' then 'Era stato dato per perso' end);
  return 'ritrovato';
end;
$$;

-- Toglie la spunta (rientro segnato per sbaglio): il pezzo risulta di nuovo fuori
create function public.annulla_rientro_pezzo(p_lavoro_id uuid, p_pezzo_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lp    public.lavoro_pezzi%rowtype;
  v_stato public.stato_pezzo;
begin
  perform public._blocca_lavoro(p_lavoro_id, array['fuori']::public.stato_lavoro[], 'togliere la spunta');

  select * into v_lp from public.lavoro_pezzi
  where lavoro_id = p_lavoro_id and pezzo_id = p_pezzo_id
  for update;
  if not found or v_lp.stato <> 'rientrato_ok' then
    raise exception 'Il pezzo non risulta rientrato (i danneggiati si gestiscono dalla riparazione)';
  end if;
  select stato into v_stato from public.pezzi where id = p_pezzo_id for update;
  if v_stato <> 'disponibile' then
    raise exception 'Il pezzo nel frattempo è "%"', v_stato;
  end if;

  update public.lavoro_pezzi set stato = 'caricato', rientrato_at = null, rientrato_da = null where id = v_lp.id;
  update public.pezzi set stato = 'fuori' where id = p_pezzo_id;
  insert into public.movimenti (tipo, articolo_id, pezzo_id, lavoro_id, note)
  values ('rettifica', v_lp.articolo_id, p_pezzo_id, p_lavoro_id, 'Rientro annullato: il pezzo risulta di nuovo fuori');
end;
$$;

-- Articoli a quantità: +N (o −N) rientrati.
--   lavoro fuori               → contatore dei rientrati
--   lavoro rientrato o chiuso  → i mancanti ritrovati (solo +N)
-- Restituisce il nuovo totale rientrato (ok + danneggiati + ritrovati).
create function public.rientra_quantita(p_lavoro_id uuid, p_articolo_id uuid, p_delta integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lavoro public.lavori%rowtype;
  v_riga   public.lavoro_righe%rowtype;
  v_fuori  integer;
begin
  v_lavoro := public._blocca_lavoro(p_lavoro_id, array['fuori', 'rientrato', 'chiuso']::public.stato_lavoro[], 'il rientro');
  if p_delta is null or p_delta = 0 then
    raise exception 'Quantità non valida';
  end if;

  select * into v_riga from public.lavoro_righe
  where lavoro_id = p_lavoro_id and articolo_id = p_articolo_id
  for update;
  if not found then
    raise exception 'Questo articolo non era uscito con questo lavoro';
  end if;

  if v_lavoro.stato = 'fuori' then
    if p_delta > 0 then
      v_fuori := v_riga.qta_caricata - public._rientrati_riga(v_riga);
      if v_fuori <= 0 then
        raise exception 'Sono già rientrati tutti (% su %)', public._rientrati_riga(v_riga), v_riga.qta_caricata;
      end if;
      p_delta := least(p_delta, v_fuori);
    else
      p_delta := greatest(p_delta, -v_riga.qta_rientrata_ok);
      if p_delta = 0 then
        return v_riga.qta_rientrata_ok + v_riga.qta_danneggiata + v_riga.qta_ritrovata;
      end if;
    end if;
    update public.lavoro_righe set qta_rientrata_ok = qta_rientrata_ok + p_delta where id = v_riga.id;
    insert into public.movimenti (tipo, articolo_id, quantita, lavoro_id, note)
    values (
      case when p_delta > 0 then 'rientro_ok' else 'rettifica' end::public.tipo_movimento,
      p_articolo_id, abs(p_delta), p_lavoro_id,
      case when p_delta < 0 then 'Rientro annullato: risultano di nuovo fuori' end
    );
  else
    if p_delta < 0 then
      raise exception 'Il rientro è chiuso: non si può togliere';
    end if;
    if v_riga.qta_mancante = 0 then
      raise exception 'Non ci sono mancanti di questo articolo';
    end if;
    p_delta := least(p_delta, v_riga.qta_mancante);
    update public.lavoro_righe
       set qta_mancante = qta_mancante - p_delta, qta_ritrovata = qta_ritrovata + p_delta
     where id = v_riga.id;
    insert into public.movimenti (tipo, articolo_id, quantita, lavoro_id)
    values ('ritrovato', p_articolo_id, p_delta, p_lavoro_id);
  end if;

  select * into v_riga from public.lavoro_righe where id = v_riga.id;
  return v_riga.qta_rientrata_ok + v_riga.qta_danneggiata + v_riga.qta_ritrovata;
end;
$$;

-- Segna rientrato tutto ciò che è ancora fuori (senza scansionare).
-- Restituisce quanti pezzi sono stati spuntati.
create function public.rientra_tutto(p_lavoro_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  r      record;
  v_riga public.lavoro_righe%rowtype;
  v_n    integer := 0;
  v_resto integer;
begin
  perform public._blocca_lavoro(p_lavoro_id, array['fuori']::public.stato_lavoro[], 'il rientro');

  for r in select * from public.lavoro_pezzi where lavoro_id = p_lavoro_id and stato = 'caricato' for update loop
    update public.lavoro_pezzi set stato = 'rientrato_ok', rientrato_at = now(), rientrato_da = auth.uid() where id = r.id;
    update public.pezzi set stato = 'disponibile' where id = r.pezzo_id and stato = 'fuori';
    insert into public.movimenti (tipo, articolo_id, pezzo_id, lavoro_id, note)
    values ('rientro_ok', r.articolo_id, r.pezzo_id, p_lavoro_id, 'Segnato rientrato senza scansione');
    v_n := v_n + 1;
  end loop;

  for v_riga in select * from public.lavoro_righe where lavoro_id = p_lavoro_id for update loop
    v_resto := v_riga.qta_caricata - public._rientrati_riga(v_riga);
    if v_resto > 0 then
      update public.lavoro_righe set qta_rientrata_ok = qta_rientrata_ok + v_resto where id = v_riga.id;
      insert into public.movimenti (tipo, articolo_id, quantita, lavoro_id, note)
      values ('rientro_ok', v_riga.articolo_id, v_resto, p_lavoro_id, 'Segnati rientrati senza scansione');
      v_n := v_n + v_resto;
    end if;
  end loop;
  return v_n;
end;
$$;

-- Rientrato danneggiato: la riga lo registra e si apre una riparazione
-- (step 5) collegata al lavoro. Per un pezzo: p_pezzo_id; per un articolo
-- a quantità: p_articolo_id e p_quantita (presi prima tra quelli già
-- contati come rientrati, poi tra quelli ancora fuori).
-- Restituisce l'id della riparazione.
create function public.segnala_danno_rientro(
  p_lavoro_id   uuid,
  p_problema    text,
  p_pezzo_id    uuid default null,
  p_articolo_id uuid default null,
  p_quantita    integer default 1
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lp       public.lavoro_pezzi%rowtype;
  v_riga     public.lavoro_righe%rowtype;
  v_pezzo    public.pezzi%rowtype;
  v_problema text := nullif(btrim(p_problema), '');
  v_dagli_ok integer;
  v_id       uuid;
begin
  perform public._blocca_lavoro(p_lavoro_id, array['fuori', 'rientrato', 'chiuso']::public.stato_lavoro[], 'segnalare un danno');
  if v_problema is null then
    raise exception 'Scrivi qual è il danno';
  end if;

  if p_pezzo_id is not null then
    select * into v_lp from public.lavoro_pezzi
    where lavoro_id = p_lavoro_id and pezzo_id = p_pezzo_id
    for update;
    if not found or v_lp.stato not in ('caricato', 'rientrato_ok', 'mancante', 'ritrovato') then
      raise exception 'Il pezzo non è tra quelli usciti (o è già segnato danneggiato)';
    end if;
    select * into v_pezzo from public.pezzi where id = p_pezzo_id for update;
    if v_pezzo.stato not in ('fuori', 'disponibile') then
      raise exception 'Il pezzo % è "%"', v_pezzo.codice, v_pezzo.stato;
    end if;

    insert into public.manutenzioni (articolo_id, pezzo_id, quantita, lavoro_id, problema)
    values (v_lp.articolo_id, p_pezzo_id, 1, p_lavoro_id, v_problema)
    returning id into v_id;
    update public.lavoro_pezzi
       set stato = 'rientrato_danneggiato', rientrato_at = coalesce(rientrato_at, now()), rientrato_da = coalesce(rientrato_da, auth.uid())
     where id = v_lp.id;
    update public.pezzi set stato = 'manutenzione' where id = p_pezzo_id;
    insert into public.movimenti (tipo, articolo_id, pezzo_id, lavoro_id, manutenzione_id, note)
    values ('rientro_danneggiato', v_lp.articolo_id, p_pezzo_id, p_lavoro_id, v_id, v_problema);
    return v_id;
  end if;

  if p_articolo_id is null or p_quantita is null or p_quantita < 1 then
    raise exception 'Indica quale articolo e quanti pezzi sono danneggiati';
  end if;
  select * into v_riga from public.lavoro_righe
  where lavoro_id = p_lavoro_id and articolo_id = p_articolo_id
  for update;
  if not found then
    raise exception 'Questo articolo non era uscito con questo lavoro';
  end if;
  if exists (select 1 from public.articoli where id = p_articolo_id and tipo = 'serializzato') then
    raise exception 'Per questo articolo indica il pezzo danneggiato';
  end if;

  v_dagli_ok := least(p_quantita, v_riga.qta_rientrata_ok);
  if p_quantita - v_dagli_ok > v_riga.qta_caricata - public._rientrati_riga(v_riga) then
    raise exception 'Ne sono usciti % e ne risultano già rientrati o segnati %: non possono esserne danneggiati %',
      v_riga.qta_caricata, public._rientrati_riga(v_riga) - v_riga.qta_rientrata_ok, p_quantita;
  end if;

  update public.lavoro_righe
     set qta_rientrata_ok = qta_rientrata_ok - v_dagli_ok,
         qta_danneggiata  = qta_danneggiata + p_quantita
   where id = v_riga.id;
  insert into public.manutenzioni (articolo_id, quantita, lavoro_id, problema)
  values (p_articolo_id, p_quantita, p_lavoro_id, v_problema)
  returning id into v_id;
  insert into public.movimenti (tipo, articolo_id, quantita, lavoro_id, manutenzione_id, note)
  values ('rientro_danneggiato', p_articolo_id, p_quantita, p_lavoro_id, v_id, v_problema);
  return v_id;
end;
$$;


-- =====================================================================
-- 5. CHIUSURA DEL RIENTRO E VERBALE
-- =====================================================================
-- Ciò che non è rientrato diventa "mancante" (da cercare: resta in rosso
-- finché non è ritrovato o perso) oppure, con p_persi, "perso" subito.
-- Il lavoro passa a "rientrato". Restituisce l'id del verbale.
create function public.chiudi_rientro(p_lavoro_id uuid, p_persi boolean default false)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  r          record;
  v_resto    integer;
  v_mancanti jsonb := '[]';
  v_danni    jsonb;
  v_usciti   integer;
  v_rientrati integer;
  v_nomi     text[];
  v_id       uuid;
begin
  perform public._blocca_lavoro(p_lavoro_id, array['fuori']::public.stato_lavoro[], 'chiudere il rientro');

  -- pezzi non rientrati
  for r in
    select lp.*, p.codice, a.nome as articolo
    from public.lavoro_pezzi lp
    join public.pezzi p on p.id = lp.pezzo_id
    join public.articoli a on a.id = lp.articolo_id
    where lp.lavoro_id = p_lavoro_id and lp.stato = 'caricato'
    order by a.nome, p.codice
  loop
    update public.lavoro_pezzi set stato = case when p_persi then 'perso' else 'mancante' end::public.stato_pezzo_lavoro
     where id = r.id;
    if p_persi then
      update public.pezzi set stato = 'perso' where id = r.pezzo_id;
    end if;
    insert into public.movimenti (tipo, articolo_id, pezzo_id, lavoro_id)
    values (case when p_persi then 'perso' else 'mancante' end::public.tipo_movimento, r.articolo_id, r.pezzo_id, p_lavoro_id);
    v_mancanti := v_mancanti || jsonb_build_object('articolo', r.articolo, 'codice', r.codice, 'quantita', 1);
  end loop;

  -- articoli a quantità non rientrati
  for r in
    select lr.*, a.nome as articolo
    from public.lavoro_righe lr join public.articoli a on a.id = lr.articolo_id
    where lr.lavoro_id = p_lavoro_id
    order by a.nome
  loop
    v_resto := r.qta_caricata - (r.qta_rientrata_ok + r.qta_danneggiata + r.qta_mancante + r.qta_ritrovata + r.qta_persa);
    continue when v_resto <= 0;
    if p_persi then
      update public.lavoro_righe set qta_persa = qta_persa + v_resto where id = r.id;
      update public.articoli set quantita_totale = greatest(quantita_totale - v_resto, 0) where id = r.articolo_id;
    else
      update public.lavoro_righe set qta_mancante = qta_mancante + v_resto where id = r.id;
    end if;
    insert into public.movimenti (tipo, articolo_id, quantita, lavoro_id)
    values (case when p_persi then 'perso' else 'mancante' end::public.tipo_movimento, r.articolo_id, v_resto, p_lavoro_id);
    v_mancanti := v_mancanti || jsonb_build_object('articolo', r.articolo, 'codice', null, 'quantita', v_resto);
  end loop;

  -- danni segnalati in questo rientro
  select coalesce(jsonb_agg(jsonb_build_object(
           'articolo', a.nome, 'codice', p.codice, 'quantita', m.quantita,
           'problema', m.problema, 'manutenzione_id', m.id) order by a.nome, p.codice), '[]')
    into v_danni
  from public.manutenzioni m
  join public.articoli a on a.id = m.articolo_id
  left join public.pezzi p on p.id = m.pezzo_id
  where m.lavoro_id = p_lavoro_id
    and exists (select 1 from public.movimenti mv where mv.manutenzione_id = m.id and mv.tipo = 'rientro_danneggiato');

  select coalesce(sum(lr.qta_caricata), 0)
       + (select count(*) from public.lavoro_pezzi where lavoro_id = p_lavoro_id and stato <> 'da_caricare'),
         coalesce(sum(lr.qta_rientrata_ok + lr.qta_danneggiata + lr.qta_ritrovata), 0)
       + (select count(*) from public.lavoro_pezzi where lavoro_id = p_lavoro_id
            and stato in ('rientrato_ok', 'rientrato_danneggiato', 'ritrovato'))
    into v_usciti, v_rientrati
  from public.lavoro_righe lr where lr.lavoro_id = p_lavoro_id;

  select coalesce(array_agg(distinct pr.nome order by pr.nome) filter (where pr.nome <> ''), '{}') into v_nomi
  from public.movimenti mv join public.profili pr on pr.id = mv.utente_id
  where mv.lavoro_id = p_lavoro_id and mv.tipo in ('rientro_ok', 'rientro_danneggiato', 'ritrovato');

  update public.lavori set stato = 'rientrato' where id = p_lavoro_id;

  insert into public.controlli_rientro (lavoro_id, esito, rientrati, usciti, mancanti, danni, controllori)
  values (
    p_lavoro_id,
    case when jsonb_array_length(v_mancanti) = 0 then 'completo' when p_persi then 'persi' else 'mancanti' end,
    v_rientrati, v_usciti, v_mancanti, v_danni, v_nomi
  )
  returning id into v_id;
  return v_id;
end;
$$;

-- Mancanti dopo la chiusura: ritrovato (è tornato) o perso (con conferma
-- nell'app: il pezzo passa a "perso", la quantità cala).
create function public.risolvi_mancante(
  p_lavoro_id   uuid,
  p_esito       text,
  p_pezzo_id    uuid default null,
  p_articolo_id uuid default null,
  p_quantita    integer default 1
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lp   public.lavoro_pezzi%rowtype;
  v_riga public.lavoro_righe%rowtype;
begin
  perform public._blocca_lavoro(p_lavoro_id, array['fuori', 'rientrato', 'chiuso']::public.stato_lavoro[], 'risolvere un mancante');
  if p_esito not in ('ritrovato', 'perso') then
    raise exception 'Esito non valido';
  end if;

  if p_pezzo_id is not null then
    if p_esito = 'ritrovato' then
      perform public.rientra_pezzo(p_lavoro_id, p_pezzo_id);
      return;
    end if;
    select * into v_lp from public.lavoro_pezzi
    where lavoro_id = p_lavoro_id and pezzo_id = p_pezzo_id
    for update;
    if not found or v_lp.stato <> 'mancante' then
      raise exception 'Il pezzo non risulta mancante';
    end if;
    update public.lavoro_pezzi set stato = 'perso' where id = v_lp.id;
    update public.pezzi set stato = 'perso' where id = p_pezzo_id and stato = 'fuori';
    insert into public.movimenti (tipo, articolo_id, pezzo_id, lavoro_id)
    values ('perso', v_lp.articolo_id, p_pezzo_id, p_lavoro_id);
    return;
  end if;

  select * into v_riga from public.lavoro_righe
  where lavoro_id = p_lavoro_id and articolo_id = p_articolo_id
  for update;
  if not found or v_riga.qta_mancante = 0 then
    raise exception 'Non ci sono mancanti di questo articolo';
  end if;
  if p_quantita is null or p_quantita < 1 or p_quantita > v_riga.qta_mancante then
    raise exception 'Ne mancano %', v_riga.qta_mancante;
  end if;

  if p_esito = 'ritrovato' then
    update public.lavoro_righe
       set qta_mancante = qta_mancante - p_quantita, qta_ritrovata = qta_ritrovata + p_quantita
     where id = v_riga.id;
  else
    update public.lavoro_righe
       set qta_mancante = qta_mancante - p_quantita, qta_persa = qta_persa + p_quantita
     where id = v_riga.id;
    update public.articoli set quantita_totale = greatest(quantita_totale - p_quantita, 0) where id = p_articolo_id;
  end if;
  insert into public.movimenti (tipo, articolo_id, quantita, lavoro_id)
  values (p_esito::public.tipo_movimento, p_articolo_id, p_quantita, p_lavoro_id);
end;
$$;

-- Dove si trova un pezzo: il lavoro in cui è caricato o mancante (per lo
-- scanner generale). Nessuna riga = è in magazzino o non è uscito.
create function public.dove_e_pezzo(p_pezzo_id uuid)
returns table (lavoro_id uuid, numero integer, nome text, stato_lavoro public.stato_lavoro, stato public.stato_pezzo_lavoro)
language sql
stable
set search_path = ''
as $$
  select l.id, l.numero, l.nome, l.stato, lp.stato
  from public.lavoro_pezzi lp join public.lavori l on l.id = lp.lavoro_id
  where lp.pezzo_id = p_pezzo_id and lp.stato in ('caricato', 'mancante')
  order by l.data_uscita desc
  limit 1;
$$;


-- =====================================================================
-- 6. DISPONIBILITÀ: i rientri parziali e i mancanti
-- =====================================================================
-- Come nello 0004, con due differenze:
--   - lavoro fuori: conta solo ciò che non è ancora rientrato (i
--     danneggiati sono già esclusi dai posseduti perché in manutenzione,
--     i persi perché non ci sono più);
--   - lavoro rientrato o chiuso con mancanti da risolvere: i mancanti
--     restano impegnati senza scadenza, finché non sono ritrovati o persi.
create or replace function public.impegni_nel_periodo(
  p_da timestamptz,
  p_a timestamptz,
  p_escludi_lavoro uuid default null
)
returns table (
  articolo_id           uuid,
  quantita              integer,
  lavoro_id             uuid,
  numero                integer,
  nome                  text,
  stato                 public.stato_lavoro,
  data_uscita           timestamptz,
  data_rientro_prevista timestamptz,
  fine_effettiva        timestamptz
)
language sql
stable
set search_path = ''
as $$
  select r.articolo_id, q.n, l.id, l.numero, l.nome, l.stato,
         l.data_uscita, l.data_rientro_prevista, f.fine
  from public.lavoro_righe r
  join public.lavori l on l.id = r.lavoro_id
  cross join lateral (
    select count(*) filter (where lp.stato in ('rientrato_ok', 'rientrato_danneggiato', 'ritrovato', 'perso'))::integer as tornati,
           count(*) filter (where lp.stato = 'mancante')::integer as mancanti
    from public.lavoro_pezzi lp where lp.riga_id = r.id
  ) p
  cross join lateral (
    select case
             when l.stato = 'fuori' then
               greatest(r.quantita - p.tornati
                        - (r.qta_rientrata_ok + r.qta_danneggiata + r.qta_ritrovata + r.qta_persa), 0)
             when l.stato in ('rientrato', 'chiuso') then p.mancanti + r.qta_mancante
             else r.quantita
           end as n
  ) q
  cross join lateral (
    select case
             when l.stato in ('rientrato', 'chiuso') then 'infinity'::timestamptz
             when l.stato = 'fuori' and l.data_rientro_prevista < now() then 'infinity'::timestamptz
             else l.data_rientro_prevista
           end as fine
  ) f
  where l.stato in ('opzione', 'confermato', 'fuori', 'rientrato', 'chiuso')
    and q.n > 0
    and (p_escludi_lavoro is null or l.id <> p_escludi_lavoro)
    and l.data_uscita < p_a
    and f.fine > p_da
  order by l.data_uscita, l.numero;
$$;


-- =====================================================================
-- 7. CAMBIO DI STATO: niente annullo con materiale caricato
-- =====================================================================
create or replace function public.cambia_stato_lavoro(p_lavoro_id uuid, p_stato public.stato_lavoro)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attuale  public.stato_lavoro;
  v_caricato boolean;
begin
  if not public.utente_attivo() then
    raise exception 'Utente non autorizzato' using errcode = '42501';
  end if;

  select l.stato into v_attuale from public.lavori l where l.id = p_lavoro_id for update;
  if not found then
    raise exception 'Lavoro non trovato';
  end if;
  if v_attuale = p_stato then
    return;
  end if;

  if not (
       (v_attuale = 'opzione'    and p_stato in ('confermato', 'annullato'))
    or (v_attuale = 'confermato' and p_stato in ('opzione', 'annullato', 'chiuso'))
    or (v_attuale = 'annullato'  and p_stato = 'opzione')
    or (v_attuale = 'rientrato'  and p_stato = 'chiuso')
    or (v_attuale = 'chiuso'     and p_stato = 'confermato')
  ) then
    raise exception 'Non si può passare da "%" a "%"', v_attuale, p_stato;
  end if;

  -- da confermato (verso qualsiasi stato) e da chiuso (riapertura)
  if v_attuale in ('confermato', 'chiuso') then
    select exists (
      select 1 from public.lavoro_righe r where r.lavoro_id = p_lavoro_id and r.qta_caricata > 0
      union all
      select 1 from public.lavoro_pezzi lp where lp.lavoro_id = p_lavoro_id and lp.stato <> 'da_caricare'
    ) into v_caricato;
    if v_caricato then
      raise exception 'C''è materiale caricato o già uscito: usa uscita e rientro (o annulla prima il carico)';
    end if;
  end if;

  update public.lavori set stato = p_stato where id = p_lavoro_id;
end;
$$;


-- =====================================================================
-- 8. REALTIME: più telefoni sullo stesso lavoro
-- =====================================================================
-- Supabase invia le modifiche di queste tabelle all'app (sempre con la
-- Row Level Security: le ricevono solo gli utenti attivi).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'lavoro_pezzi') then
      alter publication supabase_realtime add table public.lavoro_pezzi;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'lavoro_righe') then
      alter publication supabase_realtime add table public.lavoro_righe;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'lavori') then
      alter publication supabase_realtime add table public.lavori;
    end if;
  end if;
end;
$$;


-- =====================================================================
-- 9. PERMESSI
-- =====================================================================
revoke execute on function public._blocca_lavoro(uuid, public.stato_lavoro[], text) from public, anon, authenticated;
revoke execute on function public._rientrati_riga(public.lavoro_righe)              from public, anon, authenticated;

do $$
declare
  f text;
begin
  foreach f in array array[
    'public.carica_pezzo(uuid, uuid, boolean)',
    'public.scarica_pezzo(uuid, uuid)',
    'public.carica_quantita(uuid, uuid, integer, boolean)',
    'public.carica_tutto(uuid)',
    'public.conferma_uscita(uuid)',
    'public.annulla_uscita(uuid)',
    'public.rientra_pezzo(uuid, uuid)',
    'public.annulla_rientro_pezzo(uuid, uuid)',
    'public.rientra_quantita(uuid, uuid, integer)',
    'public.rientra_tutto(uuid)',
    'public.segnala_danno_rientro(uuid, text, uuid, uuid, integer)',
    'public.chiudi_rientro(uuid, boolean)',
    'public.risolvi_mancante(uuid, text, uuid, uuid, integer)',
    'public.dove_e_pezzo(uuid)',
    'public.impegni_nel_periodo(timestamptz, timestamptz, uuid)',
    'public.cambia_stato_lavoro(uuid, public.stato_lavoro)'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end;
$$;

commit;
