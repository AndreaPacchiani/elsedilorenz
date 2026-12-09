-- =====================================================================
--  MAGAZZINO SERVICE — Step 2: azioni sull'inventario
--  File: supabase/migrations/0002_inventario.sql
--
--  COME SI USA
--  Supabase → SQL Editor → "New query" → incolla TUTTO il file → "Run".
--  Va eseguito UNA SOLA VOLTA, dopo 0001_schema_iniziale.sql.
--
--  CONTENUTO
--  Le quantità e gli stati del materiale non si modificano direttamente
--  (vedi permessi per colonna nello 0001): si cambiano con queste
--  funzioni, che controllano i dati e scrivono sempre nello storico.
--    - rettifica_quantita : corregge la quantità di un articolo a quantità
--    - dismetti_pezzo     : toglie dal servizio un pezzo (venduto, rotto...)
--    - ripristina_pezzo   : rimette disponibile un pezzo dismesso per errore
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- Correzione della quantità (es. dopo un conteggio in magazzino)
-- ---------------------------------------------------------------------
create function public.rettifica_quantita(
  p_articolo_id uuid,
  p_nuova_quantita integer,
  p_nota text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tipo      public.tipo_articolo;
  v_attuale   integer;
begin
  if not public.utente_attivo() then
    raise exception 'Utente non autorizzato' using errcode = '42501';
  end if;
  if p_nuova_quantita is null or p_nuova_quantita < 0 then
    raise exception 'La quantità deve essere un numero intero, zero o più';
  end if;

  select a.tipo, a.quantita_totale into v_tipo, v_attuale
  from public.articoli a
  where a.id = p_articolo_id
  for update;

  if not found then
    raise exception 'Articolo non trovato';
  end if;
  if v_tipo <> 'quantita' then
    raise exception 'Questo articolo si gestisce pezzo per pezzo: aggiungi o dismetti i singoli pezzi';
  end if;
  if p_nuova_quantita = v_attuale then
    return; -- niente da cambiare
  end if;

  update public.articoli set quantita_totale = p_nuova_quantita where id = p_articolo_id;

  insert into public.movimenti (tipo, articolo_id, quantita, note)
  values (
    'rettifica',
    p_articolo_id,
    abs(p_nuova_quantita - v_attuale),
    format('Quantità da %s a %s', v_attuale, p_nuova_quantita)
      || coalesce(' · ' || nullif(btrim(p_nota), ''), '')
  );
end;
$$;

-- ---------------------------------------------------------------------
-- Dismissione di un pezzo (non si elimina: resta lo storico)
-- ---------------------------------------------------------------------
create function public.dismetti_pezzo(p_pezzo_id uuid, p_nota text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pezzo public.pezzi%rowtype;
begin
  if not public.utente_attivo() then
    raise exception 'Utente non autorizzato' using errcode = '42501';
  end if;

  select * into v_pezzo from public.pezzi where id = p_pezzo_id for update;
  if not found then
    raise exception 'Pezzo non trovato';
  end if;
  if v_pezzo.stato = 'fuori' then
    raise exception 'Il pezzo è fuori con un lavoro: fallo rientrare prima di dismetterlo';
  end if;
  if v_pezzo.stato = 'dismesso' then
    return;
  end if;

  update public.pezzi set stato = 'dismesso' where id = p_pezzo_id;

  insert into public.movimenti (tipo, articolo_id, pezzo_id, note)
  values ('dismesso', v_pezzo.articolo_id, p_pezzo_id, nullif(btrim(p_nota), ''));
end;
$$;

-- ---------------------------------------------------------------------
-- Ripristino di un pezzo dismesso (es. dismesso per sbaglio)
-- ---------------------------------------------------------------------
create function public.ripristina_pezzo(p_pezzo_id uuid, p_nota text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pezzo public.pezzi%rowtype;
begin
  if not public.utente_attivo() then
    raise exception 'Utente non autorizzato' using errcode = '42501';
  end if;

  select * into v_pezzo from public.pezzi where id = p_pezzo_id for update;
  if not found then
    raise exception 'Pezzo non trovato';
  end if;
  if v_pezzo.stato <> 'dismesso' then
    raise exception 'Il pezzo non è dismesso';
  end if;

  update public.pezzi set stato = 'disponibile' where id = p_pezzo_id;

  insert into public.movimenti (tipo, articolo_id, pezzo_id, note)
  values (
    'rettifica', v_pezzo.articolo_id, p_pezzo_id,
    'Rimesso in servizio' || coalesce(' · ' || nullif(btrim(p_nota), ''), '')
  );
end;
$$;

revoke execute on function public.rettifica_quantita(uuid, integer, text) from public, anon;
revoke execute on function public.dismetti_pezzo(uuid, text)             from public, anon;
revoke execute on function public.ripristina_pezzo(uuid, text)           from public, anon;
grant  execute on function public.rettifica_quantita(uuid, integer, text) to authenticated;
grant  execute on function public.dismetti_pezzo(uuid, text)             to authenticated;
grant  execute on function public.ripristina_pezzo(uuid, text)           to authenticated;

commit;
