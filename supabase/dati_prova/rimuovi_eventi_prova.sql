-- =====================================================================
--  RIMUOVI I DIECI EVENTI DI PROVA
--  File: supabase/dati_prova/rimuovi_eventi_prova.sql
--
--  Elimina gli eventi creati da eventi_prova.sql (le note finiscono con
--  "Evento di prova"), con materiale assegnato, preventivi e planimetrie,
--  e i loro clienti se non li usa nessun altro lavoro.
--  Gli altri eventi NON vengono toccati.
--  Se hai caricato del materiale su uno di questi eventi, fallo prima
--  rientrare o annulla il carico: altrimenti si ferma e non elimina nulla.
--
--  Supabase → SQL Editor → "New query" → incolla tutto → "Run".
-- =====================================================================

do $$
declare
  v_clienti uuid[];
begin
  select array_agg(distinct cliente_id) into v_clienti
  from public.lavori where note like '%Evento di prova';

  delete from public.lavori where note like '%Evento di prova';

  delete from public.anagrafiche a
   where a.id = any(v_clienti)
     and a.note = 'Cliente di prova'
     and not exists (select 1 from public.lavori l where l.cliente_id = a.id)
     and not exists (select 1 from public.preventivi p where p.cliente_id = a.id)
     and not exists (select 1 from public.subnoleggi s where s.fornitore_id = a.id);
end;
$$;
