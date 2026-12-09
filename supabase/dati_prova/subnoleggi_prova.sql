-- =====================================================================
--  SUB-NOLEGGI DI PROVA (step 7)
--  File: supabase/dati_prova/subnoleggi_prova.sql
--
--  Crea sub-noleggi FITTIZI presi dai fornitori di prova, per provare la
--  lista in Altro → Sub-noleggi, la scheda, la card sul lavoro e le
--  statistiche (margine dei lavori e spesa per fornitore):
--    - 12 sub-noleggi già riconsegnati, collegati a lavori passati, con
--      il costo (uno senza costo: le statistiche lo segnalano);
--    - 1 ritirato e in ritardo (doveva tornare ieri), senza lavoro;
--    - 1 ritirato in corso, senza lavoro: aggiunge pezzi liberi a tutti;
--    - 2 prenotati per i prossimi lavori confermati;
--    - 1 prenotato senza lavoro e 1 annullato.
--  Materiale sia a catalogo (conta nella disponibilità) sia libero
--  ("Ledwall 3×2 m", "Gruppo elettrogeno 60 kVA"...).
--
--  COME SI USA
--  Supabase → SQL Editor → "New query" → incolla TUTTO il file → "Run".
--  Prima: migrazioni fino a 0007, magazzino_prova.sql e lavori_prova.sql.
--
--  PER TOGLIERLI: rimuovi_lavori_prova.sql (toglie anche questi) oppure
--  rimuovi_magazzino_prova.sql. Riconoscibili dalla nota
--  "Sub-noleggio di prova".
-- =====================================================================

begin;

do $$
declare
  v_utente     uuid;
  v_fornitori  uuid[];
  v_passati    uuid[];
  v_futuri     uuid[];
  v_sub        uuid;
  v_lavoro     record;
  v_fornitore  uuid;
  v_n          integer;
  i            integer;
  r            record;
begin
  if exists (select 1 from public.subnoleggi where note = 'Sub-noleggio di prova') then
    raise exception 'I sub-noleggi di prova ci sono già. Per rifarli esegui prima rimuovi_lavori_prova.sql e lavori_prova.sql';
  end if;
  if not exists (select 1 from public.lavori where note = 'Lavoro di prova') then
    raise exception 'Mancano i lavori di prova: esegui prima magazzino_prova.sql e lavori_prova.sql';
  end if;
  if not exists (select 1 from pg_proc where proname = 'cambia_stato_subnoleggio') then
    raise exception 'Esegui prima la migrazione 0007_subnoleggi.sql';
  end if;

  perform setseed(0.7777);   -- stessi dati a ogni esecuzione

  -- "Creato da": il primo utente attivo, se c'è
  select id into v_utente from public.profili where attivo order by created_at limit 1;

  select array_agg(id order by ragione_sociale) into v_fornitori
  from public.anagrafiche where note = 'Cliente di prova' and is_fornitore;
  if v_fornitori is null then
    raise exception 'Mancano i fornitori di prova (lavori_prova.sql)';
  end if;

  -- Articoli a catalogo usati nelle righe
  create temporary table art_prova on commit drop as
    select distinct on (nome) id, nome from public.articoli
    where note = 'Articolo di prova'
      and nome in ('Line array attivo', 'Monitor da palco 12"', 'Radiomicrofono ad archetto',
                   'Cassa attiva 12"', 'Microfono dinamico voce', 'Cavo XLR microfonico – 10 m')
    order by nome, created_at;

  -- Materiale che non abbiamo: righe libere
  create temporary table libere_prova (descrizione text, quantita integer) on commit drop;
  insert into libere_prova values
    ('Ledwall 3×2 m P3.9',               1),
    ('Gruppo elettrogeno 60 kVA',         1),
    ('Truss quadra 29 cm – 3 m',          8),
    ('Ledwall 4×3 m P2.9',                1),
    ('Proiettore laser 12.000 lumen',     1),
    ('Pedana modulare 2×1 m',             6),
    ('Macchina del fumo pesante',         1),
    ('Subwoofer doppio 18"',              2);

  -- 12 lavori passati chiusi, preferendo quelli più grandi (hanno un preventivo)
  select array_agg(id) into v_passati from (
    select l.id from public.lavori l
    where l.note = 'Lavoro di prova' and l.stato = 'chiuso'
      and exists (select 1 from public.preventivi p where p.lavoro_id = l.id and p.stato = 'accettato')
    order by random() limit 12
  ) t;
  -- i prossimi 2 lavori confermati
  select array_agg(id order by data_uscita) into v_futuri from (
    select l.id, l.data_uscita from public.lavori l
    where l.note = 'Lavoro di prova' and l.stato = 'confermato' and l.data_uscita > now()
    order by l.data_uscita limit 2
  ) t;

  -- -------------------------------------------------------------------
  -- Riconsegnati, collegati ai lavori passati
  -- -------------------------------------------------------------------
  for i in 1 .. coalesce(array_length(v_passati, 1), 0) loop
    select * into v_lavoro from public.lavori where id = v_passati[i];
    v_fornitore := v_fornitori[1 + floor(random() * array_length(v_fornitori, 1))::int];

    insert into public.subnoleggi
      (fornitore_id, lavoro_id, data_ritiro, data_riconsegna, costo_eur, note, created_by)
    values (
      v_fornitore, v_lavoro.id,
      v_lavoro.data_uscita - interval '3 hours',
      v_lavoro.data_rientro_prevista + interval '3 hours',
      case when i = 5 then null else round((80 + random() * 520) / 10) * 10 end,
      'Sub-noleggio di prova', v_utente
    ) returning id into v_sub;

    -- una riga libera, e una volta su due anche un articolo a catalogo
    insert into public.subnoleggio_righe (subnoleggio_id, descrizione, quantita)
    select v_sub, descrizione, quantita from libere_prova order by random() limit 1;
    if random() < 0.5 then
      insert into public.subnoleggio_righe (subnoleggio_id, articolo_id, quantita)
      select v_sub, id, 1 + floor(random() * 3)::int from art_prova order by random() limit 1;
    end if;

    update public.subnoleggi
       set stato = 'riconsegnato',
           ritirato_at = data_ritiro,
           riconsegnato_at = data_riconsegna - interval '1 hour'
     where id = v_sub;
  end loop;

  -- -------------------------------------------------------------------
  -- Ritirato e in ritardo: doveva tornare ieri (senza lavoro)
  -- -------------------------------------------------------------------
  insert into public.subnoleggi
    (fornitore_id, data_ritiro, data_riconsegna, costo_eur, note, created_by)
  values (v_fornitori[1], date_trunc('hour', now()) - interval '4 days',
          date_trunc('hour', now()) - interval '1 day', 180, 'Sub-noleggio di prova', v_utente)
  returning id into v_sub;
  insert into public.subnoleggio_righe (subnoleggio_id, descrizione, quantita)
  values (v_sub, 'Gruppo elettrogeno 60 kVA', 1);
  update public.subnoleggi set stato = 'ritirato', ritirato_at = data_ritiro where id = v_sub;

  -- -------------------------------------------------------------------
  -- Ritirato in corso, senza lavoro: pezzi in più per tutti fino a dopodomani
  -- -------------------------------------------------------------------
  insert into public.subnoleggi
    (fornitore_id, data_ritiro, data_riconsegna, costo_eur, note, created_by)
  values (v_fornitori[array_length(v_fornitori, 1)], date_trunc('hour', now()) - interval '1 day',
          date_trunc('hour', now()) + interval '2 days', 240, 'Sub-noleggio di prova', v_utente)
  returning id into v_sub;
  insert into public.subnoleggio_righe (subnoleggio_id, articolo_id, quantita)
  select v_sub, id, case when nome like 'Cavo%' then 10 else 2 end
  from art_prova where nome in ('Radiomicrofono ad archetto', 'Cavo XLR microfonico – 10 m');
  update public.subnoleggi set stato = 'ritirato', ritirato_at = data_ritiro where id = v_sub;

  -- -------------------------------------------------------------------
  -- Prenotati per i prossimi lavori confermati
  -- -------------------------------------------------------------------
  for i in 1 .. coalesce(array_length(v_futuri, 1), 0) loop
    select * into v_lavoro from public.lavori where id = v_futuri[i];
    insert into public.subnoleggi
      (fornitore_id, lavoro_id, data_ritiro, data_riconsegna, costo_eur, note, created_by)
    values (v_fornitori[1 + (i % array_length(v_fornitori, 1))], v_lavoro.id,
            v_lavoro.data_uscita - interval '2 hours', v_lavoro.data_rientro_prevista + interval '2 hours',
            case when i = 1 then 350 end, 'Sub-noleggio di prova', v_utente)
    returning id into v_sub;
    -- materiale a catalogo già nel lavoro (così si vede "di cui N sub-noleggiati")
    v_n := 0;
    for r in
      select lr.articolo_id, least(lr.quantita, 2) as q
      from public.lavoro_righe lr
      where lr.lavoro_id = v_lavoro.id
      order by lr.quantita desc limit 1
    loop
      insert into public.subnoleggio_righe (subnoleggio_id, articolo_id, quantita)
      values (v_sub, r.articolo_id, r.q);
      v_n := v_n + 1;
    end loop;
    insert into public.subnoleggio_righe (subnoleggio_id, descrizione, quantita)
    values (v_sub, case when i = 1 then 'Ledwall 4×3 m P2.9' else 'Truss quadra 29 cm – 3 m' end,
            case when i = 1 then 1 else 6 end);
  end loop;

  -- -------------------------------------------------------------------
  -- Prenotato senza lavoro, tra 10 giorni; e uno annullato
  -- -------------------------------------------------------------------
  insert into public.subnoleggi
    (fornitore_id, data_ritiro, data_riconsegna, costo_eur, note, created_by)
  values (v_fornitori[1], (current_date + 10 + time '09:00') at time zone 'Europe/Rome',
          (current_date + 13 + time '18:00') at time zone 'Europe/Rome', 120, 'Sub-noleggio di prova', v_utente)
  returning id into v_sub;
  insert into public.subnoleggio_righe (subnoleggio_id, articolo_id, quantita)
  select v_sub, id, 4 from art_prova where nome = 'Monitor da palco 12"';

  insert into public.subnoleggi
    (fornitore_id, data_ritiro, data_riconsegna, costo_eur, note, created_by)
  values (v_fornitori[array_length(v_fornitori, 1)], (current_date + 5 + time '09:00') at time zone 'Europe/Rome',
          (current_date + 7 + time '18:00') at time zone 'Europe/Rome', 90, 'Sub-noleggio di prova', v_utente)
  returning id into v_sub;
  insert into public.subnoleggio_righe (subnoleggio_id, descrizione, quantita)
  values (v_sub, 'Macchina del fumo pesante', 1);
  update public.subnoleggi set stato = 'annullato' where id = v_sub;
end;
$$;

commit;

-- Riepilogo
select stato, count(*) as sub_noleggi, sum(costo_eur) as costo_eur
from public.subnoleggi where note = 'Sub-noleggio di prova'
group by stato order by stato;
