-- MecaniApp: inicio de sesión con Google + "Completa tu perfil".
--
-- Problema: Google nos da nombre y correo, pero NO el celular ni el rol (cliente o mecánico).
-- Solución:
--   1. profiles.onboarded indica si el usuario ya completó su perfil.
--   2. handle_new_user marca onboarded = false cuando el registro no trae rol (caso Google).
--   3. complete_profile(rol, celular) permite elegir el rol UNA SOLA VEZ, y nunca "admin".
-- Los usuarios registrados con correo siguen igual: traen rol y quedan onboarded = true.

-- =====================================================================
-- 1. NUEVA COLUMNA. Los perfiles que ya existen quedan como completos (default true).
-- =====================================================================
alter table public.profiles
  add column if not exists onboarded boolean not null default true;

-- =====================================================================
-- 2. TRIGGER DE REGISTRO, ahora también para usuarios de Google.
-- =====================================================================
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  chosen_role text;
  needs_onboarding boolean;
begin
  -- Sin rol en los datos de registro = vino de Google: debe completar su perfil.
  needs_onboarding := (meta ->> 'role') is null;
  chosen_role := case when meta ->> 'role' = 'mechanic' then 'mechanic' else 'client' end;

  insert into public.profiles (id, full_name, phone, role, onboarded)
  values (
    new.id,
    -- Registro por correo manda "full_name"; Google manda "full_name" y "name".
    coalesce(nullif(meta ->> 'full_name', ''), nullif(meta ->> 'name', ''), 'Usuario'),
    coalesce(meta ->> 'phone', ''),
    chosen_role,
    not needs_onboarding
  );

  if chosen_role = 'mechanic' then
    insert into public.mechanic_details (profile_id) values (new.id);
    insert into public.mechanic_specialties (profile_id, category_id)
    select new.id, id from public.service_categories where is_active;
  end if;
  return new;
end
$$;

-- =====================================================================
-- 3. COMPLETAR PERFIL (solo una vez).
--    Los permisos por columna siguen prohibiendo cambiar "role" con un UPDATE directo;
--    esta función es la única puerta, y se cierra al usarla.
-- =====================================================================
create or replace function public.complete_profile(new_role text, new_phone text)
returns void language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Debes iniciar sesión';
  end if;
  if new_role not in ('client', 'mechanic') then
    raise exception 'Rol no permitido: %', new_role; -- "admin" nunca se elige
  end if;
  if new_phone is null or new_phone !~ '^[0-9]{8}$' then
    raise exception 'El celular debe tener 8 dígitos';
  end if;

  update public.profiles
     set role = new_role, phone = new_phone, onboarded = true
   where id = me and onboarded = false;
  if not found then
    raise exception 'El perfil ya está completo';
  end if;

  if new_role = 'mechanic' then
    insert into public.mechanic_details (profile_id) values (me)
    on conflict (profile_id) do nothing;
    insert into public.mechanic_specialties (profile_id, category_id)
    select me, id from public.service_categories where is_active
    on conflict do nothing;
  end if;
end
$$;

revoke execute on function public.complete_profile(text, text) from public, anon;
grant execute on function public.complete_profile(text, text) to authenticated;
