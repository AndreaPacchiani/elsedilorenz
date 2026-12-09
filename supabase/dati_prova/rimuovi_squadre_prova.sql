-- =====================================================================
--  RIMUOVI FURGONI E SQUADRE DI PROVA (step 10)
--  File: supabase/dati_prova/rimuovi_squadre_prova.sql
--
--  Toglie i furgoni con la nota "Furgone di prova" (anche dai lavori) e
--  le assegnazioni con la nota "Assegnazione di prova". I dipendenti
--  (sono persone vere, create dall'app), i furgoni e le squadre inseriti
--  a mano NON vengono toccati.
--
--  Supabase → SQL Editor → "New query" → incolla tutto → "Run".
-- =====================================================================

begin;

delete from public.lavoro_furgoni
where furgone_id in (select id from public.furgoni where note = 'Furgone di prova');

delete from public.furgoni where note = 'Furgone di prova';

delete from public.assegnazioni where note = 'Assegnazione di prova';

commit;
