-- =====================================================================
--  PLANIMETRIE · TORRI IN AMERICANA FATTE DI PEZZI
--  File: supabase/migrations/0014_planimetrie_torri.sql
--
--  Da eseguire una volta nel SQL Editor di Supabase, dopo lo 0013.
--
--  Le torri in americana ora si montano a pezzi come le americane
--  (3 m + 3 m + base) e possono stare in piedi da sole sulla pianta. Il
--  documento passa alla versione 5 con due campi nuovi, facoltativi:
--    - struttura.torri   = { id del tipo di torre: [lunghezze dal basso] }
--    - apparecchio.pezzi = [lunghezze dal basso] (torre in piedi da sola)
--
--  La tabella non cambia e non ci sono dati da convertire: l'app legge i
--  disegni vecchi e compone le torri da sola. Le app più vecchie non
--  possono salvare sopra un disegno della versione 5: lo impedisce già il
--  controllo dello 0013 (codice MS003).
--
--  Qui si controlla solo la forma dei due campi nuovi.
-- =====================================================================

begin;

alter table public.planimetrie
  add constraint planimetrie_torri check (
    not jsonb_path_exists(documento, 'strict $.elementi[*] ? (exists (@.torri)) .torri ? (@.type() != "object")', '{}', true)
    and not jsonb_path_exists(documento, 'strict $.elementi[*] ? (@.tipo == "apparecchio" && exists (@.pezzi)) .pezzi ? (@.type() != "array")', '{}', true)
  );

commit;
