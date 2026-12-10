-- =====================================================================
--  ASSISTENTE AI · FASE 0 · BASI PER CREARE E RICONOSCERE GLI ARTICOLI
--  File: supabase/migrations/0011_crea_articolo.sql
--
--  Da eseguire una volta nel SQL Editor di Supabase, dopo lo 0010.
--  Vedi docs/PROPOSTA_AI_INVENTARIO.md (fase 0).
--
--  1. crea_articolo(...): crea articolo, prezzi e pezzi in UNA sola
--     operazione (prima l'app faceva due richieste: se la seconda falliva
--     restava un articolo senza pezzi). La usa il modulo «Nuovo articolo»
--     e la userà l'importazione dell'assistente: un solo modo di creare.
--     Gira con i permessi di chi la chiama (RLS e permessi per colonna
--     valgono come prima).
--  2. articoli.chiave: marca + modello (o il nome) normalizzati, per
--     riconoscere lo stesso prodotto scritto in modi diversi
--     («HDL 20-A», «hdl20a», «HDL-20 A» → hdl20a).
--  3. articoli_simili(testo): articoli più simili a un testo, con un
--     punteggio da 0 a 1 (estensione pg_trgm).
--  4. Storico: la nota del carico si può impostare per la singola
--     operazione (es. «Importato con l'assistente»).
-- =====================================================================

begin;

create extension if not exists pg_trgm with schema extensions;

-- pg_trgm deve stare nello schema "extensions" (dove Supabase mette le
-- estensioni): le funzioni qui sotto la cercano lì
do $$
begin
  if (select n.nspname from pg_extension e join pg_namespace n on n.oid = e.extnamespace
      where e.extname = 'pg_trgm') <> 'extensions' then
    raise exception 'L''estensione pg_trgm è installata in uno schema diverso da "extensions". In Supabase: Database → Extensions → pg_trgm → disattivala e riattivala scegliendo lo schema "extensions", poi riesegui questo file.';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- 1. Testo e chiave normalizzati (come normalizza() nell'app:
--    minuscole e senza accenti; in più via la punteggiatura)
-- ---------------------------------------------------------------------
create function public.testo_prodotto(p_testo text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select btrim(regexp_replace(
    translate(lower(coalesce(p_testo, '')),
      'àáâãäåèéêëìíîïòóôõöùúûüýÿçñÀÁÂÃÄÅÈÉÊËÌÍÎÏÒÓÔÕÖÙÚÛÜÝÇÑ',
      'aaaaaaeeeeiiiiooooouuuuyycnaaaaaaeeeeiiiiooooouuuuycn'),
    '[^a-z0-9]+', ' ', 'g'));
$$;
comment on function public.testo_prodotto(text) is 'Testo normalizzato: minuscole, senza accenti, parole separate da uno spazio.';

create function public.chiave_prodotto(p_testo text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select replace(public.testo_prodotto(p_testo), ' ', '');
$$;
comment on function public.chiave_prodotto(text) is 'Chiave di confronto: testo normalizzato senza spazi (hdl20a).';

-- Marca + modello; se mancano entrambi, il nome
alter table public.articoli
  add column chiave text generated always as (
    public.chiave_prodotto(coalesce(nullif(btrim(coalesce(marca, '') || ' ' || coalesce(modello, '')), ''), nome))
  ) stored;
comment on column public.articoli.chiave is 'Marca e modello (o nome) normalizzati: per riconoscere i prodotti già presenti.';
create index articoli_chiave_idx on public.articoli (chiave);

-- ---------------------------------------------------------------------
-- 2. Articoli simili a un testo (per l'assistente e per gli avvisi
--    di doppione). Punteggio: 1 = stessa chiave o stesso codice;
--    0,95 = stesso modello scritto senza marca; fino a 0,9 = simile.
--    Gira con i permessi di chi chiama: vede solo ciò che può leggere.
-- ---------------------------------------------------------------------
create function public.articoli_simili(
  p_testo text,
  p_limite integer default 5,
  p_anche_archiviati boolean default false
)
returns table (
  id uuid,
  codice_interno text,
  nome text,
  marca text,
  modello text,
  tipo public.tipo_articolo,
  categoria_id uuid,
  archiviato boolean,
  somiglianza real
)
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (
    select public.testo_prodotto(p_testo) as t, public.chiave_prodotto(p_testo) as k
  ),
  punteggi as (
    select a.*,
      case
        -- stesso prodotto (marca+modello, o nome) o stesso codice
        when a.chiave = q.k or public.chiave_prodotto(a.codice_interno) = q.k then 1.0::real
        -- stesso modello, scritto senza la marca («grandma 3 compact»)
        when q.k = public.chiave_prodotto(a.modello) then 0.95::real
        -- somiglianza: al massimo 0,9, così 1 resta «sicuro»
        else least(0.9::real, greatest(
          extensions.similarity(a.chiave, q.k),
          extensions.word_similarity(q.k, a.chiave),
          extensions.word_similarity(q.t, public.testo_prodotto(concat_ws(' ', a.marca, a.modello, a.nome)))
        ))
      end as punteggio
    from public.articoli a, q
    where q.k <> ''
      and (p_anche_archiviati or a.archiviato_at is null)
  )
  select p.id, p.codice_interno, p.nome, p.marca, p.modello, p.tipo, p.categoria_id,
         p.archiviato_at is not null, p.punteggio
  from punteggi p
  where p.punteggio >= 0.3
  order by p.punteggio desc, p.codice_interno
  limit least(greatest(coalesce(p_limite, 5), 1), 50);
$$;

-- ---------------------------------------------------------------------
-- 3. Storico: nota del carico impostabile per la singola operazione
--    (set_config('app.nota_carico', '...', true) prima di inserire)
-- ---------------------------------------------------------------------
create or replace function public.trg_storico_carico()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nota text := nullif(current_setting('app.nota_carico', true), '');
begin
  if tg_table_name = 'pezzi' then
    insert into public.movimenti (tipo, articolo_id, pezzo_id, quantita, note)
    values ('carico', new.articolo_id, new.id, 1, coalesce(v_nota, 'Nuovo pezzo in inventario'));
  elsif new.tipo = 'quantita' and new.quantita_totale > 0 then
    insert into public.movimenti (tipo, articolo_id, quantita, note)
    values ('carico', new.id, new.quantita_totale, coalesce(v_nota, 'Quantità iniziale'));
  end if;
  return null;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. Nuovo articolo in una sola operazione
--    Serializzato: crea p_quantita pezzi (codici automatici), con i
--    numeri di serie dati nell'ordine (possono essere meno dei pezzi).
--    A quantità: p_quantita è la quantità iniziale.
-- ---------------------------------------------------------------------
create function public.crea_articolo(
  p_tipo public.tipo_articolo,
  p_nome text,
  p_categoria_id uuid,
  p_quantita integer default 0,
  p_marca text default null,
  p_modello text default null,
  p_codice_interno text default null,
  p_ubicazione_id uuid default null,
  p_peso_kg numeric default null,
  p_note text default null,
  p_foto_path text default null,
  p_valore_eur numeric default null,
  p_prezzo_giorno_eur numeric default null,
  p_numeri_serie text[] default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_quantita integer := coalesce(p_quantita, 0);
  v_seriali  text[];
  v_doppio   text;
  v_id       uuid;
  v_codice   text;
  i          integer;
begin
  if not public.e_admin() then
    raise exception 'Solo un responsabile può aggiungere articoli' using errcode = '42501';
  end if;
  if p_tipo is null then
    raise exception 'Scegli se l''articolo è serializzato o a quantità';
  end if;
  if nullif(btrim(p_nome), '') is null then
    raise exception 'Scrivi il nome dell''articolo';
  end if;
  if v_quantita < 0 then
    raise exception 'La quantità deve essere zero o più';
  end if;
  if p_tipo = 'serializzato' and v_quantita > 200 then
    raise exception 'Massimo 200 pezzi alla volta';
  end if;

  -- numeri di serie: puliti, senza vuoti, non più dei pezzi, non ripetuti
  select coalesce(array_agg(btrim(s) order by n), '{}')
    into v_seriali
  from unnest(coalesce(p_numeri_serie, '{}')) with ordinality as u(s, n)
  where nullif(btrim(s), '') is not null;

  if cardinality(v_seriali) > 0 then
    if p_tipo <> 'serializzato' then
      raise exception 'I numeri di serie servono solo agli articoli serializzati';
    end if;
    if cardinality(v_seriali) > v_quantita then
      raise exception 'Ci sono % numeri di serie ma solo % pezzi', cardinality(v_seriali), v_quantita;
    end if;
    select s into v_doppio from unnest(v_seriali) s group by s having count(*) > 1 limit 1;
    if v_doppio is not null then
      raise exception 'Numero di serie ripetuto: %', v_doppio;
    end if;
  end if;

  insert into public.articoli (
    tipo, nome, categoria_id, marca, modello, codice_interno, ubicazione_id,
    peso_kg, quantita_totale, foto_path, note
  ) values (
    p_tipo, btrim(p_nome), p_categoria_id, nullif(btrim(p_marca), ''), nullif(btrim(p_modello), ''),
    nullif(btrim(p_codice_interno), ''), p_ubicazione_id, p_peso_kg,
    case when p_tipo = 'quantita' then v_quantita else 0 end,
    nullif(btrim(p_foto_path), ''), nullif(btrim(p_note), '')
  )
  returning id, codice_interno into v_id, v_codice;

  if p_valore_eur is not null or p_prezzo_giorno_eur is not null then
    insert into public.articoli_prezzi (articolo_id, valore_eur, prezzo_giorno_eur)
    values (v_id, p_valore_eur, p_prezzo_giorno_eur);
  end if;

  if p_tipo = 'serializzato' then
    for i in 1 .. v_quantita loop
      insert into public.pezzi (articolo_id, numero_serie) values (v_id, v_seriali[i]);
    end loop;
  end if;

  return jsonb_build_object(
    'id', v_id,
    'codice_interno', v_codice,
    'pezzi', case when p_tipo = 'serializzato' then v_quantita else 0 end
  );
end;
$$;

-- ---------------------------------------------------------------------
-- Permessi: solo utenti autenticati (crea_articolo controlla anche
-- che sia un responsabile; le altre seguono RLS)
-- ---------------------------------------------------------------------
revoke execute on function public.testo_prodotto(text) from public, anon;
revoke execute on function public.chiave_prodotto(text) from public, anon;
revoke execute on function public.articoli_simili(text, integer, boolean) from public, anon;
revoke execute on function public.crea_articolo(public.tipo_articolo, text, uuid, integer, text, text, text, uuid, numeric, text, text, numeric, numeric, text[]) from public, anon;
grant execute on function public.testo_prodotto(text) to authenticated;
grant execute on function public.chiave_prodotto(text) to authenticated;
grant execute on function public.articoli_simili(text, integer, boolean) to authenticated;
grant execute on function public.crea_articolo(public.tipo_articolo, text, uuid, integer, text, text, text, uuid, numeric, text, text, numeric, numeric, text[]) to authenticated;

commit;
