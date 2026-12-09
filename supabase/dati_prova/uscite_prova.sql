-- =====================================================================
--  USCITE E RIENTRI DI PROVA (step 6)
--  File: supabase/dati_prova/uscite_prova.sql
--
--  Crea tre lavori FITTIZI con il materiale davvero caricato, per provare
--  le schermate di carico e rientro:
--    - "Fiera in corso (prova)"        fuori, rientro tra 2 giorni:
--                                       prova il controllo rientro
--    - "Concerto in ritardo (prova)"   fuori, doveva rientrare ieri: metà
--                                       già rientrata, un monitor danneggiato
--    - "Matrimonio con mancanti (prova)" rientrato, mancano un microfono e
--                                       2 cavi: rossi sulla scheda del lavoro
--
--  Usa le stesse funzioni dell'app (0006), a nome del primo responsabile attivo:
--  lo storico e i verbali sono quelli veri.
--
--  COME SI USA
--  Supabase → SQL Editor → "New query" → incolla TUTTO il file → "Run".
--  Prima: migrazioni fino a 0006, magazzino_prova.sql e lavori_prova.sql.
--  Per toglierli: rimuovi_lavori_prova.sql (riporta in magazzino anche il
--  materiale uscito).
-- =====================================================================

begin;

do $$
declare
  v_utente  uuid;
  v_cliente uuid;
  v_a       uuid;
  v_b       uuid;
  v_c       uuid;
  v_id      uuid;
  r         record;
  v_n       integer := 0;
begin
  if exists (select 1 from public.lavori where note = 'Lavoro di prova' and nome like '%(prova)') then
    raise exception 'Le uscite di prova ci sono già. Per rifarle esegui prima rimuovi_lavori_prova.sql e lavori_prova.sql';
  end if;
  if not exists (select 1 from public.articoli where note = 'Articolo di prova') then
    raise exception 'Manca il magazzino di prova: esegui prima magazzino_prova.sql';
  end if;

  -- Le funzioni dell'app vogliono un utente attivo: si usa il primo
  -- (un responsabile, se ci sono i ruoli dello step 10)
  select id into v_utente from public.profili where attivo order by (ruolo = 'admin') desc, created_at limit 1;
  if v_utente is null then
    raise exception 'Nessun utente attivo: crea prima il tuo utente (README, punto 2.4)';
  end if;
  perform set_config('request.jwt.claim.sub', v_utente::text, true);

  select id into v_cliente from public.anagrafiche where note = 'Cliente di prova' and is_cliente order by ragione_sociale limit 1;

  -- Tre lavori, il materiale e il carico completo
  insert into public.lavori (nome, cliente_id, luogo, data_uscita, data_rientro_prevista, data_evento, stato, note)
  values ('Fiera in corso (prova)', v_cliente, 'Quartiere fieristico',
          date_trunc('hour', now()) - interval '2 days', date_trunc('hour', now()) + interval '2 days',
          current_date - 1, 'confermato', 'Lavoro di prova')
  returning id into v_a;
  insert into public.lavori (nome, cliente_id, luogo, data_uscita, data_rientro_prevista, data_evento, stato, note)
  values ('Concerto in ritardo (prova)', v_cliente, 'Arena estiva',
          date_trunc('hour', now()) - interval '4 days', date_trunc('hour', now()) - interval '1 day',
          current_date - 3, 'confermato', 'Lavoro di prova')
  returning id into v_b;
  insert into public.lavori (nome, cliente_id, luogo, data_uscita, data_rientro_prevista, data_evento, stato, note)
  values ('Matrimonio con mancanti (prova)', v_cliente, 'Villa Le Querce',
          date_trunc('hour', now()) - interval '6 days', date_trunc('hour', now()) - interval '3 days',
          current_date - 5, 'confermato', 'Lavoro di prova')
  returning id into v_c;

  for r in
    select * from (values
      (v_a, 'Line array attivo',              4), (v_a, 'Microfono dinamico voce',       3),
      (v_a, 'Cavo XLR microfonico – 10 m',   12), (v_a, 'Cavo DMX 3 pin – 5 m',          8),
      (v_b, 'Monitor da palco 12"',           4), (v_b, 'Radiomicrofono ad archetto',    2),
      (v_b, 'Cavo XLR microfonico – 5 m',    10),
      (v_c, 'Cassa attiva 12"',               2), (v_c, 'Microfono dinamico strumento',  3),
      (v_c, 'Cavo XLR microfonico – 3 m',     8)
    ) as t(lavoro, nome, quantita)
  loop
    insert into public.lavoro_righe (lavoro_id, articolo_id, quantita, note)
    select r.lavoro, a.id, r.quantita, null
    from public.articoli a where a.note = 'Articolo di prova' and a.nome = r.nome;
  end loop;

  foreach v_id in array array[v_a, v_b, v_c] loop
    perform public.carica_tutto(v_id);
    perform public.conferma_uscita(v_id);
  end loop;

  -- Concerto: 3 monitor rientrati, il quarto danneggiato, i radiomicrofoni ancora fuori
  for r in
    select lp.pezzo_id, row_number() over (order by p.codice) as n
    from public.lavoro_pezzi lp
    join public.pezzi p on p.id = lp.pezzo_id
    join public.articoli a on a.id = lp.articolo_id
    where lp.lavoro_id = v_b and a.nome = 'Monitor da palco 12"'
  loop
    if r.n <= 3 then
      perform public.rientra_pezzo(v_b, r.pezzo_id);
    elsif r.n = 4 then
      perform public.segnala_danno_rientro(v_b, 'Cono del woofer strappato', r.pezzo_id);
    end if;
  end loop;
  perform public.rientra_quantita(v_b, a.id, 6)
  from public.articoli a where a.note = 'Articolo di prova' and a.nome = 'Cavo XLR microfonico – 5 m';

  -- Matrimonio: tutto rientrato tranne un microfono e 2 cavi, poi chiuso
  for r in
    select lp.pezzo_id
    from public.lavoro_pezzi lp join public.pezzi p on p.id = lp.pezzo_id
    where lp.lavoro_id = v_c
    order by p.codice
  loop
    v_n := v_n + 1;
    if v_n < 5 then
      perform public.rientra_pezzo(v_c, r.pezzo_id);
    end if;
  end loop;
  perform public.rientra_quantita(v_c, a.id, 6)
  from public.articoli a where a.note = 'Articolo di prova' and a.nome = 'Cavo XLR microfonico – 3 m';
  perform public.chiudi_rientro(v_c, false);

  perform set_config('request.jwt.claim.sub', '', true);
end;
$$;

commit;

-- Riepilogo: i tre lavori e il loro materiale
select l.numero, l.nome, l.stato,
       (select count(*) from public.lavoro_pezzi lp where lp.lavoro_id = l.id) as pezzi_usciti,
       (select count(*) from public.lavoro_pezzi lp where lp.lavoro_id = l.id and lp.stato in ('rientrato_ok', 'rientrato_danneggiato')) as pezzi_rientrati,
       (select count(*) from public.lavoro_pezzi lp where lp.lavoro_id = l.id and lp.stato = 'mancante')
         + (select coalesce(sum(qta_mancante), 0) from public.lavoro_righe lr where lr.lavoro_id = l.id) as mancanti
from public.lavori l
where l.note = 'Lavoro di prova' and l.nome like '%(prova)'
order by l.data_uscita;
