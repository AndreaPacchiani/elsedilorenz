-- =====================================================================
--  RIMUOVI IL MAGAZZINO DI PROVA
--  File: supabase/dati_prova/rimuovi_magazzino_prova.sql
--
--  Elimina tutti gli articoli con la nota "Articolo di prova", con i loro
--  pezzi, manutenzioni e storico. Il materiale inserito a mano NON viene
--  toccato. Le ubicazioni restano.
--
--  Supabase → SQL Editor → "New query" → incolla tutto → "Run".
--
--  Toglie anche i lavori e i sub-noleggi di prova, che usano questo
--  materiale. Se un articolo di prova è stato usato in un lavoro VERO o
--  in un sub-noleggio, lo script si ferma senza eliminare nulla: togli
--  prima quel materiale dal lavoro.
-- =====================================================================

begin;

-- I lavori e i sub-noleggi di prova usano il materiale di prova: vanno tolti prima
delete from public.subnoleggi where note = 'Sub-noleggio di prova';
delete from public.lavori where note = 'Lavoro di prova';

create temporary table articoli_prova on commit drop as
  select id from public.articoli where note = 'Articolo di prova';

delete from public.manutenzioni where articolo_id in (select id from articoli_prova);
delete from public.pezzi        where articolo_id in (select id from articoli_prova);
delete from public.articoli     where id          in (select id from articoli_prova);

-- Le categorie rimaste vuote ricominciano a numerare da 0001
update public.categorie c
   set prossimo_numero = 1
 where not exists (select 1 from public.articoli a where a.categoria_id = c.id);

commit;
