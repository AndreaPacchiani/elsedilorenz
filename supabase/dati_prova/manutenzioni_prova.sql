-- =====================================================================
--  RIPARAZIONI DI PROVA (step 5: manutenzione)
--  File: supabase/dati_prova/manutenzioni_prova.sql
--
--  Il magazzino di prova ha già 2 pezzi in manutenzione (uno Sharpy e
--  un SM58). Questo script aggiunge, sul materiale di prova:
--    - 3 cavi XLR 10 m guasti (a quantità), rientrati da un lavoro passato
--    - un radiomicrofono "in riparazione" dal Laboratorio ElettroRiparazioni
--    - alcune riparazioni già chiuse negli ultimi mesi, con i costi
--
--  COME SI USA
--  Supabase → SQL Editor → "New query" → incolla TUTTO il file → "Run".
--  Prima: migrazioni fino a 0005, magazzino_prova.sql e lavori_prova.sql.
--  Per toglierle: rimuovi_magazzino_prova.sql (toglie tutto il materiale
--  di prova, con le sue riparazioni).
-- =====================================================================

begin;

do $$
declare
  v_art      uuid;
  v_pezzo    uuid;
  v_codice   text;
  v_lab      uuid;
  v_lavoro   uuid;
  v_id       uuid;
  r          record;
begin
  if exists (select 1 from public.manutenzioni where note = 'Riparazione di prova') then
    raise exception 'Le riparazioni di prova ci sono già';
  end if;
  if not exists (select 1 from public.articoli where note = 'Articolo di prova') then
    raise exception 'Manca il magazzino di prova: esegui prima magazzino_prova.sql';
  end if;

  -- Laboratorio esterno (dai fornitori di prova, se ci sono)
  select id into v_lab from public.anagrafiche
  where ragione_sociale = 'Laboratorio ElettroRiparazioni' and is_fornitore
  limit 1;

  -- Un lavoro di prova già passato, da cui il materiale è rientrato rotto
  select id into v_lavoro from public.lavori
  where note = 'Lavoro di prova' and stato = 'chiuso' and data_rientro_prevista < now()
  order by data_rientro_prevista desc limit 1;

  -- 1. Tre cavi XLR 10 m guasti (articolo a quantità), da sistemare in casa
  select id into v_art from public.articoli
  where note = 'Articolo di prova' and nome = 'Cavo XLR microfonico – 10 m';
  insert into public.manutenzioni
    (articolo_id, quantita, lavoro_id, problema, segnalato_at, riparatore_tipo, riparatore_nome, note)
  values
    (v_art, 3, v_lavoro, 'Connettori XLR maschio rotti, uno gracchia', now() - interval '4 days',
     'interno', 'Officina interna', 'Riparazione di prova')
  returning id into v_id;
  insert into public.movimenti (tipo, articolo_id, quantita, lavoro_id, manutenzione_id, note, created_at)
  values ('guasto', v_art, 3, v_lavoro, v_id, 'Connettori XLR maschio rotti, uno gracchia', now() - interval '4 days');

  -- 2. Un radiomicrofono dal laboratorio esterno, già consegnato
  select p.id, p.articolo_id, p.codice into v_pezzo, v_art, v_codice
  from public.pezzi p join public.articoli a on a.id = p.articolo_id
  where a.note = 'Articolo di prova' and a.modello = 'QLXD24/Beta58' and p.stato = 'disponibile'
  order by p.codice desc limit 1;
  update public.pezzi set stato = 'manutenzione' where id = v_pezzo;
  insert into public.manutenzioni
    (articolo_id, pezzo_id, problema, segnalato_at, stato, riparatore_tipo, riparatore_nome, laboratorio_id, note)
  values
    (v_art, v_pezzo, 'Il trasmettitore si spegne da solo dopo pochi minuti', now() - interval '12 days',
     'in_riparazione', 'esterno', case when v_lab is null then 'Laboratorio ElettroRiparazioni' end, v_lab,
     'Riparazione di prova')
  returning id into v_id;
  insert into public.movimenti (tipo, articolo_id, pezzo_id, manutenzione_id, note, created_at)
  values ('guasto', v_art, v_pezzo, v_id, 'Il trasmettitore si spegne da solo dopo pochi minuti', now() - interval '12 days');

  -- 3. Riparazioni già chiuse (il pezzo è di nuovo disponibile)
  for r in
    select * from (values
      ('NX 12-SMA',     'Woofer che vibra ad alto volume',     70, 'esterno', 'riparato',       180.00),
      ('SM58',          'Cavo interno staccato',               55, 'interno', 'riparato',         0.00),
      ('HDL 20-A',      'Spia protect accesa all''avvio',       40, 'esterno', 'nessun_guasto',   45.00),
      ('Ultimo Sharpy', 'Motore pan rumoroso',                 25, 'esterno', 'riparato',       320.00),
      ('K12.2',         'Manopola del volume rotta',           15, 'interno', 'riparato',        12.50)
    ) as t(modello, problema, giorni, tipo, esito, costo)
  loop
    select p.id, p.articolo_id into v_pezzo, v_art
    from public.pezzi p join public.articoli a on a.id = p.articolo_id
    where a.note = 'Articolo di prova' and a.modello = r.modello and p.stato = 'disponibile'
    order by p.codice limit 1;
    continue when v_pezzo is null;

    insert into public.manutenzioni
      (articolo_id, pezzo_id, problema, segnalato_at, stato, riparatore_tipo, riparatore_nome,
       laboratorio_id, costo_eur, esito, chiuso_at, note)
    values
      (v_art, v_pezzo, r.problema, now() - make_interval(days => r.giorni), 'chiusa',
       r.tipo::public.tipo_riparatore,
       case when r.tipo = 'interno' then 'Officina interna'
            when v_lab is null then 'Laboratorio ElettroRiparazioni' end,
       case when r.tipo = 'esterno' then v_lab end,
       r.costo, r.esito::public.esito_manutenzione, now() - make_interval(days => r.giorni - 9),
       'Riparazione di prova')
    returning id into v_id;

    insert into public.movimenti (tipo, articolo_id, pezzo_id, manutenzione_id, note, created_at) values
      ('guasto',   v_art, v_pezzo, v_id, r.problema, now() - make_interval(days => r.giorni)),
      ('riparato', v_art, v_pezzo, v_id,
       case when r.esito = 'riparato' then 'Riparato' else 'Nessun guasto trovato' end,
       now() - make_interval(days => r.giorni - 9));
  end loop;
end;
$$;

commit;

-- Riepilogo: la lista "Da riparare"
select a.nome as articolo, coalesce(p.codice, m.quantita || ' pezzi') as cosa, m.stato,
       m.riparatore_tipo as chi, coalesce(l.ragione_sociale, m.riparatore_nome) as riparatore, m.problema
from public.manutenzioni m
join public.articoli a on a.id = m.articolo_id
left join public.pezzi p on p.id = m.pezzo_id
left join public.anagrafiche l on l.id = m.laboratorio_id
where m.stato <> 'chiusa'
order by m.segnalato_at;
