-- =====================================================================
--  PLANIMETRIE · FASE 2 · EDITOR DI ALLESTIMENTO
--  File: supabase/migrations/0013_planimetrie_allestimento.sql
--
--  Da eseguire una volta nel SQL Editor di Supabase, dopo lo 0012.
--
--  Il disegno ora contiene anche l'allestimento (americane, luci, audio,
--  video…) e la legenda dei tipi (documento.voci): la versione del
--  documento passa da 1 a 2. La tabella non cambia e non ci sono dati
--  da convertire: l'app legge anche i disegni della versione 1.
--
--  Protezione: un'app vecchia rimasta aperta (o in cache) su un telefono
--  non conosce americane e apparecchi e, salvando, li cancellerebbe.
--  Da qui in poi il database rifiuta un salvataggio che ABBASSA la
--  versione del documento (codice MS003, «aggiorna l'app»).
--  Inoltre documento.voci, se c'è, deve essere un elenco.
-- =====================================================================

begin;

-- Revisione, campi fissi e versione del documento: decisi dal database
create or replace function public.trg_planimetrie()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_nuova numeric;
  v_vecchia numeric;
begin
  if tg_op = 'INSERT' then
    new.revisione := 1;
    new.updated_by := auth.uid();
  else
    -- versione mancante o non numerica = 1 (i disegni della fase 1)
    v_nuova := case when jsonb_typeof(new.documento -> 'versione') = 'number' then (new.documento ->> 'versione')::numeric else 1 end;
    v_vecchia := case when jsonb_typeof(old.documento -> 'versione') = 'number' then (old.documento ->> 'versione')::numeric else 1 end;
    if v_nuova < v_vecchia then
      raise exception 'Questa planimetria è stata salvata con una versione più nuova dell''app: aggiorna l''app (chiudila e riaprila) per modificarla'
        using errcode = 'MS003';
    end if;
    new.lavoro_id := old.lavoro_id;      -- non si sposta su un altro lavoro
    new.revisione := old.revisione + 1;
    new.updated_by := coalesce(auth.uid(), old.updated_by);
  end if;
  return new;
end;
$$;

revoke execute on function public.trg_planimetrie() from public, anon, authenticated;

alter table public.planimetrie
  add constraint planimetrie_voci check (
    not (documento ? 'voci') or jsonb_typeof(documento -> 'voci') = 'array'
  );

commit;
