-- =====================================================================
--  MAGAZZINO SERVICE — Step 3: lavori, preventivi, dati azienda
--  File: supabase/migrations/0003_lavori_preventivi.sql
--
--  COME SI USA
--  Supabase → SQL Editor → "New query" → incolla TUTTO il file → "Run".
--  Va eseguito UNA SOLA VOLTA, dopo 0001 e 0002.
--
--  CONTENUTO
--    1. Impostazioni: dati dell'azienda per i preventivi, IVA, validità,
--       coefficienti di noleggio per più giorni
--    2. Preventivi e loro righe (numerazione automatica per anno: 12/2026)
--    3. Cambio di stato dei lavori (con le regole di passaggio)
--    4. Sicurezza
--
--  Le tabelle anagrafiche, lavori e lavoro_righe esistono già (0001).
-- =====================================================================

begin;

-- =====================================================================
-- 1. IMPOSTAZIONI (una sola riga)
-- =====================================================================
create table public.impostazioni (
  id                  smallint primary key default 1 check (id = 1),
  ragione_sociale     text not null default '',
  indirizzo           text,
  partita_iva         text,
  codice_fiscale      text,
  telefono            text,
  email               text,
  sito                text,
  iban                text,
  logo_path           text,                 -- percorso nel bucket "foto" (es. azienda/logo-123.png)
  iva_percentuale     numeric(5,2) not null default 22 check (iva_percentuale >= 0 and iva_percentuale <= 100),
  validita_giorni     smallint not null default 30 check (validita_giorni > 0),
  condizioni          text,                 -- testo in fondo al preventivo
  -- Coefficienti di noleggio: posizione 1 = 1 giorno, 2 = 2 giorni ... 7 = 7 giorni.
  -- Oltre i 7 giorni: coefficiente del 7° giorno + coeff_giorno_extra per ogni giorno in più.
  coefficienti        numeric(5,2)[] not null default '{1,1.5,2,2.5,2.75,3,3.25}'
                        check (array_length(coefficienti, 1) = 7),
  coeff_giorno_extra  numeric(5,2) not null default 0.25 check (coeff_giorno_extra >= 0),
  updated_at          timestamptz not null default now()
);
comment on table public.impostazioni is 'Dati dell''azienda e regole dei preventivi. Una sola riga (id = 1).';

insert into public.impostazioni (id, condizioni) values (
  1,
  'Prezzi IVA esclusa. Il materiale è fornito in perfetto stato e va restituito nelle stesse condizioni: '
  || 'danni e mancanze saranno addebitati. Montaggio, trasporto e tecnici non inclusi se non indicati. '
  || 'Pagamento: 30% alla conferma, saldo a fine evento.'
);

create function public.trg_impostazioni_data()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger data_modifica before update on public.impostazioni
  for each row execute function public.trg_impostazioni_data();


-- =====================================================================
-- 2. PREVENTIVI
-- =====================================================================
create type public.stato_preventivo as enum ('bozza', 'inviato', 'accettato', 'rifiutato');

create table public.preventivi (
  id                  uuid primary key default gen_random_uuid(),
  anno                smallint not null,     -- impostati dal database
  numero              integer not null,      --   (12/2026)
  lavoro_id           uuid not null references public.lavori (id) on delete cascade,
  cliente_id          uuid references public.anagrafiche (id) on delete restrict,
  data                date not null default current_date,
  valido_fino         date,
  giorni              integer not null default 1 check (giorni > 0),
  coefficiente        numeric(6,2) not null default 1 check (coefficiente > 0),
  sconto_percentuale  numeric(5,2) not null default 0 check (sconto_percentuale >= 0 and sconto_percentuale <= 100),
  -- Il TUO prezzo: se compilato sostituisce il totale calcolato (imponibile, IVA esclusa)
  prezzo_finale       numeric(10,2) check (prezzo_finale >= 0),
  iva_percentuale     numeric(5,2) not null default 22 check (iva_percentuale >= 0 and iva_percentuale <= 100),
  stato               public.stato_preventivo not null default 'bozza',
  note                text,                  -- note per il cliente (compaiono nel documento)
  condizioni          text,                  -- copiate dalle impostazioni, modificabili
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  created_by          uuid default auth.uid() references public.profili (id) on delete set null,
  constraint preventivi_numero_unico unique (anno, numero)
);
create index preventivi_lavoro_idx  on public.preventivi (lavoro_id);
create index preventivi_cliente_idx on public.preventivi (cliente_id);
create index preventivi_data_idx    on public.preventivi (data);
comment on table public.preventivi is 'Preventivi dei lavori. I prezzi delle righe sono copiati dal listino al momento della creazione.';

create table public.preventivo_righe (
  id              uuid primary key default gen_random_uuid(),
  preventivo_id   uuid not null references public.preventivi (id) on delete cascade,
  articolo_id     uuid references public.articoli (id) on delete set null,
  descrizione     text not null,
  quantita        integer not null check (quantita > 0),
  prezzo_giorno   numeric(10,2) not null default 0 check (prezzo_giorno >= 0),
  ordine          integer not null default 0
);
create index preventivo_righe_prev_idx on public.preventivo_righe (preventivo_id);
create index preventivo_righe_art_idx  on public.preventivo_righe (articolo_id);

-- Numero progressivo per anno, validità e dati copiati dalle impostazioni
create function public.trg_preventivi_numero()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_imp public.impostazioni%rowtype;
begin
  select * into v_imp from public.impostazioni where id = 1;
  new.anno := extract(year from new.data)::smallint;
  -- un preventivo alla volta per anno: niente numeri doppi
  perform pg_advisory_xact_lock(hashtext('preventivi-' || new.anno));
  select coalesce(max(p.numero), 0) + 1 into new.numero
  from public.preventivi p where p.anno = new.anno;

  new.valido_fino := coalesce(new.valido_fino, new.data + coalesce(v_imp.validita_giorni, 30));
  new.condizioni  := coalesce(new.condizioni, v_imp.condizioni);
  if new.iva_percentuale is null then
    new.iva_percentuale := coalesce(v_imp.iva_percentuale, 22);
  end if;
  return new;
end;
$$;
create trigger numero before insert on public.preventivi
  for each row execute function public.trg_preventivi_numero();

create trigger audit before insert or update on public.preventivi
  for each row execute function public.trg_audit();


-- =====================================================================
-- 3. CAMBIO DI STATO DEI LAVORI
-- =====================================================================
-- Passaggi permessi:
--   opzione    → confermato, annullato
--   confermato → opzione, annullato, chiuso (*)
--   annullato  → opzione
--   rientrato  → chiuso
--   chiuso     → confermato (riapertura, *)
-- (*) solo se non c'è materiale caricato: "fuori" e "rientrato" li
--     imposteranno le azioni di uscita e rientro (step 6).
create function public.cambia_stato_lavoro(p_lavoro_id uuid, p_stato public.stato_lavoro)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attuale  public.stato_lavoro;
  v_caricato boolean;
begin
  if not public.utente_attivo() then
    raise exception 'Utente non autorizzato' using errcode = '42501';
  end if;

  select l.stato into v_attuale from public.lavori l where l.id = p_lavoro_id for update;
  if not found then
    raise exception 'Lavoro non trovato';
  end if;
  if v_attuale = p_stato then
    return;
  end if;

  if not (
       (v_attuale = 'opzione'    and p_stato in ('confermato', 'annullato'))
    or (v_attuale = 'confermato' and p_stato in ('opzione', 'annullato', 'chiuso'))
    or (v_attuale = 'annullato'  and p_stato = 'opzione')
    or (v_attuale = 'rientrato'  and p_stato = 'chiuso')
    or (v_attuale = 'chiuso'     and p_stato = 'confermato')
  ) then
    raise exception 'Non si può passare da "%" a "%"', v_attuale, p_stato;
  end if;

  if p_stato in ('chiuso', 'confermato') and v_attuale in ('confermato', 'chiuso') then
    select exists (
      select 1 from public.lavoro_righe r where r.lavoro_id = p_lavoro_id and r.qta_caricata > 0
      union all
      select 1 from public.lavoro_pezzi lp where lp.lavoro_id = p_lavoro_id and lp.stato <> 'da_caricare'
    ) into v_caricato;
    if v_caricato then
      raise exception 'C''è materiale caricato: usa uscita e rientro';
    end if;
  end if;

  update public.lavori set stato = p_stato where id = p_lavoro_id;
end;
$$;


-- =====================================================================
-- 4. SICUREZZA
-- =====================================================================
do $$
declare
  t text;
begin
  foreach t in array array['impostazioni', 'preventivi', 'preventivo_righe'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "utenti attivi" on public.%I
         for all to authenticated
         using ((select public.utente_attivo()))
         with check ((select public.utente_attivo()))', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke truncate, references, trigger on public.%I from authenticated', t);
  end loop;
end;
$$;

-- impostazioni: si modifica la riga esistente, non se ne creano altre
revoke insert, delete on public.impostazioni from authenticated;
revoke update on public.impostazioni from authenticated;
grant update (ragione_sociale, indirizzo, partita_iva, codice_fiscale, telefono, email, sito, iban,
              logo_path, iva_percentuale, validita_giorni, condizioni, coefficienti, coeff_giorno_extra)
  on public.impostazioni to authenticated;

-- preventivi: anno e numero li assegna il database
revoke insert, update on public.preventivi from authenticated;
grant insert (lavoro_id, cliente_id, data, valido_fino, giorni, coefficiente, sconto_percentuale,
              prezzo_finale, iva_percentuale, stato, note, condizioni)
  on public.preventivi to authenticated;
grant update (cliente_id, valido_fino, giorni, coefficiente, sconto_percentuale,
              prezzo_finale, iva_percentuale, stato, note, condizioni)
  on public.preventivi to authenticated;

-- lavori: niente eliminazione dall'app (si annullano)
revoke delete on public.lavori from authenticated;

revoke execute on function public.cambia_stato_lavoro(uuid, public.stato_lavoro) from public, anon;
grant  execute on function public.cambia_stato_lavoro(uuid, public.stato_lavoro) to authenticated;

commit;
