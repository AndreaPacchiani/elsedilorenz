-- =====================================================================
--  FURGONI E SQUADRE DI PROVA (step 10)
--  File: supabase/dati_prova/squadre_prova.sql
--
--  Crea dati FITTIZI per provare dipendenti, squadre, compensi e furgoni:
--    - 4 furgoni di prova con le scadenze: un'assicurazione già scaduta,
--      una revisione tra 12 giorni (la dashboard le segnala), gli altri a
--      posto; uno è anche "non più in uso";
--    - i furgoni sui lavori di prova dei prossimi 30 giorni e di quelli
--      fuori adesso, con l'autista preso dalla squadra;
--    - se hai già creato dei DIPENDENTI dall'app (Altro › Dipendenti):
--      le squadre dei lavori di prova degli ultimi 60 giorni e dei
--      prossimi 30, con mansione e compenso; i lavori più vecchi di 20
--      giorni risultano pagati.
--
--  COME SI USA
--  Supabase → SQL Editor → "New query" → incolla TUTTO il file → "Run".
--  Prima: tutte le migrazioni (fino alla 0009), magazzino_prova.sql e
--  lavori_prova.sql. Meglio creare prima 2-3 dipendenti dall'app: se li
--  crei dopo, rilancia questo file e aggiunge solo le squadre.
--  Se furgoni e squadre di prova ci sono già, si ferma e non tocca nulla.
--
--  PER TOGLIERLI: supabase/dati_prova/rimuovi_squadre_prova.sql
--  Riconoscibili dalle note "Furgone di prova" e "Assegnazione di prova".
--  (Togliendo i lavori di prova spariscono anche le loro squadre.)
-- =====================================================================

begin;

do $$
declare
  v_furgoni     uuid[];
  v_dipendenti  uuid[];
  v_lavoro      record;
  v_n           integer;
  v_scelti      uuid[];
  v_mansioni    text[] := array['Fonico', 'Luci', 'Facchino', 'Video', 'Tecnico', 'Autista'];
  v_compenso    numeric;
  v_fatti_furgoni boolean;
  v_fatte_squadre boolean;
  i             integer;
begin
  if to_regclass('public.furgoni') is null then
    raise exception 'Esegui prima la migrazione 0009_dipendenti_furgoni.sql';
  end if;
  if not exists (select 1 from public.lavori where note = 'Lavoro di prova') then
    raise exception 'Mancano i lavori di prova: esegui prima magazzino_prova.sql e lavori_prova.sql';
  end if;

  v_fatti_furgoni := exists (select 1 from public.furgoni where note = 'Furgone di prova');
  v_fatte_squadre := exists (select 1 from public.assegnazioni where note = 'Assegnazione di prova');
  select array_agg(id order by nome) into v_dipendenti
  from public.profili where attivo and ruolo = 'tecnico';

  if v_fatti_furgoni and (v_fatte_squadre or v_dipendenti is null) then
    raise exception 'Furgoni e squadre di prova ci sono già. Per rifarli esegui prima rimuovi_squadre_prova.sql';
  end if;

  perform setseed(0.4242);   -- stessi dati a ogni esecuzione

  -- -------------------------------------------------------------------
  -- Furgoni
  -- -------------------------------------------------------------------
  if not v_fatti_furgoni then
    insert into public.furgoni (nome, targa, scadenza_assicurazione, scadenza_revisione, scadenza_bollo, archiviato_at, note)
    values
      ('Ducato maxi',        'FX482KM', current_date + 140, current_date + 12,  current_date + 200, null, 'Furgone di prova'),
      ('Daily 35 sponda',    'GB915TR', current_date - 3,   current_date + 300, current_date + 75,  null, 'Furgone di prova'),
      ('Transit furgonato',  'EZ207LP', current_date + 220, current_date + 410, current_date + 160, null, 'Furgone di prova'),
      ('Vecchio Master',     'DM338AA', current_date - 90,  current_date - 60,  current_date - 30,  now() - interval '2 months', 'Furgone di prova');

    select array_agg(id order by nome) into v_furgoni
    from public.furgoni where note = 'Furgone di prova' and archiviato_at is null;

    -- Sui lavori fuori adesso e su quelli che escono nei prossimi 30 giorni
    i := 0;
    for v_lavoro in
      select l.id from public.lavori l
      where l.note = 'Lavoro di prova'
        and (l.stato = 'fuori' or (l.stato in ('confermato', 'opzione') and l.data_uscita between now() and now() + interval '30 days'))
      order by l.data_uscita
    loop
      i := i + 1;
      insert into public.lavoro_furgoni (lavoro_id, furgone_id)
      values (v_lavoro.id, v_furgoni[1 + (i % array_length(v_furgoni, 1))])
      on conflict do nothing;
      -- i lavori più grandi ne usano due
      if i % 3 = 0 then
        insert into public.lavoro_furgoni (lavoro_id, furgone_id)
        values (v_lavoro.id, v_furgoni[1 + ((i + 1) % array_length(v_furgoni, 1))])
        on conflict do nothing;
      end if;
    end loop;
  end if;

  -- -------------------------------------------------------------------
  -- Squadre e compensi (solo se ci sono dipendenti)
  -- -------------------------------------------------------------------
  if v_dipendenti is null then
    raise notice 'Nessun dipendente: furgoni creati. Crea i dipendenti dall''app (Altro › Dipendenti) e rilancia questo file per le squadre.';
  elsif not v_fatte_squadre then
    for v_lavoro in
      select l.id, l.stato, l.data_rientro_prevista from public.lavori l
      where l.note = 'Lavoro di prova'
        and l.stato <> 'annullato'
        and l.data_uscita between now() - interval '60 days' and now() + interval '30 days'
      order by l.data_uscita
    loop
      v_n := least(array_length(v_dipendenti, 1), 1 + floor(random() * 3)::int);
      select array_agg(x) into v_scelti
      from (select x from unnest(v_dipendenti) as x order by random() limit v_n) s;
      foreach i in array array(select generate_series(1, v_n)) loop
        v_compenso := (array[80, 100, 120, 150, 180, 200])[1 + floor(random() * 6)::int];
        insert into public.assegnazioni (lavoro_id, profilo_id, mansione, compenso_eur, pagato_at, note)
        values (
          v_lavoro.id,
          v_scelti[i],
          v_mansioni[1 + floor(random() * array_length(v_mansioni, 1))::int],
          v_compenso,
          case when v_lavoro.stato in ('rientrato', 'chiuso') and v_lavoro.data_rientro_prevista < now() - interval '20 days'
               then v_lavoro.data_rientro_prevista + interval '7 days' end,
          'Assegnazione di prova'
        )
        on conflict do nothing;
      end loop;
    end loop;

    -- L'autista dei furgoni di prova è uno della squadra del lavoro
    update public.lavoro_furgoni lf
    set autista_id = (select a.profilo_id from public.assegnazioni a
                      where a.lavoro_id = lf.lavoro_id
                      order by random() limit 1)
    where lf.autista_id is null
      and lf.furgone_id in (select id from public.furgoni where note = 'Furgone di prova');
  end if;
end;
$$;

commit;

select
  (select count(*) from public.furgoni where note = 'Furgone di prova')           as furgoni_di_prova,
  (select count(*) from public.lavoro_furgoni lf join public.furgoni f on f.id = lf.furgone_id
    where f.note = 'Furgone di prova')                                            as furgoni_sui_lavori,
  (select count(*) from public.assegnazioni where note = 'Assegnazione di prova') as assegnazioni_di_prova;
