-- =====================================================================
--  RIMUOVI IL FESTIVAL DI PROVA
--  File: supabase/dati_prova/rimuovi_festival_prova.sql
--
--  Elimina il lavoro con la nota "Festival di prova" (con la sua
--  planimetria e quello che gli è stato aggiunto dall'app), il suo cliente
--  di prova e i pezzi d'americana curvi aggiunti da festival_prova.sql,
--  se non sono usati da altri lavori o sub-noleggi.
--  Se dall'app hai caricato del materiale sul festival, fallo prima
--  rientrare (il database impedisce di eliminare materiale caricato).
--
--  Supabase → SQL Editor → "New query" → incolla tutto → "Run".
-- =====================================================================

begin;

delete from public.lavori where note = 'Festival di prova';

delete from public.anagrafiche a
 where a.note = 'Cliente di prova'
   and a.ragione_sociale = 'Associazione Onde Elettriche'
   and not exists (select 1 from public.lavori l where l.cliente_id = a.id)
   and not exists (select 1 from public.preventivi p where p.cliente_id = a.id);

delete from public.articoli a
 where a.note = 'Articolo di prova'
   and a.modello in ('F34 C-R5-45', 'F34 C-R5-22', 'F34 C-R8-30', 'F34 C-R8-15', 'F34 C-R12-15')
   and not exists (select 1 from public.lavoro_righe r where r.articolo_id = a.id)
   and not exists (select 1 from public.subnoleggio_righe r where r.articolo_id = a.id);

commit;
