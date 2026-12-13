-- =====================================================================
--  RIMUOVI LE PLANIMETRIE DI PROVA
--  File: supabase/dati_prova/rimuovi_planimetrie_prova.sql
--
--  Elimina tutte le planimetrie dei lavori di prova (nota "Lavoro di
--  prova"): quelle caricate da planimetrie_prova.sql e quelle disegnate
--  a mano su quei lavori. Le planimetrie degli altri lavori NON vengono
--  toccate. I lavori di prova restano.
--
--  Le immagini di riferimento eventualmente caricate su quei lavori
--  restano nell'archivio (Storage → foto → planimetrie/): si possono
--  cancellare da lì. Quelle di prova non ne hanno.
--
--  Supabase → SQL Editor → "New query" → incolla tutto → "Run".
-- =====================================================================

begin;

do $$
declare
  v_n integer;
begin
  if to_regclass('public.planimetrie') is null then
    raise notice 'La tabella delle planimetrie non esiste (migrazione 0012 non eseguita): niente da togliere';
    return;
  end if;
  delete from public.planimetrie
   where lavoro_id in (select id from public.lavori where note = 'Lavoro di prova');
  get diagnostics v_n = row_count;
  raise notice 'Planimetrie di prova eliminate: %', v_n;
end $$;

commit;
