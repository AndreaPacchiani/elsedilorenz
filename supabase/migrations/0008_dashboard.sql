-- =====================================================================
--  STEP 8 · DASHBOARD
--  File: supabase/migrations/0008_dashboard.sql
--
--  Da eseguire una volta nel SQL Editor di Supabase, dopo lo 0007.
--
--  Due funzioni di sola lettura per la dashboard, che altrimenti dovrebbe
--  scaricare il materiale di tutti i lavori:
--    - conflitti_confermati(): per ogni lavoro CONFERMATO non ancora
--      rientrato, gli articoli che non bastano nelle sue date (stesso conto
--      della scheda del lavoro: richiesti − sub-noleggiati > liberi);
--    - materiale_fuori(): per ogni lavoro fuori, quanti pezzi sono ancora
--      fuori (usciti e non rientrati, né mancanti, né persi).
--  Girano con i permessi di chi le chiama (le regole di accesso valgono).
-- =====================================================================

begin;

create function public.conflitti_confermati()
returns table (
  lavoro_id              uuid,
  numero                 integer,
  nome                   text,
  data_uscita            timestamptz,
  data_rientro_prevista  timestamptz,
  articolo_id            uuid,
  articolo               text,
  servono                integer,
  liberi                 integer
)
language sql
stable
set search_path = ''
as $$
  select l.id, l.numero, l.nome, l.data_uscita, l.data_rientro_prevista,
         r.articolo_id, a.nome, r.servono, d.liberi
  from public.lavori l
  cross join lateral (
    select lr.articolo_id,
           (sum(lr.quantita) - public._subnoleggiati(l.id, lr.articolo_id))::integer as servono
    from public.lavoro_righe lr
    where lr.lavoro_id = l.id
    group by lr.articolo_id
  ) r
  join lateral public.disponibilita(l.data_uscita, l.data_rientro_prevista, l.id) d
    on d.articolo_id = r.articolo_id
  join public.articoli a on a.id = r.articolo_id
  where l.stato = 'confermato'
    and l.data_rientro_prevista > now()
    and r.servono > 0
    and r.servono > d.liberi
  order by l.data_uscita, l.numero, a.nome;
$$;

create function public.materiale_fuori()
returns table (lavoro_id uuid, pezzi integer)
language sql
stable
set search_path = ''
as $$
  select l.id,
         ( (select count(*)
              from public.lavoro_pezzi lp
             where lp.lavoro_id = l.id and lp.stato = 'caricato')
         + (select coalesce(sum(greatest(
                     r.qta_caricata - r.qta_rientrata_ok - r.qta_danneggiata - r.qta_ritrovata
                     - r.qta_mancante - r.qta_persa, 0)), 0)
              from public.lavoro_righe r
              join public.articoli a on a.id = r.articolo_id
             where r.lavoro_id = l.id and a.tipo = 'quantita')
         )::integer
  from public.lavori l
  where l.stato = 'fuori';
$$;

revoke execute on function public.conflitti_confermati() from public, anon;
revoke execute on function public.materiale_fuori()      from public, anon;
grant  execute on function public.conflitti_confermati() to authenticated;
grant  execute on function public.materiale_fuori()      to authenticated;

commit;
