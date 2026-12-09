-- =====================================================================
--  MAGAZZINO SERVICE — Step 5: manutenzione (guasti e riparazioni)
--  File: supabase/migrations/0005_manutenzione.sql
--
--  COME SI USA
--  Supabase → SQL Editor → "New query" → incolla TUTTO il file → "Run".
--  Va eseguito UNA SOLA VOLTA, dopo 0004_disponibilita.sql.
--
--  CONTENUTO
--  La tabella manutenzioni c'è dallo 0001: l'app non può inserire righe
--  né cambiarne lo stato direttamente. Passa da queste funzioni, che
--  aggiornano il materiale e scrivono sempre nello storico (movimenti):
--    - apri_manutenzione      : segnala un guasto (pezzo → manutenzione)
--    - segna_in_riparazione   : aperta ⇄ in riparazione
--    - chiudi_manutenzione    : chiude con l'esito
--         riparato / nessun guasto → il pezzo torna disponibile
--         non riparabile           → il pezzo è dismesso
--                                    (a quantità: la quantità cala)
--  I dettagli (problema, chi ripara, laboratorio, costo, note) si
--  modificano liberamente dall'app (permessi per colonna dello 0001).
--  Inoltre dismetti_pezzo e rettifica_quantita ora tengono conto delle
--  manutenzioni aperte.
-- =====================================================================

begin;

-- Un pezzo può avere una sola manutenzione aperta alla volta
create unique index manutenzioni_pezzo_aperta_uq
  on public.manutenzioni (pezzo_id)
  where pezzo_id is not null and stato <> 'chiusa';

create index if not exists manutenzioni_laboratorio_idx on public.manutenzioni (laboratorio_id);
create index if not exists movimenti_manutenzione_idx  on public.movimenti (manutenzione_id);

-- ---------------------------------------------------------------------
-- Apertura: segnalazione di un guasto
--   serializzati : p_pezzo_id obbligatorio, il pezzo passa a "manutenzione"
--   a quantità   : p_quantita pezzi guasti (es. 3 cavi), non oltre quelli
--                  non già in manutenzione
--   p_lavoro_id  : il lavoro da cui il materiale è rientrato danneggiato
-- ---------------------------------------------------------------------
create function public.apri_manutenzione(
  p_articolo_id     uuid,
  p_problema        text,
  p_pezzo_id        uuid default null,
  p_quantita        integer default 1,
  p_lavoro_id       uuid default null,
  p_riparatore_tipo public.tipo_riparatore default null,
  p_riparatore_nome text default null,
  p_laboratorio_id  uuid default null,
  p_note            text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_articolo public.articoli%rowtype;
  v_pezzo    public.pezzi%rowtype;
  v_guasti   integer;
  v_id       uuid;
  v_problema text := nullif(btrim(p_problema), '');
begin
  if not public.utente_attivo() then
    raise exception 'Utente non autorizzato' using errcode = '42501';
  end if;
  if v_problema is null then
    raise exception 'Scrivi qual è il problema';
  end if;

  select * into v_articolo from public.articoli where id = p_articolo_id for update;
  if not found then
    raise exception 'Articolo non trovato';
  end if;

  if v_articolo.tipo = 'serializzato' then
    if p_pezzo_id is null then
      raise exception 'Indica quale pezzo è guasto';
    end if;
    select * into v_pezzo from public.pezzi where id = p_pezzo_id and articolo_id = p_articolo_id for update;
    if not found then
      raise exception 'Pezzo non trovato';
    end if;
    case v_pezzo.stato
      when 'manutenzione' then raise exception 'Il pezzo % è già in manutenzione', v_pezzo.codice;
      when 'fuori'        then raise exception 'Il pezzo % è fuori con un lavoro: segnala il danno al rientro', v_pezzo.codice;
      when 'perso'        then raise exception 'Il pezzo % risulta perso', v_pezzo.codice;
      when 'dismesso'     then raise exception 'Il pezzo % è dismesso', v_pezzo.codice;
      else null;
    end case;
    p_quantita := 1;
  else
    if p_pezzo_id is not null then
      raise exception 'Questo articolo si gestisce a quantità: indica quanti pezzi sono guasti';
    end if;
    if p_quantita is null or p_quantita < 1 then
      raise exception 'La quantità guasta deve essere almeno 1';
    end if;
    select coalesce(sum(m.quantita), 0) into v_guasti
    from public.manutenzioni m
    where m.articolo_id = p_articolo_id and m.stato <> 'chiusa';
    if p_quantita > v_articolo.quantita_totale - v_guasti then
      raise exception 'Ce ne sono solo % non già in manutenzione (su %)',
        v_articolo.quantita_totale - v_guasti, v_articolo.quantita_totale;
    end if;
  end if;

  if p_lavoro_id is not null and not exists (select 1 from public.lavori where id = p_lavoro_id) then
    raise exception 'Lavoro non trovato';
  end if;

  insert into public.manutenzioni
    (articolo_id, pezzo_id, quantita, lavoro_id, problema,
     riparatore_tipo, riparatore_nome, laboratorio_id, note)
  values
    (p_articolo_id, p_pezzo_id, p_quantita, p_lavoro_id, v_problema,
     p_riparatore_tipo, nullif(btrim(p_riparatore_nome), ''), p_laboratorio_id, nullif(btrim(p_note), ''))
  returning id into v_id;

  if p_pezzo_id is not null then
    update public.pezzi set stato = 'manutenzione' where id = p_pezzo_id;
  end if;

  insert into public.movimenti (tipo, articolo_id, pezzo_id, quantita, lavoro_id, manutenzione_id, note)
  values ('guasto', p_articolo_id, p_pezzo_id, p_quantita, p_lavoro_id, v_id, v_problema);

  return v_id;
end;
$$;

-- ---------------------------------------------------------------------
-- Avanzamento: "in riparazione" (consegnato al tecnico o al laboratorio)
-- oppure di nuovo "aperta" (es. il laboratorio l'ha rimandato indietro)
-- ---------------------------------------------------------------------
create function public.segna_in_riparazione(p_manutenzione_id uuid, p_in_riparazione boolean default true)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_stato public.stato_manutenzione;
begin
  if not public.utente_attivo() then
    raise exception 'Utente non autorizzato' using errcode = '42501';
  end if;

  select stato into v_stato from public.manutenzioni where id = p_manutenzione_id for update;
  if not found then
    raise exception 'Riparazione non trovata';
  end if;
  if v_stato = 'chiusa' then
    raise exception 'La riparazione è già chiusa';
  end if;

  update public.manutenzioni
     set stato = case when p_in_riparazione then 'in_riparazione' else 'aperta' end::public.stato_manutenzione
   where id = p_manutenzione_id;
end;
$$;

-- ---------------------------------------------------------------------
-- Chiusura con esito
-- ---------------------------------------------------------------------
create function public.chiudi_manutenzione(
  p_manutenzione_id uuid,
  p_esito           public.esito_manutenzione,
  p_costo_eur       numeric default null,
  p_note            text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_man   public.manutenzioni%rowtype;
  v_pezzo public.pezzi%rowtype;
  v_nota  text;
begin
  if not public.utente_attivo() then
    raise exception 'Utente non autorizzato' using errcode = '42501';
  end if;
  if p_esito is null then
    raise exception 'Scegli com''è andata la riparazione';
  end if;
  if p_costo_eur is not null and p_costo_eur < 0 then
    raise exception 'Il costo non può essere negativo';
  end if;

  select * into v_man from public.manutenzioni where id = p_manutenzione_id for update;
  if not found then
    raise exception 'Riparazione non trovata';
  end if;
  if v_man.stato = 'chiusa' then
    raise exception 'La riparazione è già chiusa';
  end if;

  update public.manutenzioni
     set stato     = 'chiusa',
         esito     = p_esito,
         chiuso_at = now(),
         costo_eur = coalesce(p_costo_eur, costo_eur),
         note      = coalesce(nullif(btrim(p_note), ''), note)
   where id = p_manutenzione_id;

  v_nota := case p_esito
              when 'riparato'       then 'Riparato'
              when 'nessun_guasto'  then 'Nessun guasto trovato'
              else 'Non riparabile'
            end
            || coalesce(' · ' || nullif(btrim(p_note), ''), '');

  if v_man.pezzo_id is not null then
    select * into v_pezzo from public.pezzi where id = v_man.pezzo_id for update;
    if p_esito = 'non_riparabile' then
      if v_pezzo.stato <> 'dismesso' then
        update public.pezzi set stato = 'dismesso' where id = v_man.pezzo_id;
      end if;
    elsif v_pezzo.stato = 'manutenzione' then
      update public.pezzi set stato = 'disponibile' where id = v_man.pezzo_id;
    end if;
  elsif p_esito = 'non_riparabile' then
    -- a quantità: i pezzi buttati escono dall'inventario
    update public.articoli
       set quantita_totale = greatest(quantita_totale - v_man.quantita, 0)
     where id = v_man.articolo_id;
  end if;

  insert into public.movimenti (tipo, articolo_id, pezzo_id, quantita, lavoro_id, manutenzione_id, note)
  values (
    case when p_esito = 'non_riparabile' then 'dismesso' else 'riparato' end::public.tipo_movimento,
    v_man.articolo_id, v_man.pezzo_id, v_man.quantita, v_man.lavoro_id, v_man.id, v_nota
  );
end;
$$;

-- ---------------------------------------------------------------------
-- dismetti_pezzo: un pezzo in manutenzione si chiude dalla riparazione
-- ("non riparabile"), così la lista "Da riparare" resta pulita
-- ---------------------------------------------------------------------
create or replace function public.dismetti_pezzo(p_pezzo_id uuid, p_nota text default null)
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
  if v_pezzo.stato = 'manutenzione' then
    raise exception 'Il pezzo è in manutenzione: chiudi la riparazione come "non riparabile"';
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
-- rettifica_quantita: non si scende sotto i pezzi in manutenzione
-- ---------------------------------------------------------------------
create or replace function public.rettifica_quantita(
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
  v_guasti    integer;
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

  select coalesce(sum(m.quantita), 0) into v_guasti
  from public.manutenzioni m
  where m.articolo_id = p_articolo_id and m.stato <> 'chiusa';
  if p_nuova_quantita < v_guasti then
    raise exception '% sono in manutenzione: la quantità non può scendere sotto %. Chiudi prima le riparazioni.', v_guasti, v_guasti;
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
-- Permessi: solo utenti loggati (le funzioni controllano anche "attivo")
-- ---------------------------------------------------------------------
revoke execute on function public.apri_manutenzione(uuid, text, uuid, integer, uuid, public.tipo_riparatore, text, uuid, text) from public, anon;
revoke execute on function public.segna_in_riparazione(uuid, boolean)                                                          from public, anon;
revoke execute on function public.chiudi_manutenzione(uuid, public.esito_manutenzione, numeric, text)                          from public, anon;
revoke execute on function public.dismetti_pezzo(uuid, text)                                                                   from public, anon;
revoke execute on function public.rettifica_quantita(uuid, integer, text)                                                      from public, anon;
grant  execute on function public.apri_manutenzione(uuid, text, uuid, integer, uuid, public.tipo_riparatore, text, uuid, text) to authenticated;
grant  execute on function public.segna_in_riparazione(uuid, boolean)                                                          to authenticated;
grant  execute on function public.chiudi_manutenzione(uuid, public.esito_manutenzione, numeric, text)                          to authenticated;
grant  execute on function public.dismetti_pezzo(uuid, text)                                                                   to authenticated;
grant  execute on function public.rettifica_quantita(uuid, integer, text)                                                      to authenticated;

commit;
