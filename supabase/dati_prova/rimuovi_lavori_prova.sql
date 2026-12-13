-- =====================================================================
--  RIMUOVI I LAVORI DI PROVA
--  File: supabase/dati_prova/rimuovi_lavori_prova.sql
--
--  Elimina i lavori con la nota "Lavoro di prova" (con materiale,
--  preventivi, carichi, rientri, verbali e planimetrie) e i clienti/fornitori con la
--  nota "Cliente di prova", e i sub-noleggi di prova (nota "Sub-noleggio
--  di prova"). I lavori, i clienti e i sub-noleggi inseriti a mano NON
--  vengono toccati.
--
--  Il materiale uscito con i lavori di prova torna in magazzino: i pezzi
--  fuori, mancanti o persi tornano disponibili, le riparazioni aperte dai
--  loro rientri vengono tolte (e i pezzi tornano disponibili), le quantità
--  date per perse tornano nell'inventario.
--
--  Supabase → SQL Editor → "New query" → incolla tutto → "Run".
-- =====================================================================

begin;

-- 0. Sub-noleggi di prova (subnoleggi_prova.sql), con le loro righe
delete from public.subnoleggi where note = 'Sub-noleggio di prova';

create temporary table lavori_da_togliere on commit drop as
  select id from public.lavori where note = 'Lavoro di prova';

-- 1. Pezzi usciti con i lavori di prova: di nuovo disponibili
update public.pezzi p
   set stato = 'disponibile'
  from public.lavoro_pezzi lp
 where lp.pezzo_id = p.id
   and lp.lavoro_id in (select id from lavori_da_togliere)
   and lp.stato in ('caricato', 'mancante', 'perso')
   and p.stato in ('fuori', 'perso');

-- 2. Riparazioni aperte dai rientri dei lavori di prova
update public.pezzi p
   set stato = 'disponibile'
  from public.manutenzioni m
 where m.pezzo_id = p.id
   and m.lavoro_id in (select id from lavori_da_togliere)
   and m.stato <> 'chiusa'
   and p.stato = 'manutenzione';
delete from public.manutenzioni
 where lavoro_id in (select id from lavori_da_togliere)
   and stato <> 'chiusa';

-- 3. Quantità date per perse: tornano nell'inventario
update public.articoli a
   set quantita_totale = a.quantita_totale + r.persi
  from (select articolo_id, sum(qta_persa) as persi
          from public.lavoro_righe
         where lavoro_id in (select id from lavori_da_togliere) and qta_persa > 0
         group by articolo_id) r
 where r.articolo_id = a.id;

-- 4. Carichi e rientri azzerati (il database impedisce di eliminare
--    materiale caricato), poi i lavori
delete from public.lavoro_pezzi where lavoro_id in (select id from lavori_da_togliere);
update public.lavoro_righe
   set qta_caricata = 0, qta_rientrata_ok = 0, qta_danneggiata = 0,
       qta_mancante = 0, qta_ritrovata = 0, qta_persa = 0
 where lavoro_id in (select id from lavori_da_togliere);

-- righe, preventivi e verbali vanno via con il lavoro
delete from public.lavori where id in (select id from lavori_da_togliere);

-- I clienti di prova usati anche in lavori veri restano (il database lo impedirebbe)
delete from public.anagrafiche a
 where a.note = 'Cliente di prova'
   and not exists (select 1 from public.lavori l where l.cliente_id = a.id)
   and not exists (select 1 from public.preventivi p where p.cliente_id = a.id)
   and not exists (select 1 from public.subnoleggi s where s.fornitore_id = a.id);

commit;
