-- =====================================================================
--  PLANIMETRIE DI PROVA
--  File: supabase/dati_prova/planimetrie_prova.sql
--
--  Aggiunge planimetrie disegnate (senza immagine di riferimento) ai
--  prossimi lavori di prova, per vedere subito il modulo planimetrie:
--    - «Sala ricevimento (prova)»: sala 24 × 14 m con palco, pilastri,
--      porte, finestre, due uscite di sicurezza, regia, area catering;
--      con l'ALLESTIMENTO: «Ring palco» 9,29 × 4,29 m in asse a 5 m su 4
--      torri ground support da 3 + 2 m (base sotto, cubo in cima),
--      con teste mobili wash/spot/beam e blinder appesi; «Americana pista»
--      dritta di 8 m a 4,5 m su 2 motori, con 4 PAR appesi; due torri da
--      3 m in piedi da sole ai lati dell'ingresso; PAR a terra,
--      line array e sub ai lati, monitor sul palco, mixer e console luci
--      in regia, ledwall 6 × 3,5 m. I tipi della legenda sono collegati
--      agli articoli del magazzino di prova (se ci sono); il ledwall no,
--      così si vede come appare un tipo «da scegliere»;
--      e con la GENTE: band sul palco, tecnici in regia, tavoli tondi,
--      pubblico in pista, bancone e camerieri;
--    - «Giardino (prova)»: spazio all'aperto 40 × 25 m con palco,
--      accessi, fontana e gli OGGETTI DA EVENTO: transenne, 168 posti
--      (metà occupati), band sul palco, sicurezza, gente in piedi,
--      gazebo con il bancone, bagni chimici, generatore, torre faro,
--      furgone, camion, ambulanza e alberi.
--  La sala va sui due lavori di prova più vicini, il giardino solo sul
--  primo. Le misure sono scritte a mano: la scala è già verificata.
--
--  COME SI USA
--  Supabase → SQL Editor → "New query" → incolla TUTTO il file → "Run".
--  Prima devono essere stati eseguiti:
--    - le migrazioni fino a 0015_planimetrie_oggetti.sql
--    - supabase/dati_prova/magazzino_prova.sql e lavori_prova.sql
--
--  PER TOGLIERLE: supabase/dati_prova/rimuovi_planimetrie_prova.sql
--  (oppure rimuovi_lavori_prova.sql, che toglie i lavori di prova e con
--  loro tutte le loro planimetrie).
-- =====================================================================

begin;

-- Piccoli aiuti per scrivere il disegno (JSON in metri, come lo salva l'app).
-- Sono funzioni temporanee: alla fine del file si cancellano.
create or replace function pg_temp.base(p_tipo text, p_etichetta text) returns jsonb language sql as $$
  select jsonb_build_object('id', gen_random_uuid()::text, 'livello', 'ambiente', 'tipo', p_tipo, 'etichetta', p_etichetta, 'note', '')
$$;
create or replace function pg_temp.pt(p_x numeric, p_y numeric) returns jsonb language sql as $$
  select jsonb_build_object('x', p_x, 'y', p_y)
$$;
create or replace function pg_temp.parete(p_punti jsonb, p_chiusa boolean, p_spessore numeric, p_altezza numeric default 4) returns jsonb language sql as $$
  select pg_temp.base('parete', '') || jsonb_build_object('punti', p_punti, 'chiusa', p_chiusa, 'spessore', p_spessore, 'altezza', p_altezza)
$$;
create or replace function pg_temp.zona(p_punti jsonb, p_genere text, p_etichetta text) returns jsonb language sql as $$
  select pg_temp.base('zona', p_etichetta) || jsonb_build_object('punti', p_punti, 'genere', p_genere)
$$;
create or replace function pg_temp.rett(p_x0 numeric, p_y0 numeric, p_x1 numeric, p_y1 numeric) returns jsonb language sql as $$
  select jsonb_build_array(pg_temp.pt(p_x0, p_y0), pg_temp.pt(p_x1, p_y0), pg_temp.pt(p_x1, p_y1), pg_temp.pt(p_x0, p_y1))
$$;
-- rotazione in gradi, in senso orario; per le aperture il lato +y è "dentro"
create or replace function pg_temp.oggetto(p_tipo text, p_x numeric, p_y numeric, p_larghezza numeric, p_profondita numeric, p_rotazione numeric, p_etichetta text) returns jsonb language sql as $$
  select pg_temp.base(p_tipo, p_etichetta) || jsonb_build_object('x', p_x, 'y', p_y, 'larghezza', p_larghezza, 'profondita', p_profondita, 'rotazione', p_rotazione, 'specchio', false)
$$;
-- oggetto da evento (arredi.ts): un ostacolo con il suo modello; larghezza e profondità dicono quanti pezzi sono
create or replace function pg_temp.arredo(p_modello text, p_x numeric, p_y numeric, p_larghezza numeric, p_profondita numeric, p_rotazione numeric, p_altezza numeric) returns jsonb language sql as $$
  select pg_temp.oggetto('ostacolo', p_x, p_y, p_larghezza, p_profondita, p_rotazione, '') || jsonb_build_object('modello', p_modello, 'altezza', p_altezza)
$$;
create or replace function pg_temp.quota(p_a jsonb, p_b jsonb) returns jsonb language sql as $$
  select pg_temp.base('quota', '') || jsonb_build_object('a', p_a, 'b', p_b)
$$;
create or replace function pg_temp.testo(p_x numeric, p_y numeric, p_altezza numeric, p_testo text) returns jsonb language sql as $$
  select pg_temp.base('testo', p_testo) || jsonb_build_object('x', p_x, 'y', p_y, 'altezza', p_altezza, 'rotazione', 0)
$$;
create or replace function pg_temp.documento(p_elementi jsonb, p_voci jsonb default '[]') returns jsonb language sql as $$
  select jsonb_build_object('versione', 6, 'elementi', p_elementi, 'voci', p_voci, 'sfondo', null, 'scalaVerificata', true)
$$;
-- Allestimento: articolo del magazzino (null se non c'è), tipo della legenda, apparecchio
create or replace function pg_temp.art(p_modello text) returns jsonb language sql as $$
  select jsonb_build_object('id', a.id::text, 'nome', a.nome, 'codice', a.codice_interno)
    from public.articoli a where a.modello = p_modello order by a.created_at limit 1
$$;
create or replace function pg_temp.voce(p_sigla text, p_nome text, p_famiglia text, p_simbolo text, p_colore text, p_articolo jsonb,
                                        p_larghezza numeric, p_profondita numeric, p_alto numeric) returns jsonb language sql as $$
  select jsonb_build_object('id', gen_random_uuid()::text, 'sigla', p_sigla, 'nome', p_nome, 'famiglia', p_famiglia, 'simbolo', p_simbolo,
    'colore', p_colore, 'articolo', p_articolo, 'larghezza', p_larghezza, 'profondita', p_profondita, 'alto', p_alto,
    'pezzi', '[]'::jsonb, 'angolo', null, 'cubo', null, 'giunto', 'cubo', 'braccio', 0.5, 'campata', 6,
    'base', null, 'sleeve', null, 'top', null, 'altezzaMin', 0, 'altezzaMax', 0, 'portata', 0, 'accessori', '[]'::jsonb)
$$;
-- pezzi d'americana (diritti: raggio 0) per i modelli che ci sono nel magazzino
create or replace function pg_temp.pezzi(p_modelli text[], p_lunghezze numeric[]) returns jsonb language sql as $$
  select coalesce(jsonb_agg(jsonb_build_object('articolo', pg_temp.art(m), 'lunghezza', l, 'raggio', 0) order by l desc), '[]'::jsonb)
    from unnest(p_modelli, p_lunghezze) v(m, l)
   where pg_temp.art(m) is not null
$$;
-- struttura: una spezzata di nodi (chiusa = ring), tutta alla stessa quota, con i suoi sostegni
create or replace function pg_temp.struttura(p_voce jsonb, p_nome text, p_quota numeric, p_nodi jsonb, p_chiusa boolean, p_sostegni jsonb) returns jsonb language sql as $$
  select pg_temp.base('struttura', '') || jsonb_build_object('livello', 'allestimento', 'voce', p_voce ->> 'id', 'nome', p_nome, 'quota', p_quota,
    'nodi', p_nodi,
    'lati', (select jsonb_agg(jsonb_build_object('a', i, 'b', (i + 1) % jsonb_array_length(p_nodi), 'curva', 0) order by i)
               from generate_series(0, jsonb_array_length(p_nodi) - case when p_chiusa then 1 else 2 end) i),
    'sostegni', p_sostegni, 'modello', null, 'bloccata', false, 'nascosta', false)
$$;
-- sostegno (torre, motore…) sul lato p_lato, a p_t della sua lunghezza (0 = sul nodo d'inizio)
create or replace function pg_temp.sostegno(p_voce jsonb, p_numero integer, p_lato integer, p_t numeric) returns jsonb language sql as $$
  select jsonb_build_object('id', gen_random_uuid()::text, 'voce', p_voce ->> 'id', 'numero', p_numero, 'lato', p_lato, 't', p_t)
$$;
-- quota = altezza da terra del fondo; per un apparecchio appeso: quota dell'americana meno il suo ingombro
create or replace function pg_temp.app(p_voce jsonb, p_numero integer, p_x numeric, p_y numeric, p_rotazione numeric, p_quota numeric,
                                       p_quantita integer default 1, p_larghezza numeric default null, p_alto numeric default null) returns jsonb language sql as $$
  select pg_temp.base('apparecchio', '') || jsonb_build_object('livello', 'allestimento', 'voce', p_voce ->> 'id', 'numero', p_numero,
    'x', p_x, 'y', p_y, 'rotazione', p_rotazione, 'quota', p_quota, 'quantita', p_quantita,
    'larghezza', coalesce(p_larghezza, (p_voce ->> 'larghezza')::numeric), 'profondita', (p_voce ->> 'profondita')::numeric,
    'alto', coalesce(p_alto, (p_voce ->> 'alto')::numeric))
$$;
create or replace function pg_temp.appeso(p_voce jsonb, p_numero integer, p_x numeric, p_y numeric, p_quota_americana numeric) returns jsonb language sql as $$
  select pg_temp.app(p_voce, p_numero, p_x, p_y, 0, round(p_quota_americana - (p_voce ->> 'alto')::numeric, 2))
$$;

do $$
declare
  v_lavori uuid[];
  v_sala   jsonb;
  v_prato  jsonb;
  v_voci   jsonb;
  v_t1 jsonb; v_t2 jsonb; v_t3 jsonb; v_l1 jsonb; v_l2 jsonb; v_l3 jsonb; v_l4 jsonb; v_l5 jsonb; v_l6 jsonb;
  v_a1 jsonb; v_a2 jsonb; v_a3 jsonb; v_a4 jsonb; v_v1 jsonb;
  i        integer;
begin
  if to_regclass('public.planimetrie') is null then
    raise exception 'Manca la tabella delle planimetrie: esegui prima la migrazione 0012_planimetrie.sql';
  end if;
  if not exists (select 1 from pg_constraint where conname = 'planimetrie_voci') then
    raise exception 'Manca l''allestimento delle planimetrie: esegui prima la migrazione 0013_planimetrie_allestimento.sql';
  end if;
  if not exists (select 1 from pg_constraint where conname = 'planimetrie_torri') then
    raise exception 'Mancano le torri a pezzi delle planimetrie: esegui prima la migrazione 0014_planimetrie_torri.sql';
  end if;
  if not exists (select 1 from pg_constraint where conname = 'planimetrie_oggetti') then
    raise exception 'Mancano gli oggetti da evento delle planimetrie: esegui prima la migrazione 0015_planimetrie_oggetti.sql';
  end if;
  if not exists (select 1 from public.lavori where note = 'Lavoro di prova') then
    raise exception 'Carica prima i lavori di prova (lavori_prova.sql)';
  end if;
  if exists (
    select 1 from public.planimetrie p join public.lavori l on l.id = p.lavoro_id
     where l.note = 'Lavoro di prova' and p.nome like '%(prova)'
  ) then
    raise exception 'Le planimetrie di prova sono già state caricate. Per ricaricarle esegui prima rimuovi_planimetrie_prova.sql';
  end if;

  -- i due lavori di prova più vicini ancora da fare (se non ce ne sono: gli ultimi)
  select array_agg(id) into v_lavori from (
    select id from public.lavori
     where note = 'Lavoro di prova' and stato in ('opzione', 'confermato') and data_uscita >= now()
     order by data_uscita limit 2
  ) x;
  if coalesce(array_length(v_lavori, 1), 0) = 0 then
    select array_agg(id) into v_lavori from (
      select id from public.lavori where note = 'Lavoro di prova' order by data_uscita desc limit 2
    ) x;
  end if;

  -- Legenda dell'allestimento (colori nell'ordine dell'app)
  -- T1 americana: cubi dove gira (c'è anche l'angolo a 2 vie, da scegliere nel tipo);
  -- campata indicativa 10 m (scritta dal service secondo le tabelle del costruttore)
  v_t1 := pg_temp.voce('T1', 'Americana quadra 29 cm', 'struttura', 'americana', '#2563eb', null, 0.29, 0.29, 0.29)
    || jsonb_build_object(
         'pezzi', pg_temp.pezzi(array['F34300', 'F34200', 'F34100', 'F34050'], array[3.0, 2.0, 1.0, 0.5]),
         'cubo', pg_temp.art('F34 Multi BoxCorner'),
         'angolo', pg_temp.art('F34C21'),
         'giunto', 'cubo',
         'campata', 10);
  -- T2 torre ground support: i pezzi verticali sono quelli dell'americana, con la base (in cima il cubo dell'americana)
  v_t2 := pg_temp.voce('T2', 'Torre ground support', 'struttura', 'torre', '#16a34a', null, 0.29, 0.29, 0.29)
    || jsonb_build_object(
         'pezzi', pg_temp.pezzi(array['F34300', 'F34200', 'F34100', 'F34050'], array[3.0, 2.0, 1.0, 0.5]),
         'base', pg_temp.art('Baseplate Multi 80x80'));
  -- T3 motore: per ogni punto una fascia, due grilli e un cavo di sicurezza
  v_t3 := pg_temp.voce('T3', 'Paranco 500 kg', 'struttura', 'motore', '#ea580c', pg_temp.art('D8+ Ultra DC 500 kg'), 0.3, 0.3, 0.45)
    || jsonb_build_object(
         'portata', 500,
         'accessori', (select coalesce(jsonb_agg(jsonb_build_object('articolo', pg_temp.art(m), 'quantita', q)), '[]'::jsonb)
                         from (values ('Round Sling WSL-20', 1), ('Shackle 3,25 t HC2', 2), ('Safety 60 cm/4 mm', 1)) v(m, q)
                        where pg_temp.art(m) is not null));
  v_l1 := pg_temp.voce('L1', 'Testa mobile wash', 'luci', 'testa-wash', '#dc2626', pg_temp.art('EVOS W7'), 0.4, 0.3, 0.52);
  v_l2 := pg_temp.voce('L2', 'Testa mobile spot', 'luci', 'testa-spot', '#9333ea', pg_temp.art('Auro Spot Z300'), 0.42, 0.32, 0.62);
  v_l3 := pg_temp.voce('L3', 'Testa mobile beam', 'luci', 'testa-beam', '#0891b2', pg_temp.art('Ultimo Sharpy'), 0.36, 0.3, 0.56);
  v_l4 := pg_temp.voce('L4', 'Blinder 2 luci', 'luci', 'blinder', '#c026d3', pg_temp.art('Stage Blinder 2 DMX'), 0.5, 0.2, 0.26);
  v_l5 := pg_temp.voce('L5', 'PAR LED', 'luci', 'par', '#a16207', pg_temp.art('Flat Pro 18 G2'), 0.28, 0.24, 0.3);
  v_a1 := pg_temp.voce('A1', 'Line array', 'audio', 'line-array', '#475569', pg_temp.art('HDL 20-A'), 0.7, 0.5, 0.3);
  v_a2 := pg_temp.voce('A2', 'Subwoofer 18"', 'audio', 'sub', '#0f766e', pg_temp.art('SUB 8006-AS'), 0.6, 0.75, 0.55);
  v_a3 := pg_temp.voce('A3', 'Monitor da palco', 'audio', 'monitor', '#be123c', pg_temp.art('NX 12-SMA'), 0.55, 0.45, 0.34);
  v_a4 := pg_temp.voce('A4', 'Mixer audio', 'audio', 'console', '#4338ca', pg_temp.art('QL1'), 0.9, 0.6, 0.2);
  v_l6 := pg_temp.voce('L6', 'Console luci', 'luci', 'console', '#2563eb', pg_temp.art('grandMA3 compact'), 0.9, 0.6, 0.2);
  -- nessun ledwall nel magazzino di prova: resta «da scegliere»
  v_v1 := pg_temp.voce('V1', 'Ledwall (modulo 50 × 50)', 'video', 'ledwall', '#dc2626', null, 0.5, 0.1, 0.5);
  v_voci := jsonb_build_array(v_t1, v_t2, v_t3, v_l1, v_l2, v_l3, v_l4, v_l5, v_l6, v_a1, v_a2, v_a3, v_a4, v_v1);

  v_sala := jsonb_build_array(
    pg_temp.parete(pg_temp.rett(0, 0, 24, 14), true, 0.3, 6),
    pg_temp.oggetto('palco', 12, 2.3, 8, 4, 0, ''),
    pg_temp.oggetto('pilastro', 6, 5, 0.4, 0.4, 0, ''),
    pg_temp.oggetto('pilastro', 18, 5, 0.4, 0.4, 0, ''),
    pg_temp.oggetto('pilastro', 6, 10, 0.4, 0.4, 0, ''),
    pg_temp.oggetto('pilastro', 18, 10, 0.4, 0.4, 0, ''),
    pg_temp.oggetto('porta', 12, 14, 1.4, 0.3, 180, 'Ingresso'),
    pg_temp.oggetto('porta', 24, 3, 0.9, 0.3, 90, 'Servizio'),
    pg_temp.oggetto('uscita', 0, 9, 1.2, 0.3, -90, ''),
    pg_temp.oggetto('uscita', 24, 10, 1.2, 0.3, 90, ''),
    pg_temp.oggetto('finestra', 4, 14, 1.5, 0.3, 0, ''),
    pg_temp.oggetto('finestra', 20, 14, 1.5, 0.3, 0, ''),
    pg_temp.zona(pg_temp.rett(10.5, 10, 13.5, 12), 'tecnica', 'Regia'),
    pg_temp.zona(pg_temp.rett(1, 11, 5, 13.5), 'riservata', 'Catering'),
    pg_temp.testo(12, 7.5, 0.8, 'Pista da ballo'),
    pg_temp.quota(pg_temp.pt(0, -1.5), pg_temp.pt(24, -1.5)),
    -- ring sopra il palco: 9,29 × 4,29 m in asse (tra i cubi lati di 9 m e 4 m: 3 × 3 m e 3 + 1 m), a 5 m,
    -- su 4 torri ground support agli angoli (sostegno sul nodo d'inizio di ogni lato)
    pg_temp.struttura(v_t1, 'Ring palco', 5, pg_temp.rett(7.355, 0.455, 16.645, 4.745), true,
      jsonb_build_array(pg_temp.sostegno(v_t2, 1, 0, 0), pg_temp.sostegno(v_t2, 2, 1, 0), pg_temp.sostegno(v_t2, 3, 2, 0), pg_temp.sostegno(v_t2, 4, 3, 0)))
      -- torri alte 5 m: 3 + 2 (più la base; in cima il cubo, che le unisce al ring)
      || jsonb_build_object('torri', jsonb_build_object(v_t2 ->> 'id', jsonb_build_array(3, 2))),
    -- due torri in piedi da sole ai lati dell'ingresso: un pezzo da 3 m e la base
    pg_temp.app(v_t2, 5, 10.5, 13, 0, 0, 1, null, 3) || jsonb_build_object('pezzi', jsonb_build_array(3)),
    pg_temp.app(v_t2, 6, 13.5, 13, 0, 0, 1, null, 3) || jsonb_build_object('pezzi', jsonb_build_array(3)),
    -- lato davanti del ring: wash e blinder verso il pubblico
    pg_temp.appeso(v_l1, 1, 8.25, 4.745, 5), pg_temp.appeso(v_l1, 2, 9.75, 4.745, 5), pg_temp.appeso(v_l1, 3, 11.25, 4.745, 5),
    pg_temp.appeso(v_l1, 4, 12.75, 4.745, 5), pg_temp.appeso(v_l1, 5, 14.25, 4.745, 5), pg_temp.appeso(v_l1, 6, 15.75, 4.745, 5),
    pg_temp.appeso(v_l4, 1, 9, 4.745, 5), pg_temp.appeso(v_l4, 2, 15, 4.745, 5),
    -- lato dietro: spot e beam
    pg_temp.appeso(v_l2, 1, 9, 0.455, 5), pg_temp.appeso(v_l2, 2, 11, 0.455, 5), pg_temp.appeso(v_l2, 3, 13, 0.455, 5), pg_temp.appeso(v_l2, 4, 15, 0.455, 5),
    pg_temp.appeso(v_l3, 1, 10, 0.455, 5), pg_temp.appeso(v_l3, 2, 12, 0.455, 5), pg_temp.appeso(v_l3, 3, 14, 0.455, 5),
    -- americana dritta sopra la pista: 8 m (3 + 3 + 2) a 4,5 m su due motori a 1 m dalle estremità, con 4 PAR
    pg_temp.struttura(v_t1, 'Americana pista', 4.5, jsonb_build_array(pg_temp.pt(8, 8.5), pg_temp.pt(16, 8.5)), false,
      jsonb_build_array(pg_temp.sostegno(v_t3, 1, 0, 0.125), pg_temp.sostegno(v_t3, 2, 0, 0.875))),
    pg_temp.appeso(v_l5, 9, 9.5, 8.5, 4.5), pg_temp.appeso(v_l5, 10, 11, 8.5, 4.5), pg_temp.appeso(v_l5, 11, 13, 8.5, 4.5), pg_temp.appeso(v_l5, 12, 14.5, 8.5, 4.5),
    -- PAR a terra contro i muri laterali (illuminano il muro)
    pg_temp.app(v_l5, 1, 0.5, 2, 90, 0), pg_temp.app(v_l5, 2, 0.5, 4.5, 90, 0), pg_temp.app(v_l5, 3, 0.5, 7, 90, 0), pg_temp.app(v_l5, 4, 0.5, 11, 90, 0),
    pg_temp.app(v_l5, 5, 23.5, 1.5, -90, 0), pg_temp.app(v_l5, 6, 23.5, 5, -90, 0), pg_temp.app(v_l5, 7, 23.5, 7, -90, 0), pg_temp.app(v_l5, 8, 23.5, 12, -90, 0),
    -- audio: cluster di 4 line array per lato, sub a terra, monitor sul palco (alto 1 m) verso i musicisti
    pg_temp.app(v_a1, 1, 6.5, 4.5, 0, 4.5, 4), pg_temp.app(v_a1, 2, 17.5, 4.5, 0, 4.5, 4),
    pg_temp.app(v_a2, 1, 6.5, 5.3, 0, 0, 2), pg_temp.app(v_a2, 2, 17.5, 5.3, 0, 0, 2),
    pg_temp.app(v_a3, 1, 9.5, 3.8, 180, 1), pg_temp.app(v_a3, 2, 11, 3.8, 180, 1), pg_temp.app(v_a3, 3, 13, 3.8, 180, 1), pg_temp.app(v_a3, 4, 14.5, 3.8, 180, 1),
    -- regia
    pg_temp.app(v_a4, 1, 11.4, 11, 0, 0.8), pg_temp.app(v_l6, 1, 12.6, 11, 0, 0.8),
    -- ledwall in fondo al palco: 12 × 7 moduli (6 × 3,5 m)
    pg_temp.app(v_v1, 1, 12, 0.6, 0, 1, 1, 6, 3.5),
    -- la band sul palco, con gli amplificatori
    pg_temp.arredo('batterista', 12, 1.9, 2, 1.8, 0, 1.45), pg_temp.arredo('bassista', 9.7, 2.6, 1.6, 0.6, 0, 1.75),
    pg_temp.arredo('chitarrista', 14.3, 2.5, 1.3, 0.6, 0, 1.75), pg_temp.arredo('tastierista', 9.3, 1.5, 1.3, 1, 0, 1.75),
    pg_temp.arredo('cantante', 12, 3.35, 0.9, 0.65, 0, 1.75), pg_temp.arredo('cassabasso', 10.5, 1.2, 0.65, 0.45, 0, 1.4),
    pg_temp.arredo('ampli', 14.3, 1.4, 0.7, 0.3, 0, 0.6),
    -- tavoli tondi ai lati, gente in pista
    pg_temp.arredo('tondo', 2.7, 2.6, 3, 3, 0, 0.75), pg_temp.arredo('tondo', 2.7, 6, 3, 3, 0, 0.75),
    pg_temp.arredo('tondo', 20.8, 2.6, 3, 3, 0, 0.75), pg_temp.arredo('tondo', 20.8, 6, 3, 3, 0, 0.75),
    pg_temp.arredo('tondo', 20.8, 12, 3, 3, 0, 0.75), pg_temp.arredo('pubblico', 12, 6, 5.6, 1.4, 180, 1.75),
    pg_temp.arredo('pubblico', 12, 9, 5.6, 1.4, 180, 1.75), pg_temp.arredo('persona', 8.2, 7.5, 0.6, 0.4, -90, 1.75),
    pg_temp.arredo('donna', 8.9, 7.5, 0.6, 0.4, 90, 1.68),
    -- tavolo e tecnici in regia
    pg_temp.arredo('tavolo', 12, 11, 2, 0.8, 180, 0.8), pg_temp.arredo('tecnico', 11.4, 11.7, 0.6, 0.4, 180, 1.8),
    pg_temp.arredo('tecnico', 12.6, 11.7, 0.6, 0.4, 180, 1.8),
    -- catering: bancone, camerieri e ospiti
    pg_temp.arredo('bancone', 3, 11.6, 3, 0.7, 180, 1.1), pg_temp.arredo('cameriere', 3, 12.6, 0.9, 0.85, 180, 1.75),
    pg_temp.arredo('persona', 2.3, 10.7, 0.6, 0.4, 0, 1.75), pg_temp.arredo('donna', 3.4, 10.7, 0.6, 0.4, 0, 1.68),
    pg_temp.arredo('cameriere', 16.4, 11.6, 0.9, 0.85, 180, 1.75)
  );

  v_prato := jsonb_build_array(
    pg_temp.zona(pg_temp.rett(0, 0, 40, 25), 'area', 'Prato'),
    pg_temp.zona(pg_temp.rett(0, 22, 40, 25), 'passaggio', 'Corsia mezzi'),
    pg_temp.zona(pg_temp.rett(34, 1, 38, 4), 'tecnica', 'Generatore'),
    pg_temp.oggetto('palco', 20, 4, 10, 6, 0, ''),
    pg_temp.oggetto('ostacolo', 30, 14, 3, 3, 0, 'Fontana'),
    -- la band sul palco e due addetti alla sicurezza davanti
    pg_temp.arredo('batterista', 20, 3, 2, 1.8, 0, 1.45), pg_temp.arredo('bassista', 17.4, 4.3, 1.6, 0.6, 0, 1.75),
    pg_temp.arredo('chitarrista', 22.7, 4.3, 1.3, 0.6, 0, 1.75), pg_temp.arredo('tastierista', 16.7, 2.4, 1.3, 1, 0, 1.75),
    pg_temp.arredo('sassofonista', 24.1, 5.2, 0.65, 0.95, 0, 1.75), pg_temp.arredo('cantante', 20, 5.6, 0.9, 0.65, 0, 1.75),
    pg_temp.arredo('cassabasso', 18.3, 2.8, 0.65, 0.45, 0, 1.4), pg_temp.arredo('ampli', 22.7, 3, 0.7, 0.3, 0, 0.6),
    pg_temp.arredo('sicurezza', 17, 7.6, 0.65, 0.45, 0, 1.8), pg_temp.arredo('sicurezza', 23, 7.6, 0.65, 0.45, 0, 1.8),
    -- pubblico: transenne antipanico, due blocchi di posti (le prime 3 file occupate), gente in piedi dietro;
    -- poi il bar sotto due gazebo, i servizi, le transenne verso la corsia dei mezzi e i mezzi
    pg_temp.arredo('antipanico', 20, 8.8, 12, 1.2, 0, 1.2), pg_temp.arredo('seduta', 15.5, 12.15, 7, 2.7, 180, 1.35),
    pg_temp.arredo('seduta', 24, 12.15, 7, 2.7, 180, 1.35), pg_temp.arredo('sedie', 15.5, 14.85, 7, 2.7, 180, 0.85),
    pg_temp.arredo('sedie', 24, 14.85, 7, 2.7, 180, 0.85), pg_temp.arredo('carrozzina', 11.3, 11.5, 0.65, 1.05, 180, 1.4),
    pg_temp.arredo('pubblico', 19.75, 17.6, 8.4, 1.4, 180, 1.75), pg_temp.arredo('gazebo', 37.5, 12, 6, 3, 90, 3.1),
    pg_temp.arredo('bancone', 36.8, 12, 5, 0.7, 90, 1.1), pg_temp.arredo('cameriere', 37.8, 11, 0.9, 0.85, 90, 1.75),
    pg_temp.arredo('cameriere', 37.8, 13, 0.9, 0.85, 90, 1.75), pg_temp.arredo('persona', 35.9, 10.7, 0.6, 0.4, -90, 1.75),
    pg_temp.arredo('donna', 35.9, 12.4, 0.6, 0.4, -90, 1.68), pg_temp.arredo('bambino', 28.2, 16.2, 0.4, 0.3, -130, 1.2),
    pg_temp.arredo('bambino', 28.9, 16.6, 0.4, 0.3, 170, 1.2), pg_temp.arredo('donna', 27.9, 15.3, 0.6, 0.4, 0, 1.68),
    pg_temp.arredo('bagno', 1.2, 17, 5.75, 1.2, -90, 2.3), pg_temp.arredo('generatore', 36, 2.5, 3, 1.2, 0, 1.75),
    pg_temp.arredo('estintore', 33.7, 2.5, 0.3, 0.3, 0, 0.95), pg_temp.arredo('torrefaro', 37.5, 19, 2, 2, 0, 7),
    pg_temp.arredo('tecnico', 33.4, 3.5, 0.6, 0.4, -90, 1.8), pg_temp.arredo('albero', 7, 17, 4, 4, 0, 6),
    pg_temp.arredo('albero', 9.5, 19.5, 3.5, 3.5, 0, 5), pg_temp.arredo('transenna', 8.75, 21.7, 17.5, 0.5, 0, 1.1),
    pg_temp.arredo('transenna', 31.25, 21.7, 17.5, 0.5, 0, 1.1), pg_temp.arredo('sicurezza', 18.1, 22.4, 0.65, 0.45, 0, 1.8),
    pg_temp.arredo('sicurezza', 21.9, 22.4, 0.65, 0.45, 0, 1.8), pg_temp.arredo('ambulanza', 5, 23.5, 2.35, 6, 90, 2.7),
    pg_temp.arredo('furgone', 12.5, 23.5, 2.35, 5.9, 90, 2.5), pg_temp.arredo('camion', 29, 23.5, 2.85, 9, 90, 3.7),
    pg_temp.oggetto('accesso', 20, 25, 3, 0.3, 180, 'Ingresso pubblico'),
    pg_temp.oggetto('accesso', 40, 23.5, 3, 0.3, 90, 'Carico'),
    pg_temp.oggetto('uscita', 0, 12, 2, 0.3, -90, ''),
    pg_temp.quota(pg_temp.pt(0, -1.5), pg_temp.pt(40, -1.5)),
    pg_temp.quota(pg_temp.pt(-1.5, 0), pg_temp.pt(-1.5, 25))
  );

  for i in 1 .. array_length(v_lavori, 1) loop
    insert into public.planimetrie (lavoro_id, nome, origine, documento)
    values (v_lavori[i], 'Sala ricevimento (prova)', 'disegno', pg_temp.documento(v_sala, v_voci));
  end loop;
  insert into public.planimetrie (lavoro_id, nome, origine, documento)
  values (v_lavori[1], 'Giardino (prova)', 'disegno', pg_temp.documento(v_prato));

  raise notice 'Planimetrie di prova caricate su % lavori', array_length(v_lavori, 1);
end $$;

drop function pg_temp.sostegno(jsonb, integer, integer, numeric),
  pg_temp.struttura(jsonb, text, numeric, jsonb, boolean, jsonb),
  pg_temp.pezzi(text[], numeric[]),
  pg_temp.appeso(jsonb, integer, numeric, numeric, numeric),
  pg_temp.app(jsonb, integer, numeric, numeric, numeric, numeric, integer, numeric, numeric),
  pg_temp.voce(text, text, text, text, text, jsonb, numeric, numeric, numeric), pg_temp.art(text),
  pg_temp.documento(jsonb, jsonb), pg_temp.testo(numeric, numeric, numeric, text), pg_temp.quota(jsonb, jsonb),
  pg_temp.arredo(text, numeric, numeric, numeric, numeric, numeric, numeric), pg_temp.oggetto(text, numeric, numeric, numeric, numeric, numeric, text), pg_temp.rett(numeric, numeric, numeric, numeric),
  pg_temp.zona(jsonb, text, text), pg_temp.parete(jsonb, boolean, numeric, numeric), pg_temp.pt(numeric, numeric), pg_temp.base(text, text);

commit;
