-- =====================================================================
--  RIMUOVI IL FESTIVAL ESTREMO DI PROVA
--  File: supabase/dati_prova/rimuovi_festival_estremo_prova.sql
--
--  Elimina il lavoro creato da festival_estremo_prova.sql con planimetria,
--  preventivo e sub-noleggi, il suo cliente, i suoi fornitori e gli articoli
--  che aveva aggiunto (nota «Articolo festival estremo»), se non li usi
--  altrove. Gli articoli che avevi già restano come sono.
--  Se hai caricato materiale sul festival, fallo prima rientrare.
--
--  Supabase → SQL Editor → "New query" → incolla tutto → "Run".
-- =====================================================================

begin;

delete from public.subnoleggi where note = 'Festival estremo di prova';
delete from public.lavori where note like '%Festival estremo di prova';

delete from public.anagrafiche a
 where a.note = 'Festival estremo di prova'
   and not exists (select 1 from public.lavori l where l.cliente_id = a.id)
   and not exists (select 1 from public.preventivi p where p.cliente_id = a.id)
   and not exists (select 1 from public.subnoleggi s where s.fornitore_id = a.id);

delete from public.articoli a
 where a.note = 'Articolo festival estremo'
   and a.quantita_totale = 0
   and not exists (select 1 from public.pezzi p where p.articolo_id = a.id)
   and not exists (select 1 from public.lavoro_righe r where r.articolo_id = a.id)
   and not exists (select 1 from public.subnoleggio_righe r where r.articolo_id = a.id)
   and not exists (select 1 from public.manutenzioni m where m.articolo_id = a.id)
   and not exists (select 1 from public.movimenti m where m.articolo_id = a.id);

commit;
