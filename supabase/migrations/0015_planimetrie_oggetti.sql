-- =====================================================================
--  PLANIMETRIE · OGGETTI DA EVENTO
--  File: supabase/migrations/0015_planimetrie_oggetti.sql
--
--  Da eseguire una volta nel SQL Editor di Supabase, dopo lo 0014.
--
--  Sulla planimetria si mettono auto, camion, transenne, sedie, gazebo,
--  bagni chimici… Sono «ostacoli» con un campo in più, facoltativo:
--    - ostacolo.modello = che oggetto è («auto», «transenna»…)
--  Larghezza e profondità dicono anche quanti pezzi sono. Il documento
--  passa alla versione 6.
--
--  La tabella non cambia e non ci sono dati da convertire. Le app più
--  vecchie non possono salvare sopra un disegno della versione 6: lo
--  impedisce già il controllo dello 0013 (codice MS003).
--
--  Qui si controlla solo la forma del campo nuovo: una scritta corta.
--  (Anche le strutture hanno un «modello», ma è un'altra cosa.)
-- =====================================================================

begin;

alter table public.planimetrie
  add constraint planimetrie_oggetti check (
    not jsonb_path_exists(documento, 'strict $.elementi[*] ? (@.tipo == "ostacolo" && exists (@.modello)) .modello ? (@.type() != "string" || !(@ like_regex "^.{1,40}$"))', '{}', true)
  );

commit;
