-- =====================================================================
--  DIECI EVENTI DI PROVA
--  File: supabase/dati_prova/eventi_prova.sql
--
--  Crea 10 eventi FITTIZI ma realistici, uno per ogni tipo di lavoro di
--  un service: Capodanno in piazza, convention, sfilata, teatro, DJ set,
--  lancio prodotto, matrimonio, concerto, festa aziendale, congresso.
--  Ognuno ha: cliente, luogo, referente, date di uscita e rientro, note
--  con la scaletta, materiale e preventivo (con tecnici e trasporto).
--
--  COME SI USA
--  Supabase → SQL Editor → "New query" → incolla TUTTO il file → "Run".
--  Prima: tutte le migrazioni e magazzino_prova.sql.
--  Se gli eventi ci sono già non li crea di nuovo: mostra solo l'elenco.
--  Non modifica gli altri eventi. O li crea tutti e 10, o nessuno.
--
--  PER TOGLIERLI: supabase/dati_prova/rimuovi_eventi_prova.sql
--  Si riconoscono perché le note finiscono con "Evento di prova".
--  Nomi, luoghi, telefoni e persone sono inventati.
-- =====================================================================

do $$
declare
  e         record;
  imp       public.impostazioni%rowtype;
  v_cliente uuid;
  v_lavoro  uuid;
  v_prev    uuid;
  v_giorni  integer;
  v_coeff   numeric;
  v_manca   text;

  -- Materiale: [evento, modello o nome esatto dell'articolo, quantità]
  v_mat constant jsonb := $mat$[
[1,"HDL 20-A",8],[1,"SUB 8006-AS",4],[1,"NX 12-SMA",4],[1,"QL1",1],[1,"Rio1608-D3",1],[1,"QLXD24/Beta58",4],[1,"SM58",4],[1,"SM57",4],[1,"Beta 52A",1],[1,"e904",3],[1,"AR-133",4],[1,"210/9",12],
[1,"Zenit W600",8],[1,"Auro Spot Z300",6],[1,"Stage Blinder 2 DMX",6],[1,"MagicQ Compact Connect",1],[1,"XPD-28-5R",2],
[1,"F34300",12],[1,"F34 Multi BoxCorner",4],[1,"Baseplate Multi 80x80",4],[1,"D8+ Ultra DC 500 kg",4],[1,"CHC-8",1],[1,"T57000 Half Coupler",40],[1,"Safety 60 cm/4 mm",40],
[1,"PSA 631",1],[1,"CEE 63A",2],[1,"Power Splitter 32",2],[1,"Cavo XLR microfonico – 10 m",20],[1,"Cavo DMX 3 pin – 10 m",12],[1,"Cavo TRUE1 link – 3 m",16],[1,"D10 DMR",4],
[2,"K12.2",4],[2,"KS118",2],[2,"SQ-6",1],[2,"QLXD24/Beta58",2],[2,"QLXD14/SM35",4],[2,"ProD2",2],
[2,"EB-PU2010W",2],[2,"Monoblox32 508x294",1],[2,"V-8HD",1],[2,"ATEM Mini Pro",1],[2,"SmartView 4K G3",2],[2,"Micro Converter SDI to HDMI 12G",4],
[2,"TS 200 FC",6],[2,"Flat Pro 18 G2",12],[2,"MagicQ Compact Connect",1],[2,"Tour Stage Platform 2x1 m",8],
[2,"Power Splitter 32",2],[2,"Vector Plus HD-SDI",2],[2,"PI1000-100",4],[2,"Cavo XLR microfonico – 10 m",12],[2,"Mains Extension MC 10 m",12],[2,"Power Split 6 Way",10],[2,"Solidcom SE Pro 4S",1],
[3,"HDL 20-A",6],[3,"SUB 8006-AS",2],[3,"SQ-6",1],[3,"QLXD24/Beta58",2],
[3,"EVOS W7",8],[3,"TS 200 FC",6],[3,"Flat Pro 18 G2",16],[3,"grandMA3 compact",1],[3,"LumiNode 4",1],[3,"XPD-28-5R",2],
[3,"F34300",20],[3,"F34200",6],[3,"Baseplate Multi 80x80",6],[3,"F34 Multi BoxCorner",6],[3,"T57000 Half Coupler",40],[3,"Safety 60 cm/4 mm",40],
[3,"Power Splitter 32",3],[3,"CEE 32A 6 mm² Grip",3],[3,"Cavo DMX 3 pin – 10 m",12],[3,"Cavo TRUE1 link – 3 m",20],[3,"Solidcom SE Pro 4S",1],
[4,"K12.2",4],[4,"NX 12-SMA",2],[4,"QL1",1],[4,"QLXD14/SM35",4],[4,"KM 184",4],[4,"AR-133",2],[4,"210/9",6],
[4,"TS 200 FC",6],[4,"EVOS W7",6],[4,"Flat Pro 18 G2",8],[4,"Unique 2.1",1],[4,"MagicQ Compact Connect",1],[4,"XPD-28-5R",1],
[4,"T57000 Half Coupler",24],[4,"Safety 60 cm/4 mm",24],[4,"Cavo DMX 3 pin – 5 m",16],[4,"Cavo XLR microfonico – 10 m",14],[4,"TRUE1 TOP",12],[4,"Solidcom SE Pro 4S",1],
[5,"HDL 20-A",8],[5,"SUB 8006-AS",4],[5,"NX 12-SMA",2],[5,"SQ-6",1],[5,"QLXD24/Beta58",1],[5,"ProD2",2],
[5,"Ultimo Sharpy",5],[5,"Auro Spot Z300",8],[5,"Colors NerveStrobe HP",4],[5,"Stage Blinder 2 DMX",4],[5,"Unique 2.1",1],[5,"Z-3000 MK3",2],[5,"grandMA3 compact",1],[5,"LumiNode 4",1],
[5,"F34300",8],[5,"D8+ Ultra DC 500 kg",4],[5,"CHC-8",1],[5,"8231 Swivel Coupler",16],[5,"Safety 60 cm/4 mm",30],[5,"PSA 631",1],[5,"Cavo DMX 3 pin – 5 m",20],[5,"Cavo TRUE1 link – 3 m",16],
[6,"K12.2",4],[6,"KS118",2],[6,"SQ-6",1],[6,"QLXD24/Beta58",2],[6,"QLXD14/SM35",2],
[6,"EB-PU2010W",1],[6,"Monoblox32 508x294",1],[6,"V-8HD",1],[6,"SmartView 4K G3",1],
[6,"Auro Spot Z300",4],[6,"EVOS W7",4],[6,"Flat Pro 18 G2",12],[6,"Z-3000 MK3",1],[6,"MagicQ Compact Connect",1],
[6,"F34200",6],[6,"Baseplate Multi 80x80",4],[6,"Power Splitter 32",2],[6,"PI1000-100",3],[6,"Cavo ibrido DMX + powerCON – 5 m",12],[6,"Power Split 6 Way",8],
[7,"K12.2",4],[7,"KS118",2],[7,"NX 12-SMA",2],[7,"SQ-6",1],[7,"QLXD24/Beta58",3],[7,"KM 184",2],[7,"AR-133",2],[7,"210/9",4],
[7,"Zenit W600",6],[7,"Flat Pro 18 G2",16],[7,"Auro Spot Z300",2],[7,"MagicQ Compact Connect",1],
[7,"Power Splitter 32",1],[7,"Mains Extension MC 10 m",16],[7,"Power Split 6 Way",10],[7,"Cavo XLR microfonico – 10 m",10],[7,"Cavo DMX 3 pin – 10 m",10],
[8,"HDL 20-A",8],[8,"SUB 8006-AS",4],[8,"NX 12-SMA",6],[8,"QL1",1],[8,"Rio1608-D3",2],[8,"SM58",8],[8,"SM57",6],[8,"Beta 91A",1],[8,"Beta 52A",1],[8,"e904",4],[8,"KM 184",3],[8,"AR-133",6],[8,"210/9",16],[8,"259",4],[8,"MTS1604-30",1],
[8,"Auro Spot Z300",8],[8,"EVOS W7",8],[8,"Ultimo Sharpy",4],[8,"Stage Blinder 2 DMX",8],[8,"Unique 2.1",1],[8,"grandMA3 compact",1],[8,"LumiNode 4",2],
[8,"F34300",16],[8,"D8+ Ultra DC 500 kg",4],[8,"CHC-8",1],[8,"T57000 Half Coupler",60],[8,"Safety 60 cm/4 mm",60],[8,"Shackle 3,25 t HC2",12],
[8,"PSA 631",2],[8,"CEE 63A",3],[8,"Cavo XLR microfonico – 5 m",30],[8,"Cavo XLR microfonico – 10 m",30],[8,"Cavo DMX 3 pin – 10 m",16],[8,"Cavo TRUE1 link – 3 m",24],[8,"D10 DMR",6],
[9,"HDL 20-A",4],[9,"SUB 8006-AS",2],[9,"K12.2",2],[9,"NX 12-SMA",4],[9,"QL1",1],[9,"Rio1608-D3",1],[9,"QLXD24/Beta58",2],[9,"SM58",5],[9,"SM57",3],[9,"Beta 52A",1],[9,"AR-133",3],[9,"210/9",8],
[9,"EB-PU2010W",1],[9,"Monoblox32 508x294",1],[9,"ATEM Mini Pro",1],
[9,"Zenit W600",8],[9,"Flat Pro 18 G2",12],[9,"Auro Spot Z300",4],[9,"MagicQ Compact Connect",1],
[9,"F34300",8],[9,"Baseplate Multi 80x80",4],[9,"Tour Stage Platform 2x1 m",8],[9,"PSA 631",1],[9,"Cavo XLR microfonico – 10 m",18],[9,"Cavo DMX 3 pin – 10 m",10],[9,"Power Split 6 Way",12],
[10,"K12.2",4],[10,"SQ-6",1],[10,"QLXD24/Beta58",2],[10,"QLXD14/SM35",2],[10,"SM58",6],[10,"259",6],[10,"ProD2",2],
[10,"EB-PU2010W",1],[10,"Monoblox32 508x294",1],[10,"V-8HD",1],[10,"ATEM Mini Pro",2],[10,"SmartView 4K G3",2],[10,"Micro Converter SDI to HDMI 12G",2],
[10,"TS 200 FC",4],[10,"Flat Pro 18 G2",8],[10,"CAT6E 50 m",2],[10,"Vector Plus HD-SDI",3],[10,"PI1000-100",4],[10,"Cavo XLR microfonico – 10 m",12],[10,"Mains Extension MC 10 m",10],[10,"Power Split 6 Way",8],[10,"Solidcom SE Pro 4S",1]
]$mat$;

  -- Voci del preventivo che non sono materiale: [evento, voce, quantità, prezzo al giorno]
  v_serv constant jsonb := $serv$[
[1,"Tecnico audio",2,220],[1,"Tecnico luci",2,220],[1,"Facchini montaggio e smontaggio",4,120],[1,"Trasporto con furgone",2,150],
[2,"Tecnico audio",1,220],[2,"Tecnico video e regia",2,250],[2,"Tecnico luci",1,220],[2,"Trasporto con furgone",1,180],
[3,"Progettista luci",1,350],[3,"Tecnico luci",2,220],[3,"Tecnico audio",1,220],[3,"Facchini montaggio e smontaggio",3,120],[3,"Trasporto con furgone",2,200],
[4,"Tecnico luci",1,220],[4,"Tecnico audio",1,220],[4,"Trasporto con furgone",1,120],
[5,"Tecnico audio",1,240],[5,"Operatore luci",1,260],[5,"Facchini montaggio e smontaggio",3,120],[5,"Trasporto con furgone",2,130],
[6,"Tecnico audio",1,220],[6,"Tecnico video e regia",1,250],[6,"Operatore luci",1,240],[6,"Trasporto con furgone",1,150],
[7,"DJ e tecnico audio",1,350],[7,"Tecnico luci",1,220],[7,"Trasporto con furgone",1,130],
[8,"Fonico di sala",1,300],[8,"Fonico di palco",1,260],[8,"Operatore luci",1,280],[8,"Facchini montaggio e smontaggio",6,120],[8,"Trasporto con furgone",2,160],
[9,"Tecnico audio",1,220],[9,"Tecnico luci",1,220],[9,"Tecnico video",1,220],[9,"Facchini montaggio e smontaggio",3,120],[9,"Trasporto con furgone",2,130],
[10,"Regia video e diretta streaming",2,280],[10,"Tecnico audio",1,220],[10,"Trasporto con furgone",1,130]
]$serv$;
begin
  if exists (select 1 from public.lavori where note like '%Evento di prova') then
    raise notice 'I 10 eventi di prova ci sono già. Per rifarli esegui prima rimuovi_eventi_prova.sql';
    return;
  end if;

  -- Ogni voce deve esistere in magazzino: meglio fermarsi che creare eventi a metà
  select string_agg(distinct m.v ->> 1, ', ') into v_manca
  from jsonb_array_elements(v_mat) as m(v)
  where not exists (select 1 from public.articoli a where a.archiviato_at is null and (a.modello = m.v ->> 1 or a.nome = m.v ->> 1));
  if v_manca is not null then
    raise exception 'In magazzino mancano questi articoli: %. Carica prima magazzino_prova.sql. Non ho creato niente.', v_manca;
  end if;

  select * into imp from public.impostazioni where id = 1;

  for e in 
    select * from (values
(1, 'Capodanno in piazza 2027', 'Comune di Roccachiara', 'Silvia Berti', '+39 333 100 3001', 'eventi@roccachiara.example', 'Piazza Municipio 3, Roccachiara',
 'Piazza Grande, Roccachiara', timestamp '2026-12-30 08:00', date '2026-12-31', null::date, timestamp '2027-01-01 16:00', 'confermato', 'accettato', 5,
 E'Festa di Capodanno all''aperto, circa 1.500 persone.\nMontaggio: 30 dicembre dalle 9. Prove: 31 dicembre alle 17.\nScaletta: 22:00 live band, 23:55 conto alla rovescia con il sindaco, 00:10 DJ set fino alle 2:30.\nCorrente: 63A dal quadro del Comune, a 40 m dal palco. Coprire tutto in caso di pioggia.'),

(2, 'Convention aziendale – Kick-off 2027', 'Nordika Sistemi spa', 'Alberto Monti', '+39 333 100 3002', 'eventi@nordikasistemi.example', 'Viale dell''Industria 48, Bologna',
 'Centro congressi Le Torri, sala plenaria', timestamp '2027-01-20 07:30', date '2027-01-21', date '2027-01-22', timestamp '2027-01-22 21:00', 'confermato', 'accettato', 10,
 E'Convention di due giorni, 350 persone a platea.\nMontaggio: 20 gennaio dalle 9. Prove con i relatori alle 17.\nScaletta: plenaria 9:30–13:00 e 14:30–17:30. Il 21 sera premiazioni con musica.\nServono: 2 radiomicrofoni a mano per le domande, 4 archetti per i relatori, doppio proiettore e registrazione video.'),

(3, 'Sfilata di moda – Collezione autunno/inverno', 'Atelier Valmora', 'Beatrice Sala', '+39 333 100 3003', 'press@ateliervalmora.example', 'Via della Seta 21, Milano',
 'Ex Opificio, navata centrale', timestamp '2027-02-19 08:00', date '2027-02-20', null::date, timestamp '2027-02-21 11:00', 'confermato', 'accettato', 0,
 E'Passerella di 20 m con pubblico sui due lati, 250 invitati.\nMontaggio: 19 febbraio dalle 9. Prova generale: 20 febbraio alle 15.\nScaletta: ingresso ospiti 18:30, sfilata alle 19:30 (18 minuti, 42 uscite), poi cocktail.\nLuce bianca e uniforme sulla passerella per fotografi e video: niente fumo durante la sfilata. Passerella fornita dall''allestitore.'),

(4, 'Spettacolo teatrale «Le stanze del mare»', 'Compagnia Teatrale Il Sipario', 'Giorgio Landi', '+39 333 100 3004', 'produzione@ilsipario.example', 'Via del Teatro 6, Ravenna',
 'Teatro comunale', timestamp '2027-03-11 09:00', date '2027-03-12', date '2027-03-14', timestamp '2027-03-15 10:00', 'confermato', 'accettato', 15,
 E'Prosa con musiche dal vivo, 3 repliche: venerdì e sabato alle 21, domenica alle 16:30.\nMontaggio e puntamenti: 11 marzo dalle 10. Prova generale: 12 marzo alle 15.\nMusica: pianoforte e violoncello in scena. 4 attori con archetto.\nIl teatro mette americane e dimmer: portiamo sagomatori, wash e console. Non fare rumore dietro le quinte.'),

(5, 'DJ set – Opening Party Primavera', 'Club Ottantotto', 'Nicola Ferrante', '+39 333 100 3005', 'booking@ottantotto.example', 'Via del Mare 88, Rimini',
 'Club Ottantotto, sala principale', timestamp '2027-04-02 14:00', date '2027-04-03', null::date, timestamp '2027-04-04 12:00', 'confermato', 'accettato', 10,
 E'Serata di apertura, 800 persone. DJ ospite internazionale.\nMontaggio: 2 aprile dalle 15. Prova audio: 3 aprile alle 18.\nScaletta: apertura porte 23:00, resident fino all''1:00, ospite 1:00–3:30, chiusura alle 4:00.\nIl DJ porta la sua console. Monitor potenti ai due lati della postazione, teste beam e strobo sopra la pista.'),

(6, 'Lancio prodotto – Nuova auto elettrica', 'Autocentro Delta srl', 'Marina Colombo', '+39 333 100 3006', 'marketing@autocentrodelta.example', 'Via Emilia 512, Modena',
 'Showroom Autocentro Delta', timestamp '2027-04-21 08:00', date '2027-04-22', null::date, timestamp '2027-04-23 10:00', 'opzione', 'inviato', 0,
 E'Presentazione dell''auto a 180 invitati, con video su grande schermo.\nMontaggio: 21 aprile dalle 9. Prova della svelata: 22 aprile alle 16.\nScaletta: 18:30 accoglienza, 19:15 video e svelata dell''auto con effetto luci e fumo, 19:45 interventi, poi aperitivo con musica.\nAttenzione: proteggere il pavimento dello showroom.'),

(7, 'Matrimonio Chiara e Tommaso', 'Fiori d''Arancio Wedding Planner', 'Ilaria Conti', '+39 333 100 3007', 'ilaria@fioridarancio.example', 'Via dei Glicini 14, Rimini',
 'Villa dei Cedri, parco e limonaia', timestamp '2027-05-21 14:00', date '2027-05-22', null::date, timestamp '2027-05-23 11:00', 'confermato', 'accettato', 5,
 E'Matrimonio con 140 invitati.\nMontaggio: 21 maggio dalle 15. Tutto pronto il 22 maggio alle 14.\nScaletta: 16:30 cerimonia nel parco, 18:00 aperitivo con duo acustico, 20:30 cena nella limonaia, 23:00 taglio della torta e DJ fino alle 2:00.\nTre zone audio. Luci ambra sugli alberi. Dopo le 24 la musica va abbassata.'),

(8, 'Concerto live – Festa d''estate', 'Pro Loco Borgo Torrente', 'Maurizio Gallo', '+39 333 100 3008', 'info@proborgotorrente.example', 'Via Roma 2, Borgo Torrente',
 'Campo sportivo, area feste', timestamp '2027-06-11 07:00', date '2027-06-12', null::date, timestamp '2027-06-13 13:00', 'opzione', 'inviato', 10,
 E'Concerto all''aperto, circa 2.000 persone. Gruppo spalla e cover band di 6 musicisti.\nMontaggio: 11 giugno dalle 8. Prova audio: 12 giugno alle 16.\nScaletta: 20:45 gruppo spalla, 21:45 concerto, fine alle 00:15.\nPalco coperto 10 x 8 m fornito dalla Pro Loco. Corrente: generatore da 63A a carico loro.'),

(9, 'Festa aziendale – 25 anni di Officine Bertelli', 'Officine Bertelli spa', 'Daniela Riva', '+39 333 100 3009', 'hr@officinebertelli.example', 'Via dell''Artigianato 30, Forlì',
 'Piazzale e capannone dell''azienda', timestamp '2027-07-01 08:00', date '2027-07-02', null::date, timestamp '2027-07-03 12:00', 'confermato', 'accettato', 8,
 E'Festa per dipendenti e famiglie, 400 persone.\nMontaggio: 1 luglio dalle 9. Prove: 2 luglio alle 17.\nScaletta: 19:00 discorso della direzione, 19:30 video dei 25 anni, 20:00 cena, 21:30 live band, 23:00 DJ set fino all''1:00.\nPalco piccolo sul piazzale, schermo dentro il capannone. Luci blu e arancio, i colori dell''azienda.'),

(10, 'Congresso medico con diretta streaming', 'Meridiana Congressi', 'Francesco Orsini', '+39 333 100 3010', 'segreteria@meridianacongressi.example', 'Via dei Mille 75, Bologna',
 'Hotel Continentale, sala Europa', timestamp '2027-09-30 08:00', date '2027-10-01', date '2027-10-02', timestamp '2027-10-02 20:00', 'opzione', 'bozza', 0,
 E'Congresso di due giorni, 200 persone in sala e circa 500 collegate.\nMontaggio: 30 settembre dalle 9. Prova della diretta alle 16.\nScaletta: sessioni 9:00–13:00 e 14:30–18:00, con tavola rotonda il 2 ottobre alle 11:30.\nChiedere all''hotel una linea internet dedicata via cavo. 6 microfoni al tavolo, 2 radiomicrofoni per le domande, 2 relatori collegati da fuori.')
    ) as t(k, nome, cliente, referente, telefono, email, indirizzo, luogo, uscita, inizio, fine, rientro, stato, prev, sconto, note)
    order by k
  loop
    select id into v_cliente from public.anagrafiche
    where ragione_sociale = e.cliente and note = 'Cliente di prova' limit 1;
    if v_cliente is null then
      insert into public.anagrafiche (ragione_sociale, is_cliente, is_fornitore, referente, telefono, email, indirizzo, note)
      values (e.cliente, true, false, e.referente, e.telefono, e.email, e.indirizzo, 'Cliente di prova')
      returning id into v_cliente;
    end if;

    insert into public.lavori (nome, cliente_id, luogo, referente, referente_telefono,
                               data_uscita, data_evento, data_evento_fine, data_rientro_prevista, stato, note)
    values (e.nome, v_cliente, e.luogo, e.referente, e.telefono,
            e.uscita at time zone 'Europe/Rome', e.inizio, e.fine, e.rientro at time zone 'Europe/Rome',
            e.stato::public.stato_lavoro, e.note || E'\n\nEvento di prova')
    returning id into v_lavoro;

    insert into public.lavoro_righe (lavoro_id, articolo_id, quantita, ordine)
    select v_lavoro, a.id, (m.v ->> 2)::integer, m.n - 1
    from jsonb_array_elements(v_mat) with ordinality as m(v, n)
    cross join lateral (
      select x.id from public.articoli x
      where x.archiviato_at is null and (x.modello = m.v ->> 1 or x.nome = m.v ->> 1)
      order by x.created_at, x.nome limit 1
    ) a
    where (m.v ->> 0)::integer = e.k;

    -- Giorni e coefficiente: come li calcola l'app (dal giorno di uscita a quello di rientro)
    v_giorni := greatest(1, e.rientro::date - e.uscita::date);
    v_coeff := case when v_giorni <= 7 then imp.coefficienti[v_giorni]
                    else imp.coefficienti[7] + (v_giorni - 7) * imp.coeff_giorno_extra end;

    insert into public.preventivi (lavoro_id, cliente_id, data, giorni, coefficiente, sconto_percentuale, iva_percentuale, stato)
    values (v_lavoro, v_cliente, current_date, v_giorni, v_coeff, e.sconto, imp.iva_percentuale, e.prev::public.stato_preventivo)
    returning id into v_prev;

    insert into public.preventivo_righe (preventivo_id, articolo_id, descrizione, quantita, prezzo_giorno, ordine)
    select v_prev, a.id, a.nome || coalesce(' – ' || nullif(concat_ws(' ', a.marca, a.modello), ''), ''),
           r.quantita, coalesce(p.prezzo_giorno_eur, 0), r.ordine
    from public.lavoro_righe r
    join public.articoli a on a.id = r.articolo_id
    left join public.articoli_prezzi p on p.articolo_id = a.id
    where r.lavoro_id = v_lavoro;

    insert into public.preventivo_righe (preventivo_id, descrizione, quantita, prezzo_giorno, ordine)
    select v_prev, s.v ->> 1, (s.v ->> 2)::integer, (s.v ->> 3)::numeric, 1000 + s.n
    from jsonb_array_elements(v_serv) with ordinality as s(v, n)
    where (s.v ->> 0)::integer = e.k;
  end loop;
end;
$$;

-- Riepilogo
select l.numero, l.nome, l.data_evento, l.stato,
       (select count(*) from public.lavoro_righe r where r.lavoro_id = l.id) as articoli,
       round((select sum(r.quantita * r.prezzo_giorno) from public.preventivo_righe r where r.preventivo_id = p.id)
             * p.coefficiente * (1 - p.sconto_percentuale / 100), 2) as preventivo_senza_iva
from public.lavori l join public.preventivi p on p.lavoro_id = l.id
where l.note like '%Evento di prova'
order by l.data_uscita;
