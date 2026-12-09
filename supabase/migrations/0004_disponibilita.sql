-- =====================================================================
--  MAGAZZINO SERVICE — Step 4: disponibilità per date
--  File: supabase/migrations/0004_disponibilita.sql
--
--  COME SI USA
--  Supabase → SQL Editor → "New query" → incolla TUTTO il file → "Run".
--  Va eseguito UNA SOLA VOLTA, dopo 0001, 0002 e 0003.
--
--  CONTENUTO
--    1. impegni_nel_periodo(): quali lavori usano il materiale in un periodo
--    2. disponibilita(): quanti pezzi di ogni articolo restano liberi
--
--  "Impegnato" NON si salva: si calcola ogni volta da lavori e sub-noleggi.
--  Le due funzioni leggono con i permessi di chi le chiama (la Row Level
--  Security vale come per le tabelle) e non modificano nulla.
-- =====================================================================

begin;

-- =====================================================================
-- 1. IMPEGNI NEL PERIODO
-- =====================================================================
-- Righe dei lavori che si sovrappongono al periodo [p_da, p_a).
--   - contano opzioni, confermati e lavori con il materiale fuori;
--   - un lavoro "fuori" in ritardo tiene il materiale finché non rientra:
--     conta anche per i periodi futuri (fine = infinito);
--   - p_escludi_lavoro: il lavoro che si sta preparando, che non deve
--     contare contro se stesso.
-- (Lo step 6 terrà conto dei rientri parziali: ora conta tutta la quantità.)
create function public.impegni_nel_periodo(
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
  select r.articolo_id, r.quantita, l.id, l.numero, l.nome, l.stato,
         l.data_uscita, l.data_rientro_prevista, f.fine
  from public.lavoro_righe r
  join public.lavori l on l.id = r.lavoro_id
  cross join lateral (
    select case when l.stato = 'fuori' and l.data_rientro_prevista < now() then 'infinity'::timestamptz
                else l.data_rientro_prevista end as fine
  ) f
  where l.stato in ('opzione', 'confermato', 'fuori')
    and (p_escludi_lavoro is null or l.id <> p_escludi_lavoro)
    and l.data_uscita < p_a
    and f.fine > p_da
  order by l.data_uscita, l.numero;
$$;


-- =====================================================================
-- 2. DISPONIBILITÀ
-- =====================================================================
-- Per ogni articolo (non archiviato):
--   posseduti          = pezzi utilizzabili: esclusi quelli in manutenzione,
--                        persi e dismessi (per gli articoli a quantità:
--                        quantità totale meno le manutenzioni aperte)
--   liberi             = pezzi liberi nel momento PEGGIORE del periodo,
--                        contando solo i lavori confermati (e fuori)
--   liberi_con_opzioni = come sopra, contando anche le opzioni
--   subnoleggiati      = quanti ne arrivano da sub-noleggi nel momento
--                        di massima copertura (solo informativo)
--
-- "Momento peggiore": non si sommano tutti i lavori del periodo (due lavori
-- in giorni diversi possono usare gli stessi pezzi), ma si guarda ogni
-- istante in cui la situazione cambia (inizio di un lavoro, inizio o fine
-- di un sub-noleggio) e si prende quello con meno pezzi liberi.
--
-- Avvisi nell'app, per una richiesta di Q pezzi:
--   Q > liberi             → ROSSO (non bastano nemmeno senza le opzioni)
--   Q > liberi_con_opzioni → ARANCIONE (bastano solo se le opzioni saltano)
-- I valori possono essere negativi: c'è già una sovrapprenotazione.
create function public.disponibilita(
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

revoke execute on function public.impegni_nel_periodo(timestamptz, timestamptz, uuid) from public, anon;
grant  execute on function public.impegni_nel_periodo(timestamptz, timestamptz, uuid) to authenticated;
revoke execute on function public.disponibilita(timestamptz, timestamptz, uuid) from public, anon;
grant  execute on function public.disponibilita(timestamptz, timestamptz, uuid) to authenticated;

-- Ricerca veloce dei sub-noleggi per periodo
create index if not exists subnoleggi_ritiro_idx on public.subnoleggi (data_ritiro);

commit;
