-- =====================================================================
--  LAVORI DI PROVA
--  File: supabase/dati_prova/lavori_prova.sql
--
--  Crea clienti e fornitori FITTIZI e circa 90 lavori distribuiti negli
--  ultimi 14 mesi e nei prossimi 2 (più eventi d'estate e a dicembre),
--  con il materiale preso dal magazzino di prova e i preventivi.
--  Servono per provare lavori, preventivi e statistiche.
--
--  COME SI USA
--  Supabase → SQL Editor → "New query" → incolla TUTTO il file → "Run".
--  Prima devono essere stati eseguiti:
--    - tutte le migrazioni (supabase/migrations, dalla 0001 alla 0009)
--    - supabase/dati_prova/magazzino_prova.sql
--
--  PER TOGLIERLI: supabase/dati_prova/rimuovi_lavori_prova.sql
--  (riconoscibili dalla nota "Lavoro di prova" / "Cliente di prova").
--  Nomi di clienti, luoghi e persone sono inventati.
-- =====================================================================

begin;

do $$
declare
  v_clienti    uuid[];
  v_coeff      numeric[];
  v_extra      numeric;
  v_iva        numeric;
  r            record;
  v_lavoro     uuid;
  v_prev       uuid;
  v_giorni     integer;
  v_coeffic    numeric;
  v_listino    numeric;
  v_stato      public.stato_lavoro;
  v_stato_p    public.stato_preventivo;
  v_n_righe    integer;
  v_nome       text;
  v_cliente    uuid;
  i            integer;
  v_data       date;
  v_mese       integer;
begin
  if exists (select 1 from public.lavori where note = 'Lavoro di prova') then
    raise exception 'I lavori di prova sono già stati caricati. Per ricaricarli esegui prima rimuovi_lavori_prova.sql';
  end if;
  if not exists (select 1 from public.articoli where note = 'Articolo di prova') then
    raise exception 'Carica prima il magazzino di prova (magazzino_prova.sql)';
  end if;

  perform setseed(0.4242);   -- stessi dati a ogni esecuzione

  select coefficienti, coeff_giorno_extra, iva_percentuale
    into v_coeff, v_extra, v_iva
  from public.impostazioni where id = 1;

  -- -------------------------------------------------------------------
  -- Clienti e fornitori (inventati)
  -- -------------------------------------------------------------------
  insert into public.anagrafiche
    (ragione_sociale, is_cliente, is_fornitore, referente, telefono, email, partita_iva, indirizzo, note)
  values
    ('Eventi Aurora srl',                 true,  false, 'Giulia Ferri',     '+39 333 100 2001', 'info@eventiaurora.example',     '01234560011', 'Via dei Tigli 12, Bologna',        'Cliente di prova'),
    ('Pro Loco Valle Serena',             true,  false, 'Marco Testa',      '+39 333 100 2002', 'proloco@valleserena.example',   null,          'Piazza Grande 1, Valle Serena',    'Cliente di prova'),
    ('Comune di Montefiorito',            true,  false, 'Ufficio Cultura',  '+39 0541 100 203', 'cultura@montefiorito.example',  '00123450401', 'Piazza Municipio 1, Montefiorito', 'Cliente di prova'),
    ('Hotel Belvedere sul Lago',          true,  false, 'Sara Galli',       '+39 333 100 2004', 'eventi@belvederelago.example',  '02345670122', 'Lungolago 8, Riva Chiara',         'Cliente di prova'),
    ('Associazione Musica Insieme',       true,  false, 'Paolo Neri',       '+39 333 100 2005', 'musicainsieme@example.org',     null,          'Via Verdi 3, Cesenatico',          'Cliente di prova'),
    ('Teatro Nuovo Arcobaleno',           true,  false, 'Elena Moretti',    '+39 0544 100 206', 'tecnica@teatroarcobaleno.example', '03456780393', 'Corso Italia 55, Ravenna',      'Cliente di prova'),
    ('Wedding Dream di Laura Conti',      true,  false, 'Laura Conti',      '+39 333 100 2007', 'laura@weddingdream.example',    '04567890404', 'Via delle Rose 9, Rimini',         'Cliente di prova'),
    ('Techno Corp Italia spa',            true,  false, 'Andrea Villa',     '+39 02 100 2008',  'eventi@technocorp.example',     '05678900155', 'Viale Industria 100, Milano',      'Cliente di prova'),
    ('Discoteca Luna Rossa',              true,  false, 'Davide Rinaldi',   '+39 333 100 2009', 'booking@lunarossa.example',     '06789010402', 'Via del Mare 77, Riccione',        'Cliente di prova'),
    ('Parrocchia San Michele',            true,  false, 'Don Luca',         '+39 333 100 2010', null,                            null,          'Via Chiesa 2, Borgo Alto',         'Cliente di prova'),
    ('Fiera del Gusto (Agenzia Sapori)',  true,  false, 'Chiara Bassi',     '+39 333 100 2011', 'fiera@agenziasapori.example',   '07890120371', 'Via Emilia 400, Forlì',            'Cliente di prova'),
    ('Scuola di Danza Passi Leggeri',     true,  false, 'Marta Fabbri',     '+39 333 100 2012', 'passileggeri@example.org',      null,          'Via Mazzini 21, Faenza',           'Cliente di prova'),
    ('Band "I Fuori Orario"',             true,  false, 'Simone Gatti',     '+39 333 100 2013', 'fuoriorario.band@example.org',  null,          null,                               'Cliente di prova'),
    ('Golden Events & Congress',          true,  false, 'Roberta Leone',    '+39 051 100 2014', 'ops@goldenevents.example',      '08901230378', 'Via Stalingrado 30, Bologna',      'Cliente di prova'),
    ('Service Luci Adriatico',            true,  true,  'Fabio Marchi',     '+39 333 100 2015', 'noleggi@luciadriatico.example', '09012340419', 'Zona Artigianale 5, Pesaro',       'Cliente di prova'),
    ('Laboratorio ElettroRiparazioni',    false, true,  'Gino Pace',        '+39 333 100 2016', 'assistenza@elettroriparazioni.example', '01112220401', 'Via Officine 4, Cesena',  'Cliente di prova'),
    ('Rental Video Pro srl',              false, true,  'Nadia Serra',      '+39 333 100 2017', 'rental@videopro.example',       '02223330158', 'Via Monti 12, Milano',             'Cliente di prova');

  select array_agg(id order by ragione_sociale) into v_clienti
  from public.anagrafiche where note = 'Cliente di prova' and is_cliente;

  -- -------------------------------------------------------------------
  -- Date degli eventi: da 14 mesi fa a 2 mesi da oggi, con stagionalità
  -- (probabilità di tenere la data in base al mese)
  -- -------------------------------------------------------------------
  create temporary table date_prova (d date) on commit drop;
  while (select count(*) from date_prova) < 92 loop
    v_data := current_date - 425 + floor(random() * 485)::int;
    v_mese := extract(month from v_data);
    if random() < (array[0.25,0.25,0.35,0.5,0.75,0.95,1.0,0.95,0.8,0.5,0.35,0.9])[v_mese] then
      insert into date_prova values (v_data);
    end if;
  end loop;

  -- -------------------------------------------------------------------
  -- Lavori, materiale e preventivi (in ordine di data: numeri progressivi)
  -- -------------------------------------------------------------------
  for r in select d, row_number() over (order by d) as n from date_prova order by d loop
    i := r.n;
    v_giorni := 1 + floor(random() ^ 2 * 4)::int;                     -- quasi sempre 1-2 giorni
    v_cliente := v_clienti[1 + floor(random() * array_length(v_clienti, 1))::int];

    v_nome := (array[
      'Concerto in piazza', 'Matrimonio', 'Convention aziendale', 'Festa patronale', 'Sagra',
      'Spettacolo teatrale', 'DJ set', 'Presentazione prodotto', 'Saggio di danza', 'Festa privata',
      'Cena di gala', 'Congresso', 'Live band', 'Fiera', 'Evento sportivo'
    ])[1 + floor(random() * 15)::int];
    if extract(month from r.d) = 12 and random() < 0.5 then v_nome := 'Festa di Natale'; end if;
    if extract(month from r.d) = 12 and extract(day from r.d) >= 28 then v_nome := 'Capodanno'; end if;

    if r.d < current_date then
      v_stato := case when random() < 0.08 then 'annullato' else 'chiuso' end;
    else
      v_stato := case when random() < 0.35 then 'opzione' else 'confermato' end;
    end if;

    insert into public.lavori (
      nome, cliente_id, luogo, referente, referente_telefono,
      data_uscita, data_evento, data_evento_fine, data_rientro_prevista, stato, note
    ) values (
      v_nome,
      v_cliente,
      (array['Piazza del Popolo', 'Palazzetto dello Sport', 'Villa Le Querce', 'Teatro comunale',
             'Spiaggia 42', 'Centro congressi', 'Parco della Rocca', 'Agriturismo Il Poggio',
             'Capannone fiera', 'Sala polivalente'])[1 + floor(random() * 10)::int],
      (array['Luca', 'Anna', 'Matteo', 'Francesca', 'Stefano', 'Valentina'])[1 + floor(random() * 6)::int],
      '+39 333 200 ' || lpad((1000 + i)::text, 4, '0'),
      ((r.d - 1) + time '09:00') at time zone 'Europe/Rome',
      r.d,
      case when v_giorni > 1 then r.d + (v_giorni - 1) end,
      ((r.d + v_giorni) + time '12:00') at time zone 'Europe/Rome',
      v_stato,
      'Lavoro di prova'
    ) returning id into v_lavoro;

    -- Materiale: un pacchetto di 4-14 articoli diversi
    v_n_righe := 4 + floor(random() * 11)::int;
    insert into public.lavoro_righe (lavoro_id, articolo_id, quantita, ordine)
    select v_lavoro, a.id,
           greatest(1, least(
             case when a.tipo = 'quantita' then a.quantita_totale else (select count(*) from public.pezzi p where p.articolo_id = a.id)::int end,
             1 + floor(random() * case when a.tipo = 'quantita' then greatest(2, a.quantita_totale * 0.4) else 6 end)::int
           )),
           row_number() over ()
    from (
      select a.* from public.articoli a
      join public.articoli_prezzi ap on ap.articolo_id = a.id
      where a.note = 'Articolo di prova' and ap.prezzo_giorno_eur is not null
      order by random()
      limit v_n_righe
    ) a;

    -- Preventivo (non per tutti i lavori)
    if random() < 0.88 then
      v_stato_p := case
        when v_stato = 'annullato' then 'rifiutato'
        when v_stato = 'opzione' then (case when random() < 0.5 then 'inviato' else 'bozza' end)::public.stato_preventivo
        else 'accettato'
      end;
      -- giorni di noleggio = da uscita a rientro
      v_coeffic := case when v_giorni + 1 <= 7 then v_coeff[v_giorni + 1]
                        else v_coeff[7] + (v_giorni + 1 - 7) * v_extra end;

      insert into public.preventivi (
        lavoro_id, cliente_id, data, giorni, coefficiente, sconto_percentuale, iva_percentuale, stato
      ) values (
        v_lavoro, v_cliente, least(current_date, greatest(r.d - 10 - floor(random() * 30)::int, current_date - 430)),
        v_giorni + 1, v_coeffic,
        (array[0, 0, 5, 10, 10, 15, 20])[1 + floor(random() * 7)::int],
        v_iva, v_stato_p
      ) returning id into v_prev;

      insert into public.preventivo_righe (preventivo_id, articolo_id, descrizione, quantita, prezzo_giorno, ordine)
      select v_prev, a.id,
             a.nome || coalesce(' – ' || nullif(concat_ws(' ', a.marca, a.modello), ''), ''),
             lr.quantita, ap.prezzo_giorno_eur, lr.ordine
      from public.lavoro_righe lr
      join public.articoli a on a.id = lr.articolo_id
      join public.articoli_prezzi ap on ap.articolo_id = a.id
      where lr.lavoro_id = v_lavoro;

      -- Un preventivo su quattro ha il "prezzo finale mio" arrotondato
      if random() < 0.25 then
        select sum(quantita * prezzo_giorno) * v_coeffic into v_listino
        from public.preventivo_righe where preventivo_id = v_prev;
        update public.preventivi
           set prezzo_finale = greatest(50, round(v_listino * (0.75 + random() * 0.15) / 50) * 50),
               sconto_percentuale = 0
         where id = v_prev;
      end if;
    end if;
  end loop;
end;
$$;

commit;

-- Riepilogo
select stato, count(*) as lavori from public.lavori where note = 'Lavoro di prova' group by stato order by stato;
