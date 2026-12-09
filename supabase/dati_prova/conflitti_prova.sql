-- =====================================================================
--  CONFLITTI DI PROVA (step 4: disponibilità per date)
--  File: supabase/dati_prova/conflitti_prova.sql
--
--  Aggiunge due lavori FITTIZI sovrapposti al prossimo lavoro di prova
--  confermato, per vedere gli avvisi di disponibilità:
--    - "Conflitto di prova": confermato, usa lo stesso materiale
--       → ROSSO su entrambi i lavori (i pezzi non bastano)
--    - "Opzione di prova": opzione su un altro articolo
--       → ARANCIONE sul lavoro (basta solo se l'opzione salta)
--
--  COME SI USA
--  Supabase → SQL Editor → "New query" → incolla TUTTO il file → "Run".
--  Prima: migrazioni fino a 0004, magazzino_prova.sql e lavori_prova.sql.
--  Per toglierli: rimuovi_lavori_prova.sql (hanno la nota "Lavoro di prova").
-- =====================================================================

begin;

do $$
declare
  v_lavoro  public.lavori%rowtype;
  v_rosso   record;
  v_arancio record;
  v_id      uuid;
begin
  if exists (select 1 from public.lavori where note = 'Lavoro di prova' and nome in ('Conflitto di prova', 'Opzione di prova')) then
    raise exception 'I conflitti di prova ci sono già. Per rifarli esegui prima rimuovi_lavori_prova.sql e lavori_prova.sql';
  end if;

  -- Il prossimo lavoro di prova confermato
  select * into v_lavoro from public.lavori
  where note = 'Lavoro di prova' and stato = 'confermato' and data_uscita > now()
  order by data_uscita limit 1;
  if not found then
    raise exception 'Nessun lavoro di prova confermato nel futuro: esegui prima lavori_prova.sql';
  end if;

  -- Due articoli del lavoro con i pezzi liberi nelle sue date
  select r.articolo_id, r.quantita, d.liberi, d.liberi_con_opzioni
    into v_rosso
  from public.lavoro_righe r
  join public.disponibilita(v_lavoro.data_uscita, v_lavoro.data_rientro_prevista, v_lavoro.id) d
    on d.articolo_id = r.articolo_id
  where r.lavoro_id = v_lavoro.id and d.liberi >= r.quantita
  order by r.ordine limit 1;

  select r.articolo_id, r.quantita, d.liberi, d.liberi_con_opzioni
    into v_arancio
  from public.lavoro_righe r
  join public.disponibilita(v_lavoro.data_uscita, v_lavoro.data_rientro_prevista, v_lavoro.id) d
    on d.articolo_id = r.articolo_id
  where r.lavoro_id = v_lavoro.id and d.liberi_con_opzioni >= r.quantita
    and r.articolo_id <> v_rosso.articolo_id
  order by r.ordine desc limit 1;

  if v_rosso.articolo_id is null or v_arancio.articolo_id is null then
    raise exception 'Il lavoro #% non ha abbastanza materiale per creare i conflitti di prova', v_lavoro.numero;
  end if;

  -- Confermato sulle stesse date: ne lascia liberi uno in meno del necessario
  insert into public.lavori (nome, cliente_id, luogo, data_uscita, data_rientro_prevista, data_evento, stato, note)
  values ('Conflitto di prova', v_lavoro.cliente_id, 'Palazzetto dello Sport',
          v_lavoro.data_uscita, v_lavoro.data_rientro_prevista, v_lavoro.data_evento, 'confermato', 'Lavoro di prova')
  returning id into v_id;
  insert into public.lavoro_righe (lavoro_id, articolo_id, quantita)
  values (v_id, v_rosso.articolo_id, v_rosso.liberi - v_rosso.quantita + 1);

  -- Opzione sulle stesse date su un altro articolo
  insert into public.lavori (nome, cliente_id, luogo, data_uscita, data_rientro_prevista, data_evento, stato, note)
  values ('Opzione di prova', v_lavoro.cliente_id, 'Villa Le Querce',
          v_lavoro.data_uscita, v_lavoro.data_rientro_prevista, v_lavoro.data_evento, 'opzione', 'Lavoro di prova')
  returning id into v_id;
  insert into public.lavoro_righe (lavoro_id, articolo_id, quantita)
  values (v_id, v_arancio.articolo_id, v_arancio.liberi_con_opzioni - v_arancio.quantita + 1);

  raise notice 'Conflitti creati sul lavoro #% (%)', v_lavoro.numero, v_lavoro.nome;
end;
$$;

commit;

-- Riepilogo: i lavori coinvolti e cosa manca
select l.numero, l.nome, l.stato, a.nome as articolo, r.quantita, d.liberi, d.liberi_con_opzioni,
       case when r.quantita > d.liberi then 'ROSSO'
            when r.quantita > d.liberi_con_opzioni then 'ARANCIONE' end as avviso
from public.lavori l
join public.lavoro_righe r on r.lavoro_id = l.id
join public.articoli a on a.id = r.articolo_id
cross join lateral public.disponibilita(l.data_uscita, l.data_rientro_prevista, l.id) d
where d.articolo_id = r.articolo_id
  and l.note = 'Lavoro di prova' and l.stato in ('opzione', 'confermato') and l.data_uscita > now()
  and r.quantita > d.liberi_con_opzioni
order by l.data_uscita, l.numero;
