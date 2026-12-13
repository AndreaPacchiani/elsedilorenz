-- =====================================================================
--  PLANIMETRIE · FASE 1 · PLANIMETRIA GUIDATA
--  File: supabase/migrations/0012_planimetrie.sql
--
--  Da eseguire una volta nel SQL Editor di Supabase, dopo lo 0011.
--
--  Ogni lavoro (l'«evento») può avere una o più planimetrie 2D:
--    - documento: il disegno (pareti, porte, colonne, ostacoli, quote…)
--      in metri, come JSON. Lo scrive e lo legge l'app; il database ne
--      controlla solo la forma e la dimensione;
--    - sfondo_path: immagine di riferimento (foto del sopralluogo,
--      satellite, planimetria in PDF convertita in immagine) nel bucket
--      "foto", cartella planimetrie/;
--    - revisione: cresce a ogni salvataggio. L'app salva solo se la
--      revisione è quella che ha letto: due telefoni che modificano la
--      stessa planimetria non si sovrascrivono a vicenda.
--  Le crea e le modifica un responsabile; i dipendenti vedono quelle dei
--  lavori a cui sono assegnati.
-- =====================================================================

begin;

create table public.planimetrie (
  id           uuid primary key default gen_random_uuid(),
  lavoro_id    uuid not null references public.lavori (id) on delete cascade,
  nome         text not null default 'Planimetria',
  origine      text not null default 'disegno',
  sfondo_path  text,
  documento    jsonb not null default '{"versione": 1, "elementi": []}'::jsonb,
  revisione    integer not null default 1,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  created_by   uuid default auth.uid() references public.profili (id) on delete set null,
  updated_by   uuid references public.profili (id) on delete set null,
  constraint planimetrie_nome check (char_length(btrim(nome)) between 1 and 80),
  constraint planimetrie_origine check (origine in ('disegno', 'foto', 'satellite', 'planimetria')),
  constraint planimetrie_sfondo check (sfondo_path is null or sfondo_path like 'planimetrie/%'),
  constraint planimetrie_documento check (
    jsonb_typeof(documento) = 'object' and jsonb_typeof(documento -> 'elementi') = 'array'
  ),
  -- un disegno vero pesa pochi KB: il limite evita abusi
  constraint planimetrie_dimensione check (octet_length(documento::text) <= 2000000)
);
create index planimetrie_lavoro_idx on public.planimetrie (lavoro_id);
comment on table public.planimetrie is 'Planimetrie 2D dei lavori: disegno in metri (documento) e immagine di sfondo.';

create trigger audit before insert or update on public.planimetrie
  for each row execute function public.trg_audit();

-- Revisione e campi fissi: decisi dal database
create function public.trg_planimetrie()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.revisione := 1;
    new.updated_by := auth.uid();
  else
    new.lavoro_id := old.lavoro_id;      -- non si sposta su un altro lavoro
    new.revisione := old.revisione + 1;
    new.updated_by := coalesce(auth.uid(), old.updated_by);
  end if;
  return new;
end;
$$;

create trigger revisione before insert or update on public.planimetrie
  for each row execute function public.trg_planimetrie();

-- ---------------------------------------------------------------------
-- Sicurezza
-- ---------------------------------------------------------------------
alter table public.planimetrie enable row level security;

create policy "responsabili" on public.planimetrie
  for all to authenticated
  using ((select public.e_admin()))
  with check ((select public.e_admin()));

create policy "lavori assegnati" on public.planimetrie
  for select to authenticated
  using (lavoro_id = any ((select public.miei_lavori())::uuid[]));

revoke all on public.planimetrie from anon;
revoke all on public.planimetrie from authenticated;
grant select, delete on public.planimetrie to authenticated;
grant insert (lavoro_id, nome, origine, sfondo_path, documento) on public.planimetrie to authenticated;
grant update (nome, origine, sfondo_path, documento) on public.planimetrie to authenticated;

revoke execute on function public.trg_planimetrie() from public, anon, authenticated;

commit;
