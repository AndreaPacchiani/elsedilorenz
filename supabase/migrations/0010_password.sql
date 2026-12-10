-- =====================================================================
--  STEP 10 · PASSWORD DAL DATABASE
--  File: supabase/migrations/0010_password.sql
--
--  Da eseguire una volta nel SQL Editor di Supabase, dopo lo 0009.
--
--  Le password si cambiano con due funzioni del database invece che con
--  le impostazioni di Supabase Auth, che possono chiedere una conferma
--  via email (impossibile per i dipendenti, che non hanno un'email vera)
--  o richiedere la funzione "dipendenti" pubblicata:
--    - cambia_mia_password(attuale, nuova): ognuno la propria, dando
--      quella attuale;
--    - imposta_password(persona, nuova): un responsabile la imposta a
--      chiunque (password dimenticata), senza sapere quella vecchia.
--  La password è salvata cifrata (bcrypt), come fa Supabase Auth.
-- =====================================================================

begin;

create extension if not exists pgcrypto with schema extensions;

-- Regole comuni: da 8 a 72 caratteri (oltre bcrypt la taglierebbe)
create function public._controlla_password(p_password text)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_password is null or char_length(p_password) < 8 then
    raise exception 'La password deve avere almeno 8 caratteri';
  end if;
  if octet_length(p_password) > 72 then
    raise exception 'La password è troppo lunga (massimo 72 caratteri)';
  end if;
  if btrim(p_password) <> p_password then
    raise exception 'La password non può iniziare o finire con uno spazio';
  end if;
end;
$$;

create function public._salva_password(p_utente uuid, p_password text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update auth.users
  set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf', 10)),
      updated_at = now()
  where id = p_utente;
  if not found then
    raise exception 'Persona non trovata';
  end if;
end;
$$;

-- La propria password, dando quella attuale
create function public.cambia_mia_password(p_attuale text, p_nuova text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hash text;
begin
  if auth.uid() is null or not public.utente_attivo() then
    raise exception 'Utente non autorizzato' using errcode = '42501';
  end if;
  select u.encrypted_password into v_hash from auth.users u where u.id = auth.uid();
  if coalesce(v_hash, '') = '' or extensions.crypt(coalesce(p_attuale, ''), v_hash) <> v_hash then
    perform pg_sleep(1);   -- rallenta chi prova a indovinarla
    raise exception 'La password attuale non è giusta';
  end if;
  if p_nuova = p_attuale then
    raise exception 'La nuova password deve essere diversa da quella attuale';
  end if;
  perform public._controlla_password(p_nuova);
  perform public._salva_password(auth.uid(), p_nuova);
end;
$$;

-- Un responsabile imposta la password di una persona (anche la propria)
create function public.imposta_password(p_profilo_id uuid, p_password text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.e_admin() then
    raise exception 'Solo un responsabile può impostare la password di un''altra persona' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profili where id = p_profilo_id) then
    raise exception 'Persona non trovata';
  end if;
  perform public._controlla_password(p_password);
  perform public._salva_password(p_profilo_id, p_password);
end;
$$;

revoke execute on function public._controlla_password(text)        from public, anon, authenticated;
revoke execute on function public._salva_password(uuid, text)       from public, anon, authenticated;
revoke execute on function public.cambia_mia_password(text, text)   from public, anon;
revoke execute on function public.imposta_password(uuid, text)      from public, anon;
grant  execute on function public.cambia_mia_password(text, text)   to authenticated;
grant  execute on function public.imposta_password(uuid, text)      to authenticated;

commit;
