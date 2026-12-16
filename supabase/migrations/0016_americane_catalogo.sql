-- =====================================================================
--  AMERICANE · CATALOGO
--  File: supabase/migrations/0016_americane_catalogo.sql
--
--  Da eseguire una volta nel SQL Editor di Supabase, dopo lo 0015.
--
--  Le misure vere di americane e angoli stanno in un file dell'app. Qui ci
--  sono solo le cose dell'azienda:
--    - americane_articoli = a quale articolo del magazzino corrisponde ogni
--      pezzo del catalogo (si conferma una volta, vale per tutti i disegni);
--    - americane_pezzi = pezzi aggiunti dall'azienda (la schermata per
--      scriverli arriva dopo: per ora resta vuota).
--
--  Le leggono e le scrivono solo i responsabili, come le planimetrie.
--  I disegni tengono una copia di quello che usano: un dipendente li vede
--  senza leggere queste tabelle.
--
--  Il documento delle planimetrie passa alla versione 7. Le app più vecchie
--  non possono salvarci sopra: lo impedisce già il controllo dello 0013
--  (codice MS003).
-- =====================================================================

begin;

create table public.americane_articoli (
  serie       text not null check (char_length(serie) between 1 and 80),
  pezzo       text not null check (char_length(pezzo) between 1 and 80),
  articolo_id uuid not null references public.articoli (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (serie, pezzo)
);
create index americane_articoli_articolo on public.americane_articoli (articolo_id);

create table public.americane_pezzi (
  id          uuid primary key default gen_random_uuid(),
  serie       text not null check (char_length(serie) between 1 and 80),
  pezzo       jsonb not null check (jsonb_typeof(pezzo) = 'object' and pg_column_size(pezzo) < 20000),
  created_at  timestamptz not null default now()
);
create index americane_pezzi_serie on public.americane_pezzi (serie);

-- ---------------------------------------------------------------------
-- Sicurezza
-- ---------------------------------------------------------------------
alter table public.americane_articoli enable row level security;
alter table public.americane_pezzi enable row level security;

create policy "responsabili" on public.americane_articoli
  for all to authenticated
  using ((select public.e_admin()))
  with check ((select public.e_admin()));

create policy "responsabili" on public.americane_pezzi
  for all to authenticated
  using ((select public.e_admin()))
  with check ((select public.e_admin()));

revoke all on public.americane_articoli, public.americane_pezzi from anon, authenticated;
grant select, delete on public.americane_articoli, public.americane_pezzi to authenticated;
grant insert (serie, pezzo, articolo_id), update (serie, pezzo, articolo_id) on public.americane_articoli to authenticated;
grant insert (serie, pezzo), update (serie, pezzo) on public.americane_pezzi to authenticated;

commit;
