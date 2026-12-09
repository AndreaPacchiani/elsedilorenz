-- =====================================================================
--  MAGAZZINO DI PROVA
--  File: supabase/dati_prova/magazzino_prova.sql
--
--  Riempie l'inventario con un magazzino FITTIZIO ma realistico di un
--  service audio, luci e video, per provare l'app prima di inserire il
--  materiale vero.
--
--  COME SI USA
--  Supabase → SQL Editor → "New query" → incolla TUTTO il file → "Run".
--  Serve aver già eseguito tutte le migrazioni (supabase/migrations,
--  dalla 0001 alla 0009).
--  Si esegue UNA volta: se i dati di prova ci sono già, si ferma con un
--  messaggio e non tocca nulla.
--
--  PER TOGLIERLO: esegui supabase/dati_prova/rimuovi_magazzino_prova.sql
--
--  Tutti gli articoli di prova hanno la nota "Articolo di prova":
--  così si riconoscono nell'app e si possono eliminare in blocco.
--  Marche e modelli sono reali (è materiale tipico da service),
--  i numeri di serie sono inventati. Le foto sono link alle immagini
--  dei prodotti su thomann.de o sui siti dei produttori: restano su
--  quei siti (se un giorno spariscono, nell'app compare "Immagine non
--  raggiungibile" e la si può sostituire).
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- Ubicazioni in magazzino (restano anche dopo aver tolto i dati di prova:
-- rinominale o archiviale come preferisci)
-- ---------------------------------------------------------------------
insert into public.ubicazioni (nome, note, ordine) values
  ('Scaffale A – Luci',      'Teste mobili, PAR, effetti',          1),
  ('Scaffale B – Audio',     'Microfoni, radiomicrofoni, DI',       2),
  ('Scaffale C – Video',     'Proiettori, switcher, monitor',       3),
  ('Regia',                  'Mixer e console luci nei loro case',  4),
  ('Zona casse',             'Line array, sub, monitor',            5),
  ('Zona case',              'Flight case vuoti e cassoni',         6),
  ('Rack cavi',              'Cavi segnale e alimentazione',        7),
  ('Gabbia corrente',        'Quadri, CEE, Socapex',                8),
  ('Zona truss',             'Americane, basi, angoli',             9),
  ('Armadio rigging',        'Paranchi, clamp, safety, grilli',    10),
  ('Laboratorio',            'Materiale in riparazione o in prova', 11)
on conflict (nome) do nothing;

do $$
declare
  r        record;
  v_art    uuid;
  v_pezzo  uuid;
begin
  if exists (select 1 from public.articoli where note = 'Articolo di prova') then
    raise exception 'Il magazzino di prova è già stato caricato. Per ricaricarlo esegui prima rimuovi_magazzino_prova.sql';
  end if;

  -- Colonne: prefisso categoria, nome, marca, modello, ubicazione, tipo,
  --          numero pezzi (o quantità), peso kg, valore €, prezzo/giorno €,
  --          inizio dei numeri di serie (vuoto = nessun seriale),
  --          foto: numero del prodotto su thomann.de oppure link completo
  --          all'immagine sul sito del produttore
  for r in
    select * from (values
      -- ============================ LUCI ============================
      ('LUC'::text, 'Testa mobile spot'::text, 'Cameo'::text, 'Auro Spot Z300'::text, 'Scaffale A – Luci'::text, 'serializzato'::text, 8, 13.5::numeric, 1900.00::numeric, 45.00::numeric, 'AZ3'::text, '471341'::text),
      ('LUC', 'Testa mobile wash',             'Cameo',           'EVOS W7',            'Scaffale A – Luci', 'serializzato',  8,  14.5,  2300.00, 50.00, 'EW7',   '656480'),
      ('LUC', 'Testa mobile beam',             'Claypaky',        'Ultimo Sharpy',      'Scaffale A – Luci', 'serializzato',  6,  23.0,  9800.00, 90.00, 'CPS24', 'https://www.claypaky.it/wp-content/uploads/2025/06/Claypaky_UltimoSharpy.jpg'),
      ('LUC', 'Wash LED da esterno IP65',      'Cameo',           'Zenit W600',         'Scaffale A – Luci', 'serializzato',  8,  12.8,  2100.00, 30.00, 'ZW6',   '449485'),
      ('LUC', 'PAR LED RGBWA+UV',              'Cameo',           'Flat Pro 18 G2',     'Scaffale A – Luci', 'serializzato', 16,   2.4,   280.00,  8.00, 'FP18',  '517479'),
      ('LUC', 'Strobo LED',                    'Varytec',         'Colors NerveStrobe HP','Scaffale A – Luci','serializzato', 4,   6.5,   900.00, 25.00, 'NSH',   '473877'),
      ('LUC', 'Sagomatore LED',                'Cameo',           'TS 200 FC',          'Scaffale A – Luci', 'serializzato',  6,   9.0,  1300.00, 25.00, 'TS200', '473963'),
      ('LUC', 'Blinder 2 luci LED',            'Showtec',         'Stage Blinder 2 DMX','Scaffale A – Luci', 'serializzato',  8,   4.9,   320.00, 10.00, 'SB2',   '296443'),
      ('LUC', 'Macchina hazer (in case)',      'Look Solutions',  'Unique 2.1',         'Scaffale A – Luci', 'serializzato',  2,  25.0,  2100.00, 40.00, 'UN21',  '649691'),
      ('LUC', 'Macchina del fumo',             'Antari',          'Z-3000 MK3',         'Scaffale A – Luci', 'serializzato',  2,  17.0,  1100.00, 35.00, 'Z3K',   '632368'),
      ('LUC', 'Console luci',                  'MA Lighting',     'grandMA3 compact',   'Regia',             'serializzato',  1,  20.0, 21000.00, 250.00, 'MA3C', '536401'),
      ('LUC', 'Console luci',                  'ChamSys',         'MagicQ Compact Connect','Regia',          'serializzato',  1,   6.0,  2900.00, 60.00, 'MQCC',  '552319'),
      ('LUC', 'Splitter DMX/RDM 2 in 8 out',   'Swisson',         'XPD-28-5R',          'Scaffale A – Luci', 'serializzato',  4,   2.2,   900.00, 12.00, 'XPD',   '472415'),
      ('LUC', 'Nodo Art-Net/sACN 4 universi',  'Luminex',         'LumiNode 4',         'Scaffale A – Luci', 'serializzato',  2,   1.4,  1300.00, 25.00, 'LN4',   'https://www.luminex.be/wp-content/uploads/2019/03/Luminode_4-1.png'),

      -- ============================ AUDIO ===========================
      ('AUD', 'Line array attivo',             'RCF',             'HDL 20-A',           'Zona casse',        'serializzato',  8,  25.0,  3900.00, 60.00, 'HDL20', '283126'),
      ('AUD', 'Subwoofer line array 18"',      'RCF',             'SUB 8006-AS',        'Zona casse',        'serializzato',  4,  74.0,  3800.00, 55.00, 'S8006', '308579'),
      ('AUD', 'Monitor da palco 12"',          'RCF',             'NX 12-SMA',          'Zona casse',        'serializzato',  6,  20.4,  1100.00, 25.00, 'NX12',  '269509'),
      ('AUD', 'Cassa attiva 12"',              'QSC',             'K12.2',              'Zona casse',        'serializzato',  4,  17.7,   950.00, 25.00, 'K122',  '412319'),
      ('AUD', 'Subwoofer attivo 18"',          'QSC',             'KS118',              'Zona casse',        'serializzato',  2,  42.6,  1600.00, 35.00, 'KS18',  '475495'),
      ('AUD', 'Mixer digitale',                'Yamaha',          'QL1',                'Regia',             'serializzato',  1,  13.5,  9500.00, 150.00, 'QL1',  '335836'),
      ('AUD', 'Mixer digitale',                'Allen & Heath',   'SQ-6',               'Regia',             'serializzato',  1,  16.5,  4900.00, 100.00, 'SQ6',  '425050'),
      ('AUD', 'Stagebox Dante 16/8',           'Yamaha',          'Rio1608-D3',         'Regia',             'serializzato',  2,   9.0,  4200.00, 60.00, 'RIO',   '610190'),
      ('AUD', 'Radiomicrofono a mano',         'Shure',           'QLXD24/Beta58',      'Scaffale B – Audio','serializzato',  6,   2.5,  1350.00, 30.00, 'QLX24', '586025'),
      ('AUD', 'Radiomicrofono ad archetto',    'Shure',           'QLXD14/SM35',        'Scaffale B – Audio','serializzato',  4,   2.0,  1250.00, 25.00, 'QLX14', '341674'),
      ('AUD', 'Microfono dinamico voce',       'Shure',           'SM58',               'Scaffale B – Audio','serializzato', 12,   0.3,   110.00,  5.00, 'SM58',  '105767'),
      ('AUD', 'Microfono dinamico strumento',  'Shure',           'SM57',               'Scaffale B – Audio','serializzato',  8,   0.3,   110.00,  5.00, 'SM57',  '105768'),
      ('AUD', 'Microfono cassa',               'Shure',           'Beta 91A',           'Scaffale B – Audio','serializzato',  2,   0.5,   280.00, 10.00, 'B91',   '256092'),
      ('AUD', 'Microfono cassa',               'Shure',           'Beta 52A',           'Scaffale B – Audio','serializzato',  2,   0.6,   220.00, 10.00, 'B52',   '105760'),
      ('AUD', 'Microfono tom/timpano',         'Sennheiser',      'e904',               'Scaffale B – Audio','serializzato',  6,   0.2,   160.00,  6.00, 'E904',  '179356'),
      ('AUD', 'Microfono a condensatore',      'Neumann',         'KM 184',             'Scaffale B – Audio','serializzato',  4,   0.1,   750.00, 20.00, 'KM184', '120310'),
      ('AUD', 'DI box attiva',                 'BSS',             'AR-133',             'Scaffale B – Audio','quantita',      8,   1.0,   190.00,  5.00, '',      '122350'),
      ('AUD', 'DI box passiva stereo',         'Radial',          'ProD2',              'Scaffale B – Audio','quantita',      4,   1.0,   150.00,  5.00, '',      '209196'),
      ('AUD', 'Asta microfonica a giraffa',    'K&M',             '210/9',              'Scaffale B – Audio','quantita',     24,   2.9,    45.00,  2.00, '',      '104942'),
      ('AUD', 'Asta microfonica bassa',        'K&M',             '259',                'Scaffale B – Audio','quantita',      8,   2.5,    50.00,  2.00, '',      '104891'),

      -- ============================ VIDEO ===========================
      ('VID', 'Proiettore laser 10.000 lm',    'Epson',           'EB-PU2010W',         'Scaffale C – Video','serializzato',  2,  24.0, 11000.00, 180.00, 'EPU',  'https://i8.amplience.net/i/epsonemear/pu2010w_02_rnd'),
      ('VID', 'Schermo a cornice 5x3 m 16:9',  'AV Stumpfl',      'Monoblox32 508x294', 'Scaffale C – Video','serializzato',  1,  45.0,  3500.00, 60.00, 'MB32',  '449040'),
      ('VID', 'Convertitore SDI → HDMI 12G',   'Blackmagic',      'Micro Converter SDI to HDMI 12G','Scaffale C – Video','serializzato', 4, 0.3, 120.00, 5.00, 'MCS', '531436'),
      ('VID', 'Mixer video HD',                'Roland',          'V-8HD',              'Scaffale C – Video','serializzato',  1,   3.2,  2200.00, 50.00, 'V8HD',  '492020'),
      ('VID', 'Mixer video streaming',         'Blackmagic',      'ATEM Mini Pro',      'Scaffale C – Video','serializzato',  2,   1.0,   350.00, 20.00, 'ATM',   '491006'),
      ('VID', 'Monitor di controllo 4K',       'Blackmagic',      'SmartView 4K G3',    'Scaffale C – Video','serializzato',  2,   5.0,  1600.00, 30.00, 'SV4K',  '591101'),

      -- ========================= STRUTTURE ==========================
      ('STR', 'Americana quadra 29 cm – 3 m',  'Global Truss',    'F34300',             'Zona truss',        'quantita',     24,  15.0,   330.00,  6.00, '',      '156426'),
      ('STR', 'Americana quadra 29 cm – 2 m',  'Global Truss',    'F34200',             'Zona truss',        'quantita',     12,  10.5,   250.00,  5.00, '',      '156424'),
      ('STR', 'Americana quadra 29 cm – 1 m',  'Global Truss',    'F34100',             'Zona truss',        'quantita',      8,   6.0,   170.00,  4.00, '',      '156422'),
      ('STR', 'Americana quadra 29 cm – 0,5 m','Global Truss',    'F34050',             'Zona truss',        'quantita',      8,   3.5,   130.00,  3.00, '',      '156421'),
      ('STR', 'Angolo 2 vie 90°',              'Global Truss',    'F34C21',             'Zona truss',        'quantita',      8,   4.5,   190.00,  4.00, '',      '156433'),
      ('STR', 'Cubo/angolo multiplo',          'Global Truss',    'F34 Multi BoxCorner','Zona truss',        'quantita',      8,   5.5,   220.00,  4.00, '',      '161534'),
      ('STR', 'Base pesante 80x80',            'Global Truss',    'Baseplate Multi 80x80','Zona truss',      'quantita',      8,  20.0,   190.00,  4.00, '',      '215650'),
      ('STR', 'Sleeve block per torri',        'Global Truss',    'F34 Sleeve-Block',   'Zona truss',        'quantita',      4,   9.0,   650.00, 15.00, '',      '218735'),

      -- ========================== RIGGING ===========================
      ('RIG', 'Paranco elettrico 500 kg D8+',  'ChainMaster',     'D8+ Ultra DC 500 kg','Armadio rigging',   'serializzato',  6,  45.0,  2800.00, 45.00, 'CM5',   '631147'),
      ('RIG', 'Controller paranchi 8 canali',  'Botex',           'CHC-8',              'Armadio rigging',   'serializzato',  1,  14.0,  1100.00, 30.00, 'CHC8',  '422852'),
      ('RIG', 'Gancio a mezzo giunto',         'Doughty',         'T57000 Half Coupler','Armadio rigging',   'quantita',    120,   0.4,    18.00,  0.50, '',      '309606'),
      ('RIG', 'Gancio girevole (swivel)',      'Global Truss',    '8231 Swivel Coupler','Armadio rigging',   'quantita',     40,   0.6,    22.00,  1.00, '',      '123270'),
      ('RIG', 'Cavo di sicurezza 60 cm',       'Stairville',      'Safety 60 cm/4 mm',  'Armadio rigging',   'quantita',    150,   0.1,     6.00,  0.30, '',      '394593'),
      ('RIG', 'Grillo 3,25 t',                 'Stairville',      'Shackle 3,25 t HC2', 'Armadio rigging',   'quantita',     40,   0.4,     9.00,  0.50, '',      '147609'),
      ('RIG', 'Fascia tonda (spanset) 2 m',    'Stairville',      'Round Sling WSL-20', 'Armadio rigging',   'quantita',     30,   0.3,    12.00,  0.50, '',      '105693'),

      -- ============================ CAVI ============================
      ('CAV', 'Cavo DMX 3 pin – 1 m',          'Stairville',      'PDC3CC',             'Rack cavi',         'quantita',     30,   0.1,     6.00,  0.50, '',      '354111'),
      ('CAV', 'Cavo DMX 3 pin – 3 m',          'Stairville',      'PDC3CC',             'Rack cavi',         'quantita',     40,   0.2,     8.00,  0.50, '',      '354114'),
      ('CAV', 'Cavo DMX 3 pin – 5 m',          'Stairville',      'PDC3CC',             'Rack cavi',         'quantita',     40,   0.3,    10.00,  1.00, '',      '354115'),
      ('CAV', 'Cavo DMX 3 pin – 10 m',         'Stairville',      'PDC3CC',             'Rack cavi',         'quantita',     20,   0.6,    14.00,  1.00, '',      '354116'),
      ('CAV', 'Cavo DMX 3 pin – 20 m',         'Stairville',      'PDC3CC',             'Rack cavi',         'quantita',     10,   1.1,    22.00,  2.00, '',      '354118'),
      ('CAV', 'Cavo DMX 5 pin – 10 m',         'Stairville',      'PDC5CC',             'Rack cavi',         'quantita',     10,   0.7,    16.00,  1.00, '',      '352781'),
      ('CAV', 'Cavo XLR microfonico – 3 m',    'Cordial',         'CPM FM',             'Rack cavi',         'quantita',     40,   0.2,     9.00,  0.50, '',      '265138'),
      ('CAV', 'Cavo XLR microfonico – 5 m',    'Cordial',         'CPM FM',             'Rack cavi',         'quantita',     60,   0.3,    11.00,  0.50, '',      '432496'),
      ('CAV', 'Cavo XLR microfonico – 10 m',   'Cordial',         'CPM FM',             'Rack cavi',         'quantita',     50,   0.6,    15.00,  1.00, '',      '432498'),
      ('CAV', 'Cavo XLR microfonico – 20 m',   'Cordial',         'CPM FM',             'Rack cavi',         'quantita',     20,   1.1,    24.00,  1.50, '',      '432499'),
      ('CAV', 'Multicore 16/4 con stagebox – 30 m', 'pro snake',  'MTS1604-30',         'Rack cavi',         'quantita',      2,  14.0,   450.00, 25.00, '',      '195295'),
      ('CAV', 'Cavo TRUE1 link – 1 m',         'Varytec',         'TR1 Link 3x2,5 mm²', 'Rack cavi',         'quantita',     40,   0.3,    18.00,  1.00, '',      '424972'),
      ('CAV', 'Cavo TRUE1 link – 3 m',         'Varytec',         'TR1 Link 3x2,5 mm²', 'Rack cavi',         'quantita',     30,   0.5,    24.00,  1.00, '',      '424975'),
      ('CAV', 'Cavo TRUE1 link – 10 m',        'Varytec',         'TR1 Link 3x2,5 mm²', 'Rack cavi',         'quantita',     20,   1.4,    40.00,  1.50, '',      '424977'),
      ('CAV', 'Cavo TRUE1 – Schuko – 3 m',     'Neutrik',         'TRUE1 TOP',          'Rack cavi',         'quantita',     30,   0.5,    20.00,  1.00, '',      '605224'),
      ('CAV', 'Cavo TRUE1 – Schuko – 10 m',    'Neutrik',         'TRUE1 TOP',          'Rack cavi',         'quantita',     15,   1.4,    34.00,  1.50, '',      '605224'),
      ('CAV', 'Cavo powerCON blu – Schuko – 3 m', 'Seetronic',    'Power Twist SAC3FCA','Rack cavi',         'quantita',     20,   0.5,    16.00,  1.00, '',      '444424'),
      ('CAV', 'Cavo ibrido DMX + powerCON – 5 m',  'the sssnake', 'PC 5',               'Rack cavi',         'quantita',     16,   1.0,    35.00,  2.00, '',      '307397'),
      ('CAV', 'Cavo ibrido DMX + powerCON – 10 m', 'the sssnake', 'PC 10',              'Rack cavi',         'quantita',     12,   1.8,    50.00,  2.50, '',      '307396'),
      ('CAV', 'Cavo Speakon NL4 – 10 m',       'pro snake',       'Speaker Cable 4x2,5','Rack cavi',         'quantita',     24,   1.3,    32.00,  1.50, '',      '591808'),
      ('CAV', 'Cavo Speakon NL4 – 20 m',       'pro snake',       'Speaker Cable 4x2,5','Rack cavi',         'quantita',     12,   2.5,    50.00,  2.00, '',      '591808'),
      ('CAV', 'Cavo di rete Cat6 – 50 m',      'pro snake',       'CAT6E 50 m',         'Rack cavi',         'quantita',      6,   2.6,    60.00,  4.00, '',      '424076'),
      ('CAV', 'Cavo SDI 3G – 50 m',            'Sommer Cable',    'Vector Plus HD-SDI', 'Rack cavi',         'quantita',      4,   2.4,    90.00,  4.00, '',      '492635'),
      ('CAV', 'Cavo HDMI 2.0 – 10 m',          'PureLink',        'PI1000-100',         'Rack cavi',         'quantita',      6,   0.5,    60.00,  2.00, '',      '406976'),

      -- =================== DISTRIBUZIONE CORRENTE ===================
      ('COR', 'Quadro elettrico 63A trifase',  'Botex',           'PSA 631',            'Gabbia corrente',   'serializzato',  2,  28.0,  1500.00, 60.00, 'Q63',   '258281'),
      ('COR', 'Quadro elettrico 32A → 16A',    'Botex',           'Power Splitter 32',  'Gabbia corrente',   'serializzato',  4,  12.0,   450.00, 25.00, 'Q32',   '420158'),
      ('COR', 'Cavo CEE 16A 5 poli – 10 m',    'Stairville',      'CEE 16A 2,5 mm² Grip','Gabbia corrente',  'quantita',     10,   3.0,    55.00,  2.00, '',      '478474'),
      ('COR', 'Cavo CEE 32A 5 poli – 25 m',    'Stairville',      'CEE 32A 6 mm² Grip', 'Gabbia corrente',   'quantita',      8,  12.0,   180.00,  6.00, '',      '478508'),
      ('COR', 'Cavo CEE 63A 5 poli – 25 m',    'PCE',             'CEE 63A',            'Gabbia corrente',   'quantita',      4,  26.0,   420.00, 12.00, '',      '531544'),
      ('COR', 'Adattatore CEE 32A → 63A',      'Stairville',      'CEE Adapter 32A-63A','Gabbia corrente',   'quantita',      4,   1.5,    60.00,  2.00, '',      '341394'),
      ('COR', 'Prolunga Schuko – 10 m',        'Stairville',      'Mains Extension MC 10 m','Gabbia corrente','quantita',    30,   1.2,    18.00,  1.00, '',      '299911'),
      ('COR', 'Ciabatta 6 prese Schuko',       'Stairville',      'Power Split 6 Way',  'Gabbia corrente',   'quantita',     30,   0.7,    15.00,  0.50, '',      '194310'),

      -- ======================== FLIGHT CASE =========================
      ('FC',  'Flight case 2x testa spot',     'Roadinger',       'Flightcase 2x',      'Zona case',         'serializzato',  4,  38.0,   400.00,  0.00, '',      '655223'),
      ('FC',  'Flight case 4x testa wash',     'Roadinger',       'Flightcase 4x',      'Zona case',         'serializzato',  2,  45.0,   550.00,  0.00, '',      '585852'),
      ('FC',  'Flight case 2x testa beam',     'Roadinger',       'Flightcase 2x',      'Zona case',         'serializzato',  3,  30.0,   380.00,  0.00, '',      '601974'),
      ('FC',  'Flight case 8x PAR LED',        'Roadinger',       'Flightcase 8x PAR',  'Zona case',         'serializzato',  2,  18.0,   300.00,  0.00, '',      '644003'),
      ('FC',  'Flight case grandMA3 compact',  'Thon',            'Case grandMA3 compact','Zona case',       'serializzato',  1,  22.0,   600.00,  0.00, '',      '607835'),
      ('FC',  'Flight case mixer QL1',         'Thon',            'Roadcase Yamaha QL1','Zona case',         'serializzato',  1,  15.0,   450.00,  0.00, '',      '338279'),
      ('FC',  'Rack 4U radiomicrofoni',        'Thomann',         'Rack Case 4U',       'Zona case',         'serializzato',  2,  12.0,   120.00,  0.00, '',      '241136'),
      ('FC',  'Flight case 2 monitor 55"',     'Thon',            'Display MultiCase 55" 2in1','Zona case',  'serializzato',  2,  40.0,   650.00,  0.00, '',      '304035'),
      ('FC',  'Cassone cavi 98x40x48',         'Flyht Pro',       'Cable Case 98x40x48','Zona case',         'serializzato',  6,  25.0,   280.00,  0.00, '',      '424636'),

      -- =========================== VARIE ============================
      ('VAR', 'Ricetrasmittente',              'Midland',         'D10 DMR',            'Laboratorio',       'serializzato',  8,   0.4,   180.00,  8.00, 'D10',   '650929'),
      ('VAR', 'Intercom wireless (set 4 cuffie)','Hollyland',     'Solidcom SE Pro 4S', 'Laboratorio',       'serializzato',  1,   3.0,  1500.00, 60.00, 'HSC',   '641232'),
      ('VAR', 'Pedana palco 2x1 m',            'Stairville',      'Tour Stage Platform 2x1 m','Zona truss',  'quantita',      8,  33.0,   420.00, 15.00, '',      '295737'),
      ('VAR', 'Carrello da trasporto',         'Gravity',         'CART L 01 B',        'Zona case',         'quantita',      4,  14.0,   230.00,  5.00, '',      '545624')
    ) as t(cat, nome, marca, modello, ubic, tipo, n, peso, valore, prezzo, sn, foto)
  loop
    insert into public.articoli (
      tipo, nome, categoria_id, marca, modello, ubicazione_id,
      peso_kg, quantita_totale, foto_path, note
    )
    values (
      r.tipo::public.tipo_articolo,
      r.nome,
      (select c.id from public.categorie c where c.prefisso = r.cat),
      r.marca,
      r.modello,
      (select u.id from public.ubicazioni u where u.nome = r.ubic),
      r.peso,
      case when r.tipo = 'quantita' then r.n else 0 end,
      case when r.foto ~ '^[0-9]+$'
           then 'https://thumbs.static-thomann.de/thumb/padthumb600x600/pics/prod/' || r.foto || '.jpg'
           else nullif(r.foto, '') end,
      'Articolo di prova'
    )
    returning id into v_art;

    -- Prezzi: tabella a parte, visibile solo ai responsabili
    insert into public.articoli_prezzi (articolo_id, valore_eur, prezzo_giorno_eur)
    values (v_art, r.valore, nullif(r.prezzo, 0));

    -- Articoli serializzati: un pezzo per ogni unità, codice automatico
    -- (es. LUC-0001-01), seriale inventato e data di acquisto plausibile
    if r.tipo = 'serializzato' then
      insert into public.pezzi (articolo_id, numero_serie, data_acquisto)
      select
        v_art,
        case when r.sn <> '' then r.sn || '-' || public.zeri(1000 + i * 37, 5) end,
        date '2019-03-01' + (abs(hashtext(r.nome || i)) % 1800)
      from generate_series(1, r.n) as i;
    end if;
  end loop;

  -- -------------------------------------------------------------------
  -- Un paio di pezzi in manutenzione, per vedere come appaiono
  -- -------------------------------------------------------------------
  select p.id, p.articolo_id into v_pezzo, v_art
  from public.pezzi p join public.articoli a on a.id = p.articolo_id
  where a.modello = 'Ultimo Sharpy' and a.note = 'Articolo di prova'
  order by p.codice desc limit 1;

  update public.pezzi set stato = 'manutenzione', note = 'Lampada che non si accende' where id = v_pezzo;
  insert into public.manutenzioni (articolo_id, pezzo_id, problema, riparatore_tipo, riparatore_nome)
  values (v_art, v_pezzo, 'Lampada che non si accende', 'esterno', 'Laboratorio assistenza Claypaky');
  insert into public.movimenti (tipo, articolo_id, pezzo_id, note)
  values ('guasto', v_art, v_pezzo, 'Lampada che non si accende');

  select p.id, p.articolo_id into v_pezzo, v_art
  from public.pezzi p join public.articoli a on a.id = p.articolo_id
  where a.modello = 'SM58' and a.note = 'Articolo di prova'
  order by p.codice desc limit 1;

  update public.pezzi set stato = 'manutenzione', note = 'Griglia ammaccata, suono ovattato' where id = v_pezzo;
  insert into public.manutenzioni (articolo_id, pezzo_id, problema, riparatore_tipo)
  values (v_art, v_pezzo, 'Griglia ammaccata, suono ovattato', 'interno');
  insert into public.movimenti (tipo, articolo_id, pezzo_id, note)
  values ('guasto', v_art, v_pezzo, 'Griglia ammaccata, suono ovattato');
end;
$$;

commit;

-- Riepilogo: quanti articoli e pezzi sono stati creati per categoria
select c.nome as categoria,
       count(distinct a.id) as articoli,
       count(p.id) as pezzi_serializzati,
       coalesce(sum(a.quantita_totale) filter (where a.tipo = 'quantita'), 0) as pezzi_a_quantita
from public.categorie c
left join public.articoli a on a.categoria_id = c.id and a.note = 'Articolo di prova'
left join public.pezzi p on p.articolo_id = a.id
group by c.nome, c.ordine
order by c.ordine;
