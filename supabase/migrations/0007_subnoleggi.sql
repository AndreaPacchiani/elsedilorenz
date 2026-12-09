-- =====================================================================
--  STEP 7 · SUB-NOLEGGI
--  File: supabase/migrations/0007_subnoleggi.sql
--
--  Da eseguire una volta nel SQL Editor di Supabase, dopo lo 0006.
--
--  Le tabelle subnoleggi e subnoleggio_righe esistono dallo 0001. Qui:
--    - permessi: lo stato cambia solo con cambia_stato_subnoleggio();
--    - controlli: il fornitore deve essere un fornitore, le righe non si
--      toccano a sub-noleggio riconsegnato o annullato;
--    - REGOLA: un sub-noleggio COLLEGATO A UN LAVORO è riservato a quel
--      lavoro. Riduce il suo impegno e ciò che si carica dal magazzino
--      (non ha i nostri codici, non si scansiona) e NON aumenta i liberi
--      per gli altri lavori. Un sub-noleggio SENZA lavoro aggiunge pezzi
--      liberi a tutti nel suo periodo (come nello 0004).
--      Così il conto è giusto anche se il lavoro rientra in ritardo e il
--      sub-noleggio è già stato riconsegnato, o viceversa.
--    - aggiornate con questa regola: disponibilita(), impegni_nel_periodo(),
--      carica_pezzo(), carica_quantita(), carica_tutto().
--  I sub-noleggi non scrivono "movimenti" (lo storico è del nostro
--  materiale): restano le date ritirato_at / riconsegnato_at e chi l'ha creato.
-- =====================================================================

begin;

-- =====================================================================
-- 1. PERMESSI
-- =====================================================================
revoke insert, update, delete on public.subnoleggi from authenticated;
grant insert (fornitore_id, lavoro_id, data_ritiro, data_riconsegna, costo_eur, note)
  on public.subnoleggi to authenticated;
grant update (fornitore_id, lavoro_id, data_ritiro, data_riconsegna, costo_eur, note)
  on public.subnoleggi to authenticated;
-- niente eliminazione: un sub-noleggio sbagliato si annulla

create index if not exists subnoleggi_stato_idx on public.subnoleggi (stato);


-- =====================================================================
-- 2. CONTROLLI
-- =====================================================================
create function public.trg_subnoleggi_controlli()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.fornitore_id is distinct from old.fornitore_id then
    if not exists (select 1 from public.anagrafiche a where a.id = new.fornitore_id and a.is_fornitore) then
      raise exception 'Scegli un fornitore (in Clienti e fornitori deve essere segnato come fornitore)';
    end if;
  end if;
  if tg_op = 'UPDATE' and old.stato in ('riconsegnato', 'annullato')
     and (new.data_ritiro, new.data_riconsegna, new.fornitore_id, new.lavoro_id)
         is distinct from (old.data_ritiro, old.data_riconsegna, old.fornitore_id, old.lavoro_id) then
    raise exception 'Il sub-noleggio è %: si possono cambiare solo costo e note', old.stato;
  end if;
  return new;
end;
$$;

create trigger controlli
  before insert or update on public.subnoleggi
  for each row execute function public.trg_subnoleggi_controlli();

create function public.trg_subnoleggio_righe_blocca()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_stato public.stato_subnoleggio;
begin
  select s.stato into v_stato from public.subnoleggi s
  where s.id = coalesce(new.subnoleggio_id, old.subnoleggio_id);
  if v_stato in ('riconsegnato', 'annullato') then
    raise exception 'Il sub-noleggio è %: il materiale non si modifica più', v_stato;
  end if;
  return coalesce(new, old);
end;
$$;

create trigger blocca_chiusi
  before insert or update or delete on public.subnoleggio_righe
  for each row execute function public.trg_subnoleggio_righe_blocca();


-- =====================================================================
-- 3. STATI: prenotato → ritirato → riconsegnato (e annullato)
-- =====================================================================
--   prenotato    → ritirato, annullato
--   ritirato     → riconsegnato, prenotato (ritiro segnato per sbaglio)
--   riconsegnato → ritirato (riconsegna segnata per sbaglio)
--   annullato    → prenotato (riaperto)
create function public.cambia_stato_subnoleggio(p_id uuid, p_stato public.stato_subnoleggio)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attuale public.stato_subnoleggio;
begin
  if not public.utente_attivo() then
    raise exception 'Utente non autorizzato' using errcode = '42501';
  end if;
  select s.stato into v_attuale from public.subnoleggi s where s.id = p_id for update;
  if not found then
    raise exception 'Sub-noleggio non trovato';
  end if;
  if v_attuale = p_stato then
    return;
  end if;
  if not (
       (v_attuale = 'prenotato'    and p_stato in ('ritirato', 'annullato'))
    or (v_attuale = 'ritirato'     and p_stato in ('riconsegnato', 'prenotato'))
    or (v_attuale = 'riconsegnato' and p_stato = 'ritirato')
    or (v_attuale = 'annullato'    and p_stato = 'prenotato')
  ) then
    raise exception 'Non si può passare da "%" a "%"', v_attuale, p_stato;
  end if;
  if p_stato = 'ritirato' and v_attuale = 'prenotato'
     and not exists (select 1 from public.subnoleggio_righe r where r.subnoleggio_id = p_id) then
    raise exception 'Aggiungi prima il materiale del sub-noleggio';
  end if;

  update public.subnoleggi
     set stato = p_stato,
         ritirato_at = case
                         when p_stato = 'ritirato' and v_attuale = 'prenotato' then now()
                         when p_stato in ('prenotato', 'annullato') then null
                         else ritirato_at
                       end,
         riconsegnato_at = case when p_stato = 'riconsegnato' then now() else null end
   where id = p_id;
end;
$$;


-- =====================================================================
-- 4. QUANTI NE ARRIVANO DA SUB-NOLEGGI PER UN LAVORO (uso interno)
-- =====================================================================
create function public._subnoleggiati(p_lavoro_id uuid, p_articolo_id uuid)
returns integer
language sql
stable
set search_path = ''
as $$
  select coalesce(sum(sr.quantita), 0)::integer
  from public.subnoleggio_righe sr
  join public.subnoleggi s on s.id = sr.subnoleggio_id
  where s.lavoro_id = p_lavoro_id
    and sr.articolo_id = p_articolo_id
    and s.stato <> 'annullato';
$$;


-- =====================================================================
-- 5. DISPONIBILITÀ: i sub-noleggi collegati a un lavoro restano a quel lavoro
-- =====================================================================
-- Come nello 0004; cambia solo quali sub-noleggi aggiungono pezzi liberi.
create or replace function public.disponibilita(
  p_da timestamptz,
  p_a timestamptz,
  p_escludi_lavoro uuid default null
)
returns table (
  articolo_id        uuid,
  posseduti          integer,
  liberi             integer,
  liberi_con_opzioni integer,
  subnoleggiati      integer
)
language sql
stable
set search_path = ''
as $$
  with
  impegni as (
    select i.articolo_id, i.quantita, i.stato = 'opzione' as opzione,
           greatest(i.data_uscita, p_da) as inizio,
           least(i.fine_effettiva, p_a) as fine
    from public.impegni_nel_periodo(p_da, p_a, p_escludi_lavoro) i
  ),
  arrivi as (
    select sr.articolo_id, sr.quantita,
           greatest(s.data_ritiro, p_da) as inizio,
           least(s.data_riconsegna, p_a) as fine
    from public.subnoleggio_righe sr
    join public.subnoleggi s on s.id = sr.subnoleggio_id
    where sr.articolo_id is not null
      and s.stato in ('prenotato', 'ritirato')
      -- quelli collegati a un lavoro sono già tolti dal suo impegno
      and (s.lavoro_id is null
           or exists (select 1 from public.lavori la where la.id = s.lavoro_id and la.stato = 'annullato'))
      and s.data_ritiro < p_a
      and s.data_riconsegna > p_da
  ),
  -- istanti in cui la situazione cambia (per articolo)
  istanti as (
    select articolo_id, inizio as t from impegni
    union
    select articolo_id, inizio from arrivi
    union
    select articolo_id, fine from arrivi where fine < p_a
    union
    select articolo_id, p_da from arrivi
  ),
  per_istante as (
    select ist.articolo_id,
           coalesce((select sum(m.quantita) from impegni m
                     where m.articolo_id = ist.articolo_id and not m.opzione
                       and m.inizio <= ist.t and m.fine > ist.t), 0) as confermati,
           coalesce((select sum(m.quantita) from impegni m
                     where m.articolo_id = ist.articolo_id and m.opzione
                       and m.inizio <= ist.t and m.fine > ist.t), 0) as opzioni,
           coalesce((select sum(s.quantita) from arrivi s
                     where s.articolo_id = ist.articolo_id
                       and s.inizio <= ist.t and s.fine > ist.t), 0) as arrivati
    from istanti ist
  ),
  peggiore as (
    select articolo_id,
           min(arrivati - confermati)           as margine,
           min(arrivati - confermati - opzioni) as margine_opzioni,
           max(arrivati)                        as arrivati
    from per_istante
    group by articolo_id
  ),
  posseduti as (
    select a.id,
           (case
              when a.tipo = 'quantita' then
                a.quantita_totale - coalesce((
                  select sum(mn.quantita) from public.manutenzioni mn
                  where mn.articolo_id = a.id and mn.pezzo_id is null and mn.stato <> 'chiusa'), 0)
              else (
                select count(*) from public.pezzi p
                where p.articolo_id = a.id and p.stato not in ('manutenzione', 'perso', 'dismesso'))
            end)::integer as n
    from public.articoli a
    where a.archiviato_at is null
  )
  select ps.id,
         ps.n,
         (ps.n + coalesce(pg.margine, 0))::integer,
         (ps.n + coalesce(pg.margine_opzioni, 0))::integer,
         coalesce(pg.arrivati, 0)::integer
  from posseduti ps
  left join peggiore pg on pg.articolo_id = ps.id;
$$;

-- =====================================================================
-- 6. IMPEGNI: il lavoro impegna solo ciò che non è sub-noleggiato
-- =====================================================================
-- Come nello 0006, meno i pezzi sub-noleggiati per il lavoro.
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
  cross join lateral (select public._subnoleggiati(l.id, r.articolo_id) as n) sub
  cross join lateral (
    select case
             when l.stato = 'fuori' then
               greatest(r.quantita - sub.n - p.tornati
                        - (r.qta_rientrata_ok + r.qta_danneggiata + r.qta_ritrovata + r.qta_persa), 0)
             when l.stato in ('rientrato', 'chiuso') then p.mancanti + r.qta_mancante
             else greatest(r.quantita - sub.n, 0)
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
-- 7. CARICO: i sub-noleggiati non si caricano dal magazzino
-- =====================================================================
-- Come nello 0006: la quantità da caricare è quella richiesta meno i
-- sub-noleggiati per il lavoro (che arrivano dal fornitore, senza codici).
create or replace function public.carica_pezzo(p_lavoro_id uuid, p_pezzo_id uuid, p_aggiungi boolean default false)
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
  v_sub     integer;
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
    -- i sub-noleggiati per questo lavoro non si caricano dal magazzino
    v_sub := public._subnoleggiati(p_lavoro_id, v_pezzo.articolo_id);
    if v_carichi >= v_riga.quantita - v_sub then
      if not p_aggiungi then
        raise exception '%', format('Ne sono già caricati %s su %s%s', v_carichi, greatest(v_riga.quantita - v_sub, 0),
          case when v_sub > 0 then format(' (altri %s sub-noleggiati)', v_sub) else '' end)
          using errcode = 'MS002';
      end if;
      update public.lavoro_righe set quantita = v_carichi + 1 + v_sub where id = v_riga.id;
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

create or replace function public.carica_quantita(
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
  v_sub   integer;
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
  -- i sub-noleggiati per questo lavoro non si caricano dal magazzino
  v_sub := public._subnoleggiati(p_lavoro_id, p_articolo_id);
  if v_nuova > v_riga.quantita - v_sub then
    if not p_aggiungi then
      raise exception '%', format('Ne sono già caricati %s su %s%s', v_riga.qta_caricata, greatest(v_riga.quantita - v_sub, 0),
          case when v_sub > 0 then format(' (altri %s sub-noleggiati)', v_sub) else '' end)
        using errcode = 'MS002';
    end if;
    update public.lavoro_righe set quantita = v_nuova + v_sub where id = v_riga.id;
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

create or replace function public.carica_tutto(p_lavoro_id uuid)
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
  v_dovuti   integer;
begin
  perform public._blocca_lavoro(p_lavoro_id, array['confermato', 'fuori']::public.stato_lavoro[], 'il carico');

  for r in
    select lr.*, a.tipo from public.lavoro_righe lr
    join public.articoli a on a.id = lr.articolo_id
    where lr.lavoro_id = p_lavoro_id
    for update of lr
  loop
    -- dal magazzino escono solo quelli non sub-noleggiati per il lavoro
    v_dovuti := greatest(r.quantita - public._subnoleggiati(p_lavoro_id, r.articolo_id), 0);
    if r.tipo = 'quantita' then
      if r.qta_caricata < v_dovuti then
        update public.lavoro_righe set qta_caricata = v_dovuti where id = r.id;
        insert into public.movimenti (tipo, articolo_id, quantita, lavoro_id)
        values ('uscita', r.articolo_id, v_dovuti - r.qta_caricata, p_lavoro_id);
      end if;
    else
      select v_dovuti - count(*) into v_servono from public.lavoro_pezzi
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

-- =====================================================================
-- 8. PERMESSI DELLE FUNZIONI
-- =====================================================================
revoke execute on function public.cambia_stato_subnoleggio(uuid, public.stato_subnoleggio) from public, anon;
grant  execute on function public.cambia_stato_subnoleggio(uuid, public.stato_subnoleggio) to authenticated;
-- _subnoleggiati serve a impegni_nel_periodo(), che gira con i permessi di chi chiama
revoke execute on function public._subnoleggiati(uuid, uuid) from public, anon;
grant  execute on function public._subnoleggiati(uuid, uuid) to authenticated;
revoke execute on function public.trg_subnoleggi_controlli() from public, anon, authenticated;
revoke execute on function public.trg_subnoleggio_righe_blocca() from public, anon, authenticated;

commit;
